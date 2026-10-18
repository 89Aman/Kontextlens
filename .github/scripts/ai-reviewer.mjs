import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const {
  GEMINI_API_KEY,
  GEMINI_MODEL = 'gemini-3.5-flash',
  GITHUB_TOKEN,
  GITHUB_REPOSITORY,
  PR_NUMBER,
  PR_TITLE = '',
  PR_BODY = '',
  BASE_SHA,
  HEAD_SHA,
} = process.env;

const REVIEW_MARKER = '<!-- contextlens-ai-review -->';
const MAX_DIFF_CHARS = 140_000;

if (!GEMINI_API_KEY || !GITHUB_TOKEN || !GITHUB_REPOSITORY || !PR_NUMBER) {
  console.error('Missing required environment variables.');
  process.exit(1);
}

const [OWNER, REPO] = GITHUB_REPOSITORY.split('/');

/**
 * 1. Extract unified diff and annotate each added/context line with its exact
 *    right-side (HEAD) line number so inline GitHub review comments map cleanly.
 */
function getAnnotatedDiff(baseSha, headSha) {
  const rawDiff = execFileSync(
    'git',
    [
      'diff',
      '--unified=3',
      `${baseSha}...${headSha}`,
      '--',
      '.',
      ':(exclude)package-lock.json',
      ':(exclude)*/package-lock.json',
      ':(exclude)*.vsix',
      ':(exclude)vscode-extension/out/**',
    ],
    { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
  );

  if (!rawDiff.trim()) {
    return { annotatedText: '', validLineMap: new Map() };
  }

  const validLineMap = new Map(); // file -> Set<number>
  const outputLines = [];
  let currentFile = null;
  let rightLine = 0;

  for (const line of rawDiff.split('\n')) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice(6).trim();
      if (!validLineMap.has(currentFile)) {
        validLineMap.set(currentFile, new Set());
      }
      outputLines.push(line);
      continue;
    }

    const hunkMatch = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      rightLine = parseInt(hunkMatch[1], 10);
      outputLines.push(line);
      continue;
    }

    if (!currentFile || line.startsWith('diff --git') || line.startsWith('index ') || line.startsWith('--- ')) {
      outputLines.push(line);
      continue;
    }

    if (line.startsWith('+')) {
      validLineMap.get(currentFile).add(rightLine);
      outputLines.push(`[L${rightLine}] ${line}`);
      rightLine++;
    } else if (line.startsWith(' ')) {
      validLineMap.get(currentFile).add(rightLine);
      outputLines.push(`[L${rightLine}] ${line}`);
      rightLine++;
    } else if (line.startsWith('-')) {
      outputLines.push(`[DEL] ${line}`);
    }
  }

  return {
    annotatedText: outputLines.join('\n').slice(0, MAX_DIFF_CHARS),
    validLineMap,
  };
}

/**
 * 2. Call Gemini API with Structured Outputs (responseSchema) and retry backoff.
 */
async function requestStructuredReview(policy, annotatedDiff) {
  const responseSchema = {
    type: 'OBJECT',
    properties: {
      summary: {
        type: 'STRING',
        description: 'Concise 2-3 sentence executive summary of the PR changes and overall quality.',
      },
      verdict: {
        type: 'STRING',
        enum: ['PASS', 'WARN', 'BLOCK'],
        description: 'BLOCK if any bug is present, WARN if only risks exist, PASS if clean or only nits.',
      },
      findings: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            file: { type: 'STRING', description: 'Relative file path from repo root.' },
            line: { type: 'INTEGER', description: 'Exact [L<number>] line number from the annotated diff.' },
            severity: { type: 'STRING', enum: ['bug', 'risk', 'nit'] },
            title: { type: 'STRING', description: 'Short 4-8 word title of the issue.' },
            explanation: { type: 'STRING', description: 'Clear explanation of failure mode and fix.' },
            suggestion: {
              type: 'STRING',
              description: 'Optional exact replacement code for the single target line. Empty string if multi-line.',
            },
          },
          required: ['file', 'line', 'severity', 'title', 'explanation', 'suggestion'],
        },
      },
    },
    required: ['summary', 'verdict', 'findings'],
  };

  const prompt = [
    policy,
    '## Pull Request Metadata',
    `- **Title**: ${PR_TITLE}`,
    `- **Description**: ${PR_BODY || 'None provided.'}`,
    '',
    '## Annotated Diff (`[L<num>]` indicates exact HEAD line number)',
    '```diff',
    annotatedDiff,
    '```',
  ].join('\n');

  const candidateModels = Array.from(new Set([
    GEMINI_MODEL,
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
  ])).filter(Boolean);

  let lastError = null;

  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawJson) throw new Error('Empty response from Gemini.');
          return JSON.parse(rawJson);
        }

        if (response.status === 404 || response.status === 403) {
          console.warn(`Model ${model} not available or unauthorized (${response.status}). Trying next candidate...`);
          break;
        }

        if (response.status === 429 || response.status >= 500) {
          const waitMs = attempt * 3000;
          console.warn(`Gemini API (${model}) returned ${response.status}. Retrying in ${waitMs}ms...`);
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }

        const errText = await response.text();
        lastError = new Error(`Gemini API error for ${model} (${response.status}): ${errText}`);
        break;
      } catch (err) {
        lastError = err;
      }
    }
  }

  throw lastError || new Error('Exhausted all candidate Gemini models.');
}

