#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const type = process.argv[2] || 'patch';
const semverRegex = /^v?\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/;
if (!['major', 'minor', 'patch'].includes(type) && !semverRegex.test(type)) {
  console.error(`Error: Invalid bump type or version "${type}". Expected "major", "minor", "patch", or semver format (e.g. 1.2.3).`);
  process.exit(1);
}

const rootDir = path.resolve(__dirname, '..');
const extPkgPath = path.join(rootDir, 'vscode-extension', 'package.json');
const rootPkgPath = path.join(rootDir, 'package.json');
const contextPath = path.join(rootDir, 'CONTEXT.md');
const changelogPath = path.join(rootDir, 'CHANGELOG.md');

function detectEol(content) {
  return content.includes('\r\n') ? '\r\n' : '\n';
}

function writePreservingEol(filePath, newContent, originalContent) {
  const eol = detectEol(originalContent);
  const normalized = newContent.replace(/\r?\n/g, eol);
  fs.writeFileSync(filePath, normalized, 'utf8');
}

const extPkgRaw = fs.readFileSync(extPkgPath, 'utf8');
const extPkg = JSON.parse(extPkgRaw);
const currentVersion = extPkg.version;
const parts = currentVersion.split('.').map(Number);
const major = parts[0] || 0;
const minor = parts[1] || 0;
const patch = parts[2] || 0;

let newVersion;
if (type === 'major') {
  newVersion = `${major + 1}.0.0`;
} else if (type === 'minor') {
  newVersion = `${major}.${minor + 1}.0`;
} else if (type === 'patch') {
  newVersion = `${major}.${minor}.${patch + 1}`;
} else {
  // Exact version passed
  newVersion = type.replace(/^v/, '');
}

console.log(`Bumping version: ${currentVersion} -> ${newVersion} (${type})`);

// 1. Update vscode-extension/package.json
extPkg.version = newVersion;
writePreservingEol(extPkgPath, JSON.stringify(extPkg, null, 2) + '\n', extPkgRaw);

// 2. Update root package.json
const rootPkgRaw = fs.readFileSync(rootPkgPath, 'utf8');
const rootPkg = JSON.parse(rootPkgRaw);
rootPkg.version = newVersion;
writePreservingEol(rootPkgPath, JSON.stringify(rootPkg, null, 2) + '\n', rootPkgRaw);

// 3. Update CONTEXT.md
if (fs.existsSync(contextPath)) {
  const contextRaw = fs.readFileSync(contextPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const updatedContext = contextRaw.replace(
    /\*Last Updated: .* \| Version: .*\*/,
    `*Last Updated: ${today} | Version: ${newVersion}*`
  );
  writePreservingEol(contextPath, updatedContext, contextRaw);
}

// 4. Update CHANGELOG.md
if (fs.existsSync(changelogPath)) {
  const changelogRaw = fs.readFileSync(changelogPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  if (!changelogRaw.includes(`## [${newVersion}]`)) {
    const updatedChangelog = changelogRaw.replace(
      '## [Unreleased]',
      `## [Unreleased]\n\n## [${newVersion}] - ${today}`
    );
    writePreservingEol(changelogPath, updatedChangelog, changelogRaw);
  }
}

// 5. Update lockfiles cleanly
try {
  execSync('npm i --package-lock-only', { cwd: rootDir, stdio: 'ignore' });
  execSync('npm --prefix vscode-extension i --package-lock-only', { cwd: rootDir, stdio: 'ignore' });
} catch (err) {
  console.warn('Warning: Failed to update package-lock.json files automatically. Please run npm install manually.');
}

console.log(`Successfully updated all files to version ${newVersion}`);
