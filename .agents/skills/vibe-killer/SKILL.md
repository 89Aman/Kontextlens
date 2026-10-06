---
name: vibe-killer
description: The ultimate technical SEO, crawlability, performance, and web standards audit & auto-fix skill. Eliminates sloppy "vibe-coded" flaws (accidental noindex tags, missing meta titles/descriptions, broken links, missing sitemap.xml or robots.txt, abysmal Core Web Vitals, chaotic heading hierarchies, multiple H1s, uncompressed images, missing alt text, absent Open Graph/Twitter social cards, missing canonical tags, insecure HTTP, absent JSON-LD schema markup, bad URL slugs, weak internal links, and mobile layout shifts) to make any web app or landing page completely discoverable, indexable, and rankable on Google and other search engines. Trigger on "/vibe-killer", "/vibekiller", "vibe killer", "vibe-killer", "google isn't showing your vibe coded", "fix my vibe coded app", "why is google not indexing my site", "audit technical seo", "fix web vitals and seo", or "production seo readiness".
---

# Vibe Killer — Technical SEO, Discoverability & Web Standards Engine

## Purpose

"Vibe coding" gets an application running visually in minutes, but leaves it practically **invisible to Google, web crawlers, and real-world users**. AI-generated codebases notoriously ship with:
- Accidental `noindex` flags or blocked crawler directives
- Missing or generic `<title>` and `<meta name="description">` tags
- No `sitemap.xml` or `robots.txt`
- Catastrophic Core Web Vitals (LCP > 4s, layout shifts, uncompressed assets)
- Multiple or skipped `<h1>` through `<h6>` heading tags
- Broken internal links, missing `alt` attributes, and non-canonical URL duplication
- Complete absence of Open Graph (`og:image`) and structured JSON-LD schema markup
- Flawed mobile responsiveness and mixed HTTP/HTTPS assets

**Vibe Killer** is the ruthless, automated antidote. It audits, diagnoses, and auto-fixes every single technical SEO and performance defect to transform raw AI prototypes into high-ranking, production-grade web properties.

---

## When to Use

Activate this skill when:
- The user mentions: `/vibe-killer`, `/vibekiller`, `vibe killer`, or *"Google isn't showing my site"*.
- Launching or auditing a newly generated web application, landing page, SaaS, or blog.
- Inspecting a project built with Next.js, Vite/React, Astro, Nuxt, SvelteKit, or static HTML.
- Preparing for public launch, search engine indexing, or a Google Search Console inspection.
- Diagnosing why a site has 0 impressions, failed Core Web Vitals, or crawler 404 errors.

---

## The 20-Point Vibe Killer Audit & Remediation Matrix

Every item from the viral vibe-coding checklist is addressed with strict rules, automated detection, and instant code remediation:

```
                          THE VIBE KILLER 20-POINT AUDIT
┌──────────────────────────────┬──────────────────────────────┬──────────────────────────────┐
│       CRAWL & INDEXING       │      METADATA & SOCIAL       │    PERFORMANCE & VITALS      │
├──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 1. ❌ Purge Bad Noindex      │ 5. ✅ Meta Titles            │ 9.  ✅ Core Web Vitals (LCP) │
│ 2. ✅ robots.txt Config      │ 6. ✅ Meta Descriptions      │ 10. ✅ Image Compression     │
│ 3. ✅ sitemap.xml Engine     │ 7. ✅ og:image & Social Card │ 11. ✅ Image Alt Attributes  │
│ 4. ✅ Search Console Verify  │ 8. ✅ Canonical Tags         │ 12. ✅ Enforce Strict HTTPS  │
├──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│     SEMANTICS & CONTENT      │     SITE ARCHITECTURE        │     MOBILE & UX INTEGRITY    │
├──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 13. ✅ Exactly 1 H1 Tag      │ 17. ❌ Kill Broken Links     │ 19. ✅ Mobile Responsiveness │
│ 14. ✅ Semantic H1-H6 Order  │ 18. ✅ Clean URL Slugs       │ 20. ✅ Fast Font & Asset CDN │
│ 15. ✅ JSON-LD Schema Markup │                              │                              │
│ 16. ✅ Strategic Internal Link│                              │                              │
└──────────────────────────────┴──────────────────────────────┴──────────────────────────────┘
+ BONUS: ✅ Backlink & Distribution Strategy Playbook
```

---

