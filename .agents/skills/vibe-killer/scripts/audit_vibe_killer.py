#!/usr/bin/env python3
"""
Vibe Killer — Technical SEO & Web Standards Automated Auditor
Scans codebases, HTML files, and web directories to audit the 20-point Vibe Killer checklist.
"""

import sys
import os
import re
import argparse
from pathlib import Path

# Fix Windows console UTF-8 output encoding
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Safe terminal formatting
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"


class VibeKillerAuditor:
    def __init__(self, root_dir: str):
        self.root = Path(root_dir).resolve()
        self.results = []
        self.total_points = 20
        self.passed_points = 0
        self.warnings = 0
        self.html_files = []
        self.public_files = []

    def log_result(self, item_num: int, title: str, status: str, details: str = ""):
        color = GREEN if status == "PASS" else (YELLOW if status == "WARN" else RED)
        icon = "[PASS]" if status == "PASS" else ("[WARN]" if status == "WARN" else "[FAIL]")
        if status == "PASS":
            self.passed_points += 1
        elif status == "WARN":
            self.warnings += 1

        self.results.append({
            "num": item_num,
            "title": title,
            "status": status,
            "icon": icon,
            "color": color,
            "details": details
        })

    def collect_files(self):
        extensions = [".html", ".htm", ".jsx", ".tsx", ".astro", ".svelte", ".vue"]
        for p in self.root.rglob("*"):
            if any(part in p.parts for part in ["node_modules", ".git", ".next", "dist", "build", ".cache", ".agents"]):
                continue
            if p.is_file():
                if p.suffix.lower() in extensions:
                    self.html_files.append(p)
                self.public_files.append(p)

    def audit_all(self):
        self.collect_files()

        all_html_content = ""
        primary_html = None
        for f in self.html_files:
            try:
                content = f.read_text(encoding="utf-8", errors="ignore")
                all_html_content += "\n" + content
                if primary_html is None and ("<html" in content or "index.html" in f.name):
                    primary_html = content
            except Exception:
                pass

        if not primary_html and self.html_files:
            try:
                primary_html = self.html_files[0].read_text(encoding="utf-8", errors="ignore")
            except Exception:
                primary_html = ""

        # 1. noindex tags
        noindex_found = re.search(r'content=["\'][^"\']*noindex[^"\']*["\']', all_html_content, re.I)
        if noindex_found:
            self.log_result(1, "Accidental noindex Tags", "FAIL", "Found 'noindex' tag in public code. Google will NOT index your site!")
        else:
            self.log_result(1, "Purge Bad noindex Tags", "PASS", "No unwanted noindex tags detected in scanned files.")

        # 2. robots.txt
        robots_file = next((f for f in self.public_files if f.name.lower() == "robots.txt"), None)
        if robots_file:
            content = robots_file.read_text(encoding="utf-8", errors="ignore")
            if "Disallow: /" in content and "Allow:" not in content:
                self.log_result(2, "robots.txt Configuration", "FAIL", "robots.txt is blocking all crawlers with 'Disallow: /'!")
            elif "sitemap" in content.lower():
                self.log_result(2, "robots.txt Configuration", "PASS", f"Valid robots.txt found with sitemap directive ({robots_file.relative_to(self.root)}).")
            else:
                self.log_result(2, "robots.txt Configuration", "WARN", "robots.txt found, but missing Sitemap pointer directive.")
        else:
            self.log_result(2, "robots.txt Configuration", "FAIL", "Missing robots.txt. Crawlers may hit 404.")

        # 3. sitemap.xml
        sitemap_file = next((f for f in self.public_files if "sitemap" in f.name.lower() and f.suffix.lower() in [".xml", ".ts", ".js"]), None)
        if sitemap_file:
            self.log_result(3, "Dynamic / XML Sitemap", "PASS", f"Found sitemap: {sitemap_file.relative_to(self.root)}")
        else:
            self.log_result(3, "Dynamic / XML Sitemap", "FAIL", "No sitemap.xml (or sitemap.ts) detected.")

        # 4. Search Console Verification
        gsc_meta = re.search(r'google-site-verification', all_html_content, re.I)
        if gsc_meta:
            self.log_result(4, "Search Console Verification", "PASS", "Google site verification meta tag detected.")
        else:
            self.log_result(4, "Search Console Verification", "WARN", "No Google Search Console verification meta tag found in markup.")

        # 5. Meta Titles
        titles = re.findall(r'<title>(.*?)</title>', all_html_content, re.I | re.S)
        if titles:
            title_text = titles[0].strip()
            if len(title_text) == 0:
                self.log_result(5, "Meta Titles", "FAIL", "Found empty <title> tag.")
            elif len(title_text) > 65:
                self.log_result(5, "Meta Titles", "WARN", f"Title length ({len(title_text)} chars) may be truncated on Google SERPs (>60 chars): '{title_text[:40]}...'")
            else:
                self.log_result(5, "Meta Titles", "PASS", f"Optimized title ({len(title_text)} chars): '{title_text}'")
        else:
            title_prop = re.search(r'title:\s*["\']([^"\']+)["\']', all_html_content)
            if title_prop:
                self.log_result(5, "Meta Titles", "PASS", f"Metadata title defined: '{title_prop.group(1)}'")
            else:
                self.log_result(5, "Meta Titles", "FAIL", "No <title> tag or metadata title export found.")

        # 6. Meta Descriptions
        desc = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)["\']', all_html_content, re.I)
        if not desc:
            desc = re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']description["\']', all_html_content, re.I)

        if desc:
            desc_text = desc.group(1).strip()
            if len(desc_text) < 40:
                self.log_result(6, "Meta Descriptions", "WARN", f"Meta description is too short ({len(desc_text)} chars). Recommended: 140-160 chars.")
            elif len(desc_text) > 165:
                self.log_result(6, "Meta Descriptions", "WARN", f"Meta description is too long ({len(desc_text)} chars). Recommended: 140-160 chars.")
            else:
                self.log_result(6, "Meta Descriptions", "PASS", f"Meta description optimized ({len(desc_text)} chars).")
        else:
            desc_prop = re.search(r'description:\s*["\']([^"\']+)["\']', all_html_content)
            if desc_prop:
                self.log_result(6, "Meta Descriptions", "PASS", "Framework metadata description defined.")
            else:
                self.log_result(6, "Meta Descriptions", "FAIL", "Missing <meta name=\"description\">.")

        # 7. og:image and Social Cards
        has_og_img = bool(re.search(r'property=["\']og:image["\']|images:\s*\[.*og', all_html_content, re.I))
        has_tw_card = bool(re.search(r'name=["\']twitter:card["\']|twitter:\s*{', all_html_content, re.I))
        if has_og_img and has_tw_card:
            self.log_result(7, "Open Graph & Social Cards", "PASS", "Both og:image and Twitter card tags detected.")
        elif has_og_img or has_tw_card:
            self.log_result(7, "Open Graph & Social Cards", "WARN", "Partial social tags detected (either og:image or twitter:card is missing).")
        else:
            self.log_result(7, "Open Graph & Social Cards", "FAIL", "Missing og:image and twitter:card tags. Links will preview without images.")

        # 8. Canonical Tags
        has_canonical = bool(re.search(r'<link[^>]+rel=["\']canonical["\']|canonical:\s*["\']', all_html_content, re.I))
        if has_canonical:
            self.log_result(8, "Canonical Tags", "PASS", "Canonical link tag present.")
        else:
            self.log_result(8, "Canonical Tags", "FAIL", "Missing <link rel=\"canonical\">. Risks duplicate content penalty.")

        # 9. Core Web Vitals (LCP guards: preloads, font-display)
        has_preload = bool(re.search(r'rel=["\']preload["\']|fetchpriority=["\']high["\']', all_html_content, re.I))
        has_font_swap = bool(re.search(r'font-display:\s*swap|display=swap', all_html_content, re.I))
        if has_preload or has_font_swap:
            self.log_result(9, "Core Web Vitals Optimization", "PASS", "Hero preloads and/or font-display:swap in place.")
        else:
            self.log_result(9, "Core Web Vitals Optimization", "WARN", "No hero image preload or font-display swap detected.")

        # 10. Image Compression & Modern Formats
        has_legacy_heavy_imgs = bool(re.search(r'\.(png|jpg|jpeg)["\']', all_html_content, re.I))
        has_webp_avif = bool(re.search(r'\.(webp|avif)["\']', all_html_content, re.I))
        if has_webp_avif:
            self.log_result(10, "Compress All Images", "PASS", "Modern WebP/AVIF formats in use.")
        elif has_legacy_heavy_imgs:
            self.log_result(10, "Compress All Images", "WARN", "Legacy PNG/JPG detected without WebP/AVIF alternatives.")
        else:
            self.log_result(10, "Compress All Images", "PASS", "No uncompressed image assets detected.")

        # 11. Alt Text on Images
        imgs_without_alt = re.findall(r'<img(?![^>]*\balt=)[^>]*>', all_html_content, re.I)
        if imgs_without_alt:
            self.log_result(11, "Alt Text on Images", "FAIL", f"Found {len(imgs_without_alt)} <img> tags missing alt attributes!")
        else:
            self.log_result(11, "Alt Text on Images", "PASS", "All <img> tags have alt attributes.")

        # 12. Enforce HTTPS & No Mixed Content
        insecure_links = re.findall(r'src=["\']http://[^"\']+["\']|href=["\']http://[^"\']+["\']', all_html_content, re.I)
        # filter out localhost/schemas
        insecure_links = [l for l in insecure_links if "schema.org" not in l and "localhost" not in l and "w3.org" not in l]
        if insecure_links:
            self.log_result(12, "Enforce Strict HTTPS", "FAIL", f"Found {len(insecure_links)} insecure HTTP asset URLs (mixed content).")
        else:
            self.log_result(12, "Enforce Strict HTTPS", "PASS", "No mixed-content HTTP URLs detected.")

        # 13. Exactly 1 H1 Tag Per Page
        h1_tags = re.findall(r'<h1\b[^>]*>(.*?)</h1>', primary_html or "", re.I | re.S)
        if len(h1_tags) == 1:
            clean_h1 = re.sub(r'<[^>]+>', '', h1_tags[0]).strip()
            self.log_result(13, "Exactly 1 H1 Tag Per Page", "PASS", f"Single H1 found: '{clean_h1[:40]}...'")
        elif len(h1_tags) > 1:
            self.log_result(13, "Exactly 1 H1 Tag Per Page", "FAIL", f"Found {len(h1_tags)} <h1> tags on primary template. Exactly 1 is recommended.")
        elif len(h1_tags) == 0:
            self.log_result(13, "Exactly 1 H1 Tag Per Page", "FAIL", "No <h1> tag found on primary template.")

        # 14. Semantic Heading Hierarchy
        headings = re.findall(r'<h([1-6])\b', primary_html or "", re.I)
        heading_levels = [int(h) for h in headings]
        skipped = False
        if heading_levels:
            for i in range(len(heading_levels) - 1):
                if heading_levels[i+1] > heading_levels[i] + 1:
                    skipped = True
                    break
        if skipped:
            self.log_result(14, "Semantic Heading Hierarchy", "WARN", "Skipped heading levels detected (e.g. H1 to H3 without H2).")
        else:
            self.log_result(14, "Semantic Heading Hierarchy", "PASS", "Heading levels follow strict hierarchical order.")

        # 15. Schema Markup / JSON-LD
        has_schema = bool(re.search(r'application/ld\+json', all_html_content, re.I))
        if has_schema:
            self.log_result(15, "Structured Data (JSON-LD)", "PASS", "Found JSON-LD schema markup script.")
        else:
            self.log_result(15, "Structured Data (JSON-LD)", "FAIL", "No JSON-LD schema markup detected. Missing rich snippets.")

        # 16. Internal Linking & Anchor Text
        dummy_anchors = re.findall(r'<a[^>]+href=["\'](?:#|javascript:void\(0\))["\']', all_html_content, re.I)
        if len(dummy_anchors) > 5:
            self.log_result(16, "Strategic Internal Linking", "WARN", f"Found {len(dummy_anchors)} dummy href='#' links. Convert to <button> or real links.")
        else:
            self.log_result(16, "Strategic Internal Linking", "PASS", "Healthy internal links with few or no dummy anchors.")

        # 17. Broken Links & Dead Anchors
        broken_placeholders = re.findall(r'href=["\'](?:undefined|null|TODO)["\']', all_html_content, re.I)
        if broken_placeholders:
            self.log_result(17, "Broken Links & Placeholders", "FAIL", f"Found {len(broken_placeholders)} placeholder/broken links (e.g. href='undefined').")
        else:
            self.log_result(17, "Broken Links & Placeholders", "PASS", "No broken placeholder hrefs found.")

        # 18. Clean URL Slugs
        bad_slugs = re.findall(r'href=["\'][^"\']*[A-Z_][^"\']*["\']', all_html_content)
        # filter external or files
        bad_slugs = [s for s in bad_slugs if not s.startswith("http") and not any(ext in s for ext in [".png", ".jpg", ".css", ".js", ".svg", ".json"])]
        if len(bad_slugs) > 3:
            self.log_result(18, "Clean URL Slugs", "WARN", "Found internal links with uppercase or underscores. Use lowercase kebab-case.")
        else:
            self.log_result(18, "Clean URL Slugs", "PASS", "Internal URLs follow clean kebab-case conventions.")

        # 19. Mobile Responsiveness & Viewport
        has_viewport = bool(re.search(r'<meta[^>]+name=["\']viewport["\']', all_html_content, re.I))
        if has_viewport:
            self.log_result(19, "Mobile Responsiveness (Viewport)", "PASS", "Standard viewport meta tag is present.")
        else:
            self.log_result(19, "Mobile Responsiveness (Viewport)", "FAIL", "Missing <meta name=\"viewport\"> tag! Mobile devices will zoom out.")

        # 20. Fast Font Loading & Preconnect
        has_font_preconnect = bool(re.search(r'preconnect["\'][^>]+fonts\.(?:googleapis|gstatic)\.com', all_html_content, re.I))
        has_self_hosted_fonts = bool(re.search(r'@font-face|next/font|@fontsource', all_html_content, re.I))
        if has_font_preconnect or has_self_hosted_fonts:
            self.log_result(20, "Fast Fonts & Asset Loading", "PASS", "Font preconnects or self-hosted fonts detected.")
        else:
            self.log_result(20, "Fast Fonts & Asset Loading", "WARN", "Fonts loaded without preconnect or modern font-face.")

    def print_report(self):
        score = int((self.passed_points / self.total_points) * 100)
        grade = "A+" if score >= 90 else ("B" if score >= 75 else ("C" if score >= 60 else "F"))

        print("\n" + BOLD + "=" * 70 + RESET)
        print(f"{CYAN}{BOLD}               VIBE KILLER -- TECHNICAL SEO AUDIT REPORT{RESET}")
        print(BOLD + "=" * 70 + RESET)
        print(f"Target Directory: {self.root}")
        print(f"Files Scanned:    {len(self.html_files)} template/markup files")
        print("-" * 70)

        for res in self.results:
            print(f"{res['icon']} [{res['num']:02d}] {BOLD}{res['title']:<32}{RESET} -> {res['color']}{res['status']}{RESET}")
            if res['details']:
                print(f"     |-- {res['details']}")

        print("-" * 70)
        score_color = GREEN if score >= 80 else (YELLOW if score >= 60 else RED)
        print(f"{BOLD}Vibe Killer Health Score:{RESET} {score_color}{score}% ({self.passed_points}/{self.total_points} Passed, {self.warnings} Warnings, Grade: {grade}){RESET}")
        if score < 100:
            print(f"\n{YELLOW}[*] Run '/vibe-killer' in your AI assistant to auto-generate and apply all fixes!{RESET}\n")
        else:
            print(f"\n{GREEN}[+] Flawless! Your site is technically bulletproof and Google-crawl ready.{RESET}\n")
        print(BOLD + "=" * 70 + RESET + "\n")


def main():
    parser = argparse.ArgumentParser(description="Vibe Killer Technical SEO Auditor")
    parser.add_argument("path", nargs="?", default=".", help="Root directory of the project to audit")
    args = parser.parse_args()

    auditor = VibeKillerAuditor(args.path)
    auditor.audit_all()
    auditor.print_report()


if __name__ == "__main__":
    main()