/**
 * 3. Format Markdown summary & dispatch native GitHub PR Review with inline threads.
 */
async function publishGitHubReview(review, validLineMap) {
  const badgeMap = {
    bug: '🔴 **Bug**',
    risk: '🟡 **Risk**',
    nit: '🔵 **Nit**',
  };

  const statusBanner = {
    PASS: '✅ **Approved (No Blocking Issues)**',
    WARN: '⚠️ **Conditional Pass (Risks Identified)**',
    BLOCK: '❌ **Changes Requested (Bugs Detected)**',
  }[review.verdict];

  const counts = { bug: 0, risk: 0, nit: 0 };
  const inlineComments = [];
  const fallbackFindings = [];

  for (const f of review.findings) {
    counts[f.severity] = (counts[f.severity] || 0) + 1;

    const commentBody = [
      `${badgeMap[f.severity]} — **${f.title}**`,
      '',
      f.explanation,
      f.suggestion?.trim() ? `\n\`\`\`suggestion\n${f.suggestion}\n\`\`\`` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const fileLines = validLineMap.get(f.file);
    if (fileLines && fileLines.has(f.line)) {
      inlineComments.push({
        path: f.file,
        line: f.line,
        side: 'RIGHT',
        body: commentBody,
      });
    } else {
      fallbackFindings.push(f);
    }
  }

  const summaryLines = [
    REVIEW_MARKER,
    `## 🛡️ ContextLens Automated Review`,
    '',
    `**Status:** ${statusBanner} | **Commit:** \`${HEAD_SHA.slice(0, 7)}\``,
    '',
    review.summary,
    '',
    '| Severity | Count |',
    '| :--- | :---: |',
    `| 🔴 Bugs | ${counts.bug} |`,
    `| 🟡 Risks | ${counts.risk} |`,
    `| 🔵 Nits | ${counts.nit} |`,
  ];

  if (review.findings.length > 0) {
    summaryLines.push('', '### Findings Overview', '');
    for (const f of review.findings) {
      summaryLines.push(`- \`${f.file}:L${f.line}\` — ${badgeMap[f.severity]}: **${f.title}** — ${f.explanation}`);
    }
  }

  const body = summaryLines.join('\n');

  // Post native PR Review with inline comments
  const reviewUrl = `https://api.github.com/repos/${OWNER}/${REPO}/pulls/${PR_NUMBER}/reviews`;
  const ghResponse = await fetch(reviewUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      commit_id: HEAD_SHA,
      body,
      event: 'COMMENT',
      comments: inlineComments,
    }),
  });

  if (!ghResponse.ok) {
    const errText = await ghResponse.text();
    console.warn(`Inline review submission failed (${ghResponse.status}): ${errText}. Falling back to summary review.`);
    await fetch(reviewUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        commit_id: HEAD_SHA,
        body,
        event: 'COMMENT',
      }),
    });
  }
}

async function main() {
  const policyPath = path.resolve('.github/review-policy.md');
  const policy = fs.existsSync(policyPath)
    ? fs.readFileSync(policyPath, 'utf8')
    : 'Review this pull request for bugs, security issues, and performance risks.';

  const { annotatedText, validLineMap } = getAnnotatedDiff(BASE_SHA, HEAD_SHA);
  if (!annotatedText) {
    console.log('No reviewable code changes detected.');
    return;
  }

  const review = await requestStructuredReview(policy, annotatedText);
  await publishGitHubReview(review, validLineMap);
  console.log(`Review published: verdict=${review.verdict}, findings=${review.findings.length}`);

  // Optional: fail the GitHub Action check if critical bugs are found
  if (review.verdict === 'BLOCK') {
    console.error('Blocking bugs detected by AI review.');
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.warn('AI Review warning (non-blocking):', err.message);
  process.exit(0);
});