### 1. ❌ Accidental / Rogue `noindex` Tags
- **The Vibe-Coded Flaw**: Boilerplates or staging configs often leave `<meta name="robots" content="noindex, nofollow">` or an HTTP header `X-Robots-Tag: noindex`. Google respects this immediately and drops the site from indexing entirely.
- **Audit Step**: Scan all HTML, JSX, TSX, layout files, and server middleware for `noindex`, `nofollow`, or `none`.
- **Fix**:
  - Remove `noindex` from all public production routes.
  - Retain `noindex, nofollow` ONLY for private routes (e.g. `/admin/*`, `/dashboard/settings`, `/checkout/confirmation`, `/auth/*`).
  - Standard production tag:
    ```html
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    ```

### 2. ✅ `robots.txt` Configuration
- **The Vibe-Coded Flaw**: Missing file (returns 404), or generic boilerplates blocking `/` (`Disallow: /`).
- **Audit Step**: Check `/public/robots.txt`, `/app/robots.ts`, or root server routes.
- **Fix**: Create or update `robots.txt`:
  ```txt
  User-agent: *
  Allow: /
  Disallow: /api/
  Disallow: /admin/
  Disallow: /private/

  Sitemap: https://YOUR_DOMAIN.com/sitemap.xml
  ```

### 3. ✅ Dynamic `sitemap.xml`
- **The Vibe-Coded Flaw**: No sitemap exists, or it has dead staging URLs (`localhost:3000`, `xyz.vercel.app`).
- **Audit Step**: Verify existence of valid `sitemap.xml` adhering to the Sitemaps XML protocol.
- **Fix**: Generate clean XML with `loc`, `lastmod`, `changefreq`, and `priority`:
  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url>
      <loc>https://YOUR_DOMAIN.com/</loc>
      <lastmod>2026-09-14</lastmod>
      <changefreq>daily</changefreq>
      <priority>1.0</priority>
    </url>
    <url>
      <loc>https://YOUR_DOMAIN.com/features</loc>
      <lastmod>2026-09-14</lastmod>
      <changefreq>weekly</changefreq>
      <priority>0.8</priority>
    </url>
  </urlset>
  ```
  *(For Next.js App Router, scaffold `app/sitemap.ts` exporting `MetadataRoute.Sitemap`).*

### 4. ✅ Google Search Console & Webmaster Verification
- **The Vibe-Coded Flaw**: The developer builds the app, assumes Google will automatically discover it without registering ownership, and has zero visibility into crawl errors, index coverage, or search queries.
- **Audit Step**: Check for verification tags in HTML `<head>` or DNS TXT records.
- **Fix**:
  - Add Google Search Console verification meta tag:
    ```html
    <meta name="google-site-verification" content="YOUR_GSC_VERIFICATION_TOKEN" />
    <meta name="msvalidate.01" content="YOUR_BING_VERIFICATION_TOKEN" />
    ```
  - Provide instructions for DNS verification (`google-site-verification=...` TXT record on root domain).
  - Guide immediate submission of `https://YOUR_DOMAIN.com/sitemap.xml` inside Search Console.

### 5. ✅ Optimized Meta Titles
- **The Vibe-Coded Flaw**: Title is "Vite + React", "Create Next App", "Home", or truncated/missing.
- **Audit Step**: Ensure every page has a distinct `<title>` between 50–60 characters.
- **Pattern**: `[Primary Keyword / Value Proposition] — [Secondary Benefit] | [Brand]`
  - Example: `AI Code Intelligence & Context Engine — Instant Bug Discovery | ContextLens`
  - Max length: 60 characters (to avoid pixel cutoff in SERP snippets).

### 6. ✅ Compelling Meta Descriptions
- **The Vibe-Coded Flaw**: Empty, generic ("Welcome to our website"), or over 160 characters.
- **Audit Step**: Verify every route has a unique description between 140–160 characters.
- **Requirement**: Must include the primary keyword, an active emotional hook or solution, and a clear call to action (CTA).
  - Example: `Inspect code context, diagnose hidden architecture bugs, and boost developer speed with ContextLens. Open source, blazing fast, and IDE-native. Try it free.`

### 7. ✅ Open Graph (`og:image`) & Social Cards
- **The Vibe-Coded Flaw**: When shared on Twitter/X, LinkedIn, Discord, or Slack, the link appears as an ugly plain text URL with no preview image.
- **Audit Step**: Check for all Open Graph and Twitter Card tags + physical existence of preview image.
- **Fix**:
  ```html
  <!-- Open Graph / Facebook / LinkedIn -->
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://YOUR_DOMAIN.com/" />
  <meta property="og:title" content="Your Compelling Title Here" />
  <meta property="og:description" content="Your 150-char punchy description." />
  <meta property="og:image" content="https://YOUR_DOMAIN.com/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Preview of App Dashboard and Core Features" />

  <!-- Twitter / X -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Your Compelling Title Here" />
  <meta name="twitter:description" content="Your 150-char punchy description." />
  <meta name="twitter:image" content="https://YOUR_DOMAIN.com/og-image.png" />
  ```
  *(Image standard: 1200x630px, PNG or WebP, crisp contrast, high visual punch, < 300KB).*

### 8. ✅ Canonical Tags
- **The Vibe-Coded Flaw**: Missing canonical tags cause duplicate content splits across `http://`, `https://`, `www`, non-`www`, trailing slashes (`/about` vs `/about/`), and marketing tracking query params (`?ref=producthunt`, `?utm_source=...`).
- **Audit Step**: Verify presence of self-referencing `<link rel="canonical" href="..." />`.
- **Fix**:
  ```html
  <link rel="canonical" href="https://YOUR_DOMAIN.com/clean-path" />
  ```

### 9. ✅ Core Web Vitals (LCP, INP, CLS)
- **The Vibe-Coded Flaw**: Giant uncompressed bundles, unoptimized web fonts blocking rendering, layout jumps when images or ads load.
- **Audit Step & Thresholds**:
  - **LCP (Largest Contentful Paint)**: Must be **< 2.5 seconds**.
    - Preload hero banner: `<link rel="preload" as="image" href="/hero.webp" fetchpriority="high">`
    - Font swap: `font-display: swap;`
  - **INP (Interaction to Next Paint)**: Must be **< 200 milliseconds**.
    - Avoid blocking main thread; defer analytics scripts (`defer` or Web Worker via Partytown).
  - **CLS (Cumulative Layout Shift)**: Must be **< 0.1**.
    - Every `<img>`, `<video>`, `<canvas>`, and `<iframe>` MUST have explicit `width` and `height` attributes or CSS `aspect-ratio`.
    - Reserve layout containers for dynamic async widgets/skeletons.

### 10. ✅ Compress All Images (WebP / AVIF & Responsive)
- **The Vibe-Coded Flaw**: Serving 4MB uncompressed PNG or camera JPEG files directly from public directories.
- **Audit Step**: Detect all image assets > 150KB and legacy `.png`/`.jpg` formats.
- **Fix**:
  - Convert to WebP or AVIF at 80-85% quality.
  - Implement native lazy loading on non-hero images: `loading="lazy"` and `decoding="async"`.
  - Use responsive `srcset` or modern picture elements:
    ```html
    <picture>
      <source srcset="/images/hero.avif" type="image/avif" />
      <source srcset="/images/hero.webp" type="image/webp" />
      <img src="/images/hero.jpg" alt="ContextLens Dashboard Architecture" width="1200" height="630" fetchpriority="high" />
    </picture>
    ```

### 11. ✅ Alt Text on Every Image
- **The Vibe-Coded Flaw**: `<img src="icon.svg">` with no `alt`, or worse: `alt="image"`, `alt="logo"`, `alt="screenshot"`.
- **Audit Step**: Scan every `<img>` element for missing, empty, or boilerplate `alt` attributes.
- **Fix**:
  - Informative images: Descriptive, keyword-conscious text explaining the visual function (e.g. `alt="ContextLens dependency graph visualization highlighting circular import warnings"`).
  - Purely decorative elements: `alt=""` and `aria-hidden="true"`.

### 12. ✅ Enforce HTTPS & Security Headers
- **The Vibe-Coded Flaw**: Mixed content warnings (`http://` CDNs, scripts, or images on an `https://` site), missing HSTS.
- **Audit Step**: Search codebase for hardcoded `http://` asset links.
- **Fix**:
  - Upgrade insecure requests meta tag:
    ```html
    <meta http-equiv="Content-Security-Policy" content="upgrade-insecure-requests">
    ```
  - Configure production headers (e.g. in `next.config.js`, `_headers`, or Cloudflare/Vercel config):
    - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
    - `X-Content-Type-Options: nosniff`
    - `X-Frame-Options: SAMEORIGIN`
    - `Referrer-Policy: strict-origin-when-cross-origin`

### 13. ✅ Strict Single `<h1>` Tag Per Page
- **The Vibe-Coded Flaw**: Multiple `<h1>` tags scattered across navbars, cards, and footers (common when using modular AI component generators), or zero `<h1>` tags.
- **Audit Step**: Verify that each route renders **exactly one `<h1>` tag**.
- **Fix**: The single `<h1>` must define the primary topical identity of that specific page. Subsections must step down to `<h2>`.

### 14. ✅ Semantic Heading Hierarchy (H1 -> H2 -> H3)
- **The Vibe-Coded Flaw**: Jumping from `<h1>` directly to `<h4>`, or using `<h3>` simply because "the text size looks nice in the CSS".
- **Audit Step**: Check heading nesting level changes. No skipping levels (e.g. `H1` to `H3` without an intervening `H2`).
- **Rule**: Style with CSS utility classes, NOT by abusing heading tag levels.

### 15. ✅ Structured Data / JSON-LD Schema Markup
- **The Vibe-Coded Flaw**: Zero structured metadata, missing out on Google Rich Snippets, Knowledge Graph panels, star ratings, and software cards.
- **Audit Step**: Inspect for `<script type="application/ld+json">`.
- **Fix**: Inject validated JSON-LD schema (tailored to the app):
  ```html
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "ContextLens",
    "operatingSystem": "All",
    "applicationCategory": "DeveloperApplication",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    },
    "description": "Next-generation developer tool for deep repository context, visualization, and autonomous debugging.",
    "author": {
      "@type": "Organization",
      "name": "ContextLens Team",
      "url": "https://YOUR_DOMAIN.com"
    }
  }
  </script>
  ```
  *(For content sites: also generate `BreadcrumbList`, `Organization`, and `FAQPage` schemas).*

### 16. ✅ Strategic Internal Linking & Anchor Text
- **The Vibe-Coded Flaw**: Orphaned routes, links that use `href="#"` or generic anchor text like "click here", "read more", "link".
- **Audit Step**: Audit all `<a>` tags for descriptive anchor text and proper internal linking paths.
- **Fix**:
  - Replace vague labels with semantic keywords (e.g. `[Explore the Documentation]` -> `<a href="/docs">explore our API documentation</a>`).
  - Add breadcrumbs navigation (`<nav aria-label="Breadcrumb">`) to nested routes.
  - Implement related features / relevant post cross-links.

### 17. ❌ Kill Broken Links & Dead Anchors
- **The Vibe-Coded Flaw**: `href="#"`, `href="undefined"`, `href="/todo"`, or broken external 404 links.
- **Audit Step**: Crawl all internal links and verify target routes exist.
- **Fix**:
  - Convert interactive dummy anchors into accessible semantic buttons: `<button type="button">`.
  - Fix typos in path routing.
  - Ensure custom 404 page exists (`not-found.tsx` or `404.html`) with clear navigation back to active sections.

### 18. ✅ Clean URL Slugs
- **The Vibe-Coded Flaw**: `/page?id=128&category=misc`, `/Feature_Details.html`, uppercase characters, spaces, special symbols.
- **Audit Step**: Verify route paths are lowercase, kebab-cased, descriptive, and human-readable.
- **Standard**:
  - ❌ Bad: `/Product_Page_v2?item=analytics`
  - ✅ Good: `/features/repository-analytics`

### 19. ✅ Mobile Responsiveness & Viewport Integrity
- **The Vibe-Coded Flaw**: Missing viewport tag, horizontal scrollbars caused by fixed pixel widths (`width: 1200px` or `w-[1200px]`), unclickable tiny buttons.
- **Audit Step**: Check for viewport tag and responsive layout breaks.
- **Fix**:
  - Standard viewport meta:
    ```html
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
    ```
  - Ensure zero horizontal overflow (`overflow-x: hidden` on container or flex-wrap).
  - Minimum touch target size: 48x48px with adequate padding for mobile taps.

### 20. ✅ Fast Font & Asset Loading
- **The Vibe-Coded Flaw**: Blocking Google Fonts `@import url(...)` in external CSS causing white-screen flash (FOIT).
- **Audit Step**: Check `<head>` for font preconnects and display strategies.
- **Fix**:
  ```html
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  ```
  Or self-host fonts with `next/font` or `@fontsource/*` for zero-layout-shift instant loading.

---

### BONUS: 🚀 Backlink & Distribution Strategy Playbook

Code fixes alone won't get you to #1 on Google without off-page domain authority. Vibe Killer provides an immediate 10-step launch playbook:

1. **Top Tier Directories**:
   - Submit to Product Hunt, Hacker News Show HN, Betalist, AlternativeTo, SaaSHub, Toolify.
2. **Developer & Open Source Ecosystem**:
   - Publish to GitHub, npm, PyPI, Chrome Web Store (if extension).
   - Submit PRs to curated `awesome-*` lists matching your category.
3. **High-Authority Content Syndication**:
   - Write technical launch stories on Dev.to, Hashnode, Medium, and Reddit (r/webdev, r/SideProject, r/selfhosted).
4. **Social Amplification**:
   - Post release video on X/Twitter, LinkedIn, and YouTube with canonical link back to the homepage.

---

## Autonomous Execution Workflow

When `/vibe-killer` is invoked on a codebase:

### Phase 1: Deep Scan & Audit
1. Inspect project structure (Next.js, Vite, HTML, Astro, Nuxt, Remix).
2. Scan all HTML/JSX/TSX files, `public/` assets, `package.json`, and routing tables.
3. Run the automated audit script `audit_vibe_killer.py` to test all 20 checkpoints.
4. Output a **Vibe Killer Scorecard (0–100%)** detailing Pass, Fail, and Critical Blockers.

### Phase 2: Automated Remediation
1. **Fix Crawlability**: Create or patch `robots.txt` and `sitemap.xml`.
2. **Purge Blockers**: Delete accidental `noindex` tags.
3. **Inject Meta**: Add title, description, canonicals, viewport, and Open Graph / Twitter tags.
4. **Structure Semantics**: Enforce single `<h1>`, fix `<h2>`-`<h6>` hierarchy, add image `alt` attributes.
5. **Inject Schema**: Generate custom JSON-LD structured data script.
6. **Patch Performance**: Add image dimensions, lazy loading, font preconnects, and layout shift guards.

### Phase 3: Verification & Launch Guide
1. Re-run audit script to prove 100% compliance.
2. Provide copy-paste Google Search Console submission commands.
3. Deliver the custom Backlink & Distribution Strategy.

---

## Universal Framework Integration Templates

### Next.js (App Router `layout.tsx`)
```tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://YOUR_DOMAIN.com'),
  title: {
    default: 'Primary Keyword & Value — Secondary Hook | Brand',
    template: '%s | Brand',
  },
  description: 'Punchy 150-character meta description with compelling value proposition and CTA.',
  keywords: ['software', 'developer tool', 'code intelligence', 'react', 'nextjs'],
  authors: [{ name: 'Your Brand' }],
  creator: 'Your Brand',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://YOUR_DOMAIN.com',
    title: 'Primary Keyword & Value — Secondary Hook | Brand',
    description: 'Punchy 150-character meta description with compelling value proposition.',
    siteName: 'Brand',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Brand Application Dashboard Preview',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Primary Keyword & Value — Secondary Hook | Brand',
    description: 'Punchy 150-character meta description with compelling value proposition.',
    images: ['/og-image.png'],
  },
  alternates: {
    canonical: './',
  },
};
```

### Static / Vite / React (`index.html`)
```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Primary Keyword — Secondary Hook | Brand</title>
    <meta name="description" content="Punchy 150-character meta description with compelling value proposition." />
    <link rel="canonical" href="https://YOUR_DOMAIN.com/" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />

    <!-- Open Graph -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://YOUR_DOMAIN.com/" />
    <meta property="og:title" content="Primary Keyword — Secondary Hook | Brand" />
    <meta property="og:description" content="Punchy 150-character meta description with compelling value proposition." />
    <meta property="og:image" content="https://YOUR_DOMAIN.com/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Brand Application Preview" />

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Primary Keyword — Secondary Hook | Brand" />
    <meta name="twitter:description" content="Punchy 150-character meta description." />
    <meta name="twitter:image" content="https://YOUR_DOMAIN.com/og-image.png" />

    <!-- Schema Markup -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "name": "Brand",
      "operatingSystem": "All",
      "applicationCategory": "DeveloperApplication",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
    }
    </script>
  </head>
  <body>
    <!-- Strictly single H1 per view -->
    <h1>Primary Keyword Heading</h1>
  </body>
</html>
```
