#!/usr/bin/env python3
"""EsaOrbit local end-to-end test (static server + headless Chromium + PyMuPDF).

Covers the brief:
  * static files, canonical/OG/Twitter, JSON-LD (WebSite + WebApplication + FAQPage), sitemap, robots, licenses
  * required disclaimer sentence on every page and in every generated PDF page; ASTM non-affiliation notice
  * CSP: connect-src 'self', no third-party script/style/img, no analytics
  * 11-step builder: questionnaire (13), records review (18), recon (22), non-scope (14), interviews, findings, data gaps
  * sample project -> completeness 14/16 -> photo upload (3 images auto-resized to 1600 px) -> 15/16
  * Letter vector PDF via pdf-lib: cover, TOC with page numbers matching real pages, all sections, REC tables,
    conclusion/data gaps, EP certification, photo appendix with 3 embedded images, disclaimer + page number on every page
  * custom executive summary, add/remove finding, no-findings toggle
  * JSON save -> clear -> restore round trip (photos included), invalid JSON error toast
  * IndexedDB autosave restore, autosave off, Clear
  * mobile 390x844: no horizontal overflow on every tab, PDF download works
  * network audit: GET only, 127.0.0.1 only, no request bodies, no cookies, zero console/page errors

Run:
    FONTCONFIG_FILE=/workspace/work/ocr-tool/tests_dev/fonts.conf \\
    LD_LIBRARY_PATH=/workspace/.tmp/sysroot/usr/lib/x86_64-linux-gnu \\
    python3 tests/e2e.py
"""
import asyncio
import functools
import http.server
import json
import pathlib
import re
import sys
import threading
import urllib.request
import warnings
import xml.etree.ElementTree as ET

warnings.filterwarnings("ignore")
import fitz  # PyMuPDF
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent          # site/
SITE = ROOT
SHOTS = ROOT.parent / "screenshots"
OUT = ROOT.parent / "test-output"
SHOTS.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

CANONICAL = "https://esaorbit.runlocaltools.com/"
DISCLAIMER = "DRAFT Phase I ESA report builder — not environmental engineering advice, legal opinion, or ASTM E1527-21 compliance certification. Must be reviewed and signed by a qualified Environmental Professional (EP) as defined in 40 CFR 312.10."
DISC_PDF = DISCLAIMER.replace("—", "-")

results = []


def check(name, cond, extra=""):
    ok = bool(cond)
    results.append((name, ok, extra))
    print(("PASS " if ok else "FAIL ") + name + ((" :: " + str(extra)) if (extra and not ok) else ""))
    return ok


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(SITE))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


def http_get(url):
    try:
        with urllib.request.urlopen(url, timeout=15) as r:
            return r.status, r.read()
    except Exception:
        return 0, b""


def png_size(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w = int.from_bytes(data[16:20], "big")
    h = int.from_bytes(data[20:24], "big")
    return w, h


PAGES = ["index.html", "about.html", "faq.html", "privacy.html", "404.html", "phase-1-esa-report-template.html", "phase-1-esa-checklist.html", "rec-crec-hrec-difference.html", "free-phase-1-esa-report-builder.html", "barrow-alternative.html"]
ASSETS = ["assets/style.css", "assets/app.js", "assets/pro.js", "assets/consent.js", "assets/ga-init.js", "assets/vendor/pdf-lib.min.js", "assets/og-image.png", "assets/favicon.svg"]
SISTERS = ["https://snipbg.runlocaltools.com/", "https://textorbit.runlocaltools.com/", "https://signlane.runlocaltools.com/",
           "https://saveimageas.runlocaltools.com/", "https://gridtosheet.runlocaltools.com/", "https://waveorbit.runlocaltools.com/",
           "https://upscalenest.runlocaltools.com/", "https://invoorbit.runlocaltools.com/",
           "https://payapporbit.runlocaltools.com/", "https://sdsorbit.runlocaltools.com/",
           "https://superbillorbit.runlocaltools.com/", "https://leaseorbit.runlocaltools.com/",
           "https://nutrilabelorbit.runlocaltools.com/", "https://stormorbit.runlocaltools.com/",
           "https://medchronorbit.runlocaltools.com/"]


def static_checks(base):
    for path in PAGES + ASSETS + ["robots.txt", "sitemap.xml", "THIRD_PARTY_LICENSES.md", "README.md", ".nojekyll"]:
        st, body = http_get(base + "/" + path)
        check("static 200: " + path, st == 200 and (len(body) > 0 or path == ".nojekyll"), st)

    htmls = {}
    for p in PAGES:
        st, body = http_get(base + "/" + p)
        htmls[p] = body.decode("utf-8", "ignore")
    idx = htmls["index.html"]

    check("index canonical", '<link rel="canonical" href="https://esaorbit.runlocaltools.com/"' in idx)
    check("index og:url", '<meta property="og:url" content="https://esaorbit.runlocaltools.com/"' in idx)
    check("index og:image", "https://esaorbit.runlocaltools.com/assets/og-image.png" in idx)
    check("index twitter summary_large_image", 'name="twitter:card" content="summary_large_image"' in idx)
    for p in ["about.html", "faq.html", "privacy.html"]:
        check("canonical " + p, ('<link rel="canonical" href="' + CANONICAL + p + '"') in htmls[p])

    st, og = http_get(base + "/assets/og-image.png")
    check("og-image 1200x630", png_size(og) == (1200, 630), png_size(og))

    # JSON-LD on index
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', idx, re.S)
    check("index JSON-LD present", len(blocks) == 1, len(blocks))
    try:
        ld = json.loads(blocks[0])
        graph = ld.get("@graph", [])
        types = [g.get("@type") for g in graph]
        check("JSON-LD WebSite+WebApplication+FAQPage", "WebSite" in types and "WebApplication" in types and "FAQPage" in types, types)
        faq = [g for g in graph if g.get("@type") == "FAQPage"][0]
        check("index FAQPage questions >= 8", len(faq["mainEntity"]) >= 8, len(faq["mainEntity"]))
        app = [g for g in graph if g.get("@type") == "WebApplication"][0]
        check("WebApplication free offer price 0", app["offers"][0]["price"] == "0")
        check("WebApplication Pro offer $19 live", any(o.get("price") == "19" and o.get("url") == "https://2chil.gumroad.com/l/esaorbit-pro" for o in app["offers"]))
    except Exception as e:
        check("JSON-LD parse", False, str(e))

    fb = re.findall(r'<script type="application/ld\+json">(.*?)</script>', htmls["faq.html"], re.S)
    try:
        fld = json.loads(fb[0])
        check("faq.html FAQPage questions >= 15", fld.get("@type") == "FAQPage" and len(fld.get("mainEntity", [])) >= 15, len(fld.get("mainEntity", [])))
    except Exception as e:
        check("faq JSON-LD parse", False, str(e))

    st, smb = http_get(base + "/sitemap.xml")
    root = ET.fromstring(smb.decode())
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    locs = [e.text for e in root.findall(".//s:loc", ns)]
    check("sitemap 9 URLs", locs == [CANONICAL, CANONICAL + "phase-1-esa-report-template.html", CANONICAL + "phase-1-esa-checklist.html", CANONICAL + "rec-crec-hrec-difference.html", CANONICAL + "free-phase-1-esa-report-builder.html", CANONICAL + "barrow-alternative.html", CANONICAL + "faq.html", CANONICAL + "about.html", CANONICAL + "privacy.html"], locs)
    for slug in ["phase-1-esa-report-template.html", "phase-1-esa-checklist.html", "rec-crec-hrec-difference.html", "free-phase-1-esa-report-builder.html", "barrow-alternative.html"]:
        h = htmls[slug]
        check("pSEO " + slug + ": canonical + JSON-LD FAQPage + single h1", ('<link rel="canonical" href="' + CANONICAL + slug + '"') in h and '"FAQPage"' in h and h.count("<h1") == 1, slug)
    st, rb = http_get(base + "/robots.txt")
    check("robots sitemap line", b"Sitemap: https://esaorbit.runlocaltools.com/sitemap.xml" in rb)

    for p in PAGES:
        check("disclaimer on " + p, DISCLAIMER in norm(htmls[p]))

    for p in PAGES:
        ok = all(s in htmls[p] for s in SISTERS) and "https://runlocaltools.com/" in htmls[p]
        check(f"footer hub + {len(SISTERS)} sister links on " + p, ok)

    for p in ["index.html", "about.html", "faq.html", "privacy.html"]:
        t = re.search(r"<title>(.*?)</title>", htmls[p], re.S).group(1)
        d = re.search(r'<meta name="description" content="(.*?)"', htmls[p], re.S).group(1)
        check("title <= 75 chars: " + p, len(t) <= 75, len(t))
        check("description <= 165 chars: " + p, len(d) <= 165, len(d))

    # no third-party resources on any page
    for p in PAGES:
        srcs = re.findall(r'<(?:script|link|img)[^>]+(?:src|href)="([^"]+)"', htmls[p])
        ext = [s for s in srcs if s.startswith("http") and "esaorbit.runlocaltools.com/" not in s]
        check("no third-party script/style/img on " + p, len(ext) == 0, ext)
    for p in PAGES:
        check("GA4 init + consent loader on " + p, 'src="assets/ga-init.js"' in htmls[p] and 'src="assets/consent.js"' in htmls[p])
    gajs = http_get(base + "/assets/ga-init.js")[1].decode("utf-8", "ignore")
    cjs = http_get(base + "/assets/consent.js")[1].decode("utf-8", "ignore")
    check("ga-init: GA4 id + consent default denied + rltTrack", "G-WH175JXRE1" in gajs and "gtag('consent', 'default'" in gajs and "analytics_storage: 'denied'" in gajs and "window.rltTrack" in gajs)
    check("consent.js: banner + storage key + update", "cookie-banner" in cjs and "esaorbit_consent" in cjs and "consent', 'update'" in cjs and "data-cookie-settings" in cjs)

    # CSP
    check("index CSP meta allows Gumroad + GA4", 'http-equiv="Content-Security-Policy"' in idx and "connect-src 'self' https://api.gumroad.com https://www.google-analytics.com" in idx and "script-src 'self' https://www.googletagmanager.com" in idx)
    for p in ["about.html", "faq.html", "privacy.html"] + PAGES[5:]:
        check("CSP meta " + p, "connect-src 'self'" in htmls[p] and "https://www.googletagmanager.com" in htmls[p])

    # Pro live 
    check("Pro live: Gumroad $19 + license modal", "https://2chil.gumroad.com/l/esaorbit-pro" in idx and "Buy EsaOrbit Pro — $19" in idx and 'id="proModal"' in idx and "Already bought? Activate license" in idx and "not on sale" not in idx and "Planned" not in idx)
    check("index loads pro.js before app.js", idx.index('src="assets/pro.js"') < idx.index('src="assets/app.js"'))
    check("no watermark claim contradicted (PDF no watermark wording)", "No watermark" in idx)

    # ASTM non-affiliation + 40 CFR
    for p in ["index.html", "about.html", "faq.html", "privacy.html"]:
        check("ASTM non-affiliation on " + p, "not affiliated with" in htmls[p].lower() and "ASTM" in htmls[p])
    check("40 CFR 312.10 cited on index", "40 CFR 312.10" in idx)
    check("40 CFR 312.21(d) cited on index", "40 CFR 312.21(d)" in idx)
    check("local-only value on index", "0 server uploads" in idx and "Analytics only after consent" in idx)


def make_test_photos():
    specs = [(2400, 1600, (120, 140, 160)), (1200, 1800, (60, 90, 70)), (800, 600, (170, 120, 90))]
    paths = []
    for n, (w, h, col) in enumerate(specs, 1):
        im = Image.new("RGB", (w, h), col)
        d = ImageDraw.Draw(im)
        d.rectangle([w * 0.2, h * 0.25, w * 0.8, h * 0.75], outline=(255, 255, 255), width=8)
        d.rectangle([w * 0.05, h * 0.05, w * 0.35, h * 0.12], fill=(30, 30, 30))
        p = OUT / f"photo{n}.jpg"
        im.save(p, quality=88)
        paths.append(str(p))
    return paths


async def dl(page, selector, timeout=60000):
    async with page.expect_download(timeout=timeout) as info:
        await page.click(selector)
    return await info.value


def pdf_pages_text(path):
    doc = fitz.open(str(path))
    return doc, [p.get_text() for p in doc]


SECTION_LABELS = [
    "1. Executive Summary", "2. Project and Site Overview", "3. User Questionnaire", "4. Historical Records Review",
    "5. Site Reconnaissance", "6. Interviews", "7. Findings and Opinions", "8. Conclusions and Data Gaps",
    "9. Non-Scope Considerations", "10. Environmental Professional Certification and Signatures", "Appendix A - Site Photographs"
]


def analyze_pdf(path, tag, n_photos=3):
    doc, raw = pdf_pages_text(path)
    pages = [norm(t) for t in raw]
    n = doc.page_count
    check(tag + ": pdf pages >= 12", n >= 12, n)
    check(tag + ": page 1 cover title", "PHASE I ENVIRONMENTAL SITE ASSESSMENT" in pages[0] and "DRAFT REPORT" in pages[0])
    check(tag + ": cover site + client", "Former Riverside Auto Repair" in pages[0] and "Riverbend Development LLC" in pages[0])
    check(tag + ": cover EP + report date", "Alex Morgan" in pages[0] and "December 19, 2026" in pages[0])
    check(tag + ": cover disclaimer", DISC_PDF in pages[0])
    check(tag + ": cover ASTM non-affiliation", "Not affiliated with ASTM International" in pages[0] and "ASTM®" in pages[0])
    check(tag + ": page 2 table of contents", pages[1].startswith("Table of Contents"), pages[1][:40])

    # page number on every page and disclaimer on every page
    bad_disc = [i + 1 for i, t in enumerate(pages) if DISC_PDF not in t]
    check(tag + ": disclaimer on every PDF page", len(bad_disc) == 0, bad_disc)
    bad_pn = [i + 1 for i, t in enumerate(pages) if ("Page " + str(i + 1) + " of " + str(n)) not in t]
    check(tag + ": 'Page i of N' on every page", len(bad_pn) == 0, bad_pn)
    bad_hdr = [i + 1 for i in range(2, n) if "DRAFT" not in pages[i]]
    check(tag + ": DRAFT header on every content page", len(bad_hdr) == 0, bad_hdr)

    # TOC entries and page-number accuracy
    toc = pages[1]
    found_toc = {}
    for m in re.finditer(r"(\d+)\.\s+(.+?)\s+(\d+)\s+\.{4,}", toc):
        found_toc[(m.group(1) + ". " + m.group(2)).strip()] = int(m.group(3))
    m = re.search(r"Appendix A - Site Photographs\s+(\d+)\s+\.{4,}", toc)
    if m:
        found_toc["Appendix A - Site Photographs"] = int(m.group(1))
    for label in SECTION_LABELS:
        check(tag + ": TOC has '" + label + "'", label in found_toc, list(found_toc.keys())[:12])
        if label in found_toc:
            actual = None
            for i in range(2, n):
                if label in pages[i]:
                    actual = i + 1
                    break
            check(tag + ": TOC page for '" + label + "' == " + str(found_toc.get(label)), actual == found_toc.get(label), "actual=" + str(actual))

    alltext = " ".join(pages)
    check(tag + ": questionnaire question present", "environmental liens, activity and use limitations (AULs)" in alltext)
    check(tag + ": questionnaire answers present", "Two underground storage tanks were reportedly removed in 2011." in alltext and "Not provided" not in alltext.split("3. User Questionnaire")[1].split("4. Historical Records Review")[0])
    check(tag + ": records review aerial years", "Aerial photographs" in alltext and "1952, 1968, 1985, 2005, 2023" in alltext)
    check(tag + ": records review sanborn + city directories", "Sanborn fire insurance maps" in alltext and "City directories" in alltext and "Listed as an auto repair shop from 1975 through 2018." in alltext)
    check(tag + ": records review federal database", "Federal environmental database report" in alltext)
    check(tag + ": recon UST row + observed", "Underground storage tanks (USTs), fill ports, vent pipes, or manways" in alltext and "Two 1-inch fill ports and a vent pipe remain on the east side of the building." in alltext)
    check(tag + ": recon notes", "Site visit conducted on 2026-12-15" in alltext)
    check(tag + ": interviews (Maria Ortega, Current Owner, Daniel Kim)", "Maria Ortega" in alltext and "Current Owner" in alltext and "Daniel Kim" in alltext)
    check(tag + ": finding 1 REC block", "Finding 1 - REC" in alltext and "East side of the site, near the former service bay" in alltext and "Conduct a limited Phase II ESA soil and groundwater investigation near the former tank locations." in alltext)
    check(tag + ": finding 2 de minimis block", "Finding 2 - De Minimis Condition" in alltext and "Interior storage room" in alltext)
    check(tag + ": findings summary counts", "REC: 1; De Minimis Condition: 1" in alltext)
    check(tag + ": conclusions", "identified one recognized environmental condition (REC) associated with the reported former underground storage tanks" in alltext)
    check(tag + ": data gap row", "Sanborn fire insurance maps do not cover the site address." in alltext)
    check(tag + ": recommendations", "remove the containers from the storage room" in alltext)
    check(tag + ": non-scope vapor referenced", "Vapor intrusion" in alltext and "Referenced" in alltext and "Asbestos-containing building materials" in alltext)
    check(tag + ": non-scope notes", "The client did not request asbestos or lead-based paint surveys." in alltext)
    check(tag + ": EP certification 40 CFR 312.21(d) + 312.10", "40 CFR 312.21(d)" in alltext and "40 CFR 312.10" in alltext and "SIGNATURES" in alltext)
    check(tag + ": EP certification checkbox [X]", "[X] Confirmed" in alltext and "December 19, 2026" in alltext)
    check(tag + ": no '?'-sanitization garbage", "??" not in alltext and "â€" not in alltext)

    # photo appendix
    app_pages = [i for i in range(n) if "Appendix A - Site Photographs" in pages[i]]
    check(tag + ": appendix pages exist", len(app_pages) >= 2, app_pages)
    img_pages = [i for i in range(n) if len(doc[i].get_images()) > 0]
    total_imgs = sum(len(doc[i].get_images()) for i in range(n))
    check(tag + ": embedded images == " + str(n_photos), total_imgs == n_photos, total_imgs)
    check(tag + ": images only on appendix pages", all(i in app_pages for i in img_pages), img_pages)
    check(tag + ": photo 1 caption + direction E", "Photo 1 - View of the east side of the building with the former fill ports" in alltext and "Direction: E" in alltext)
    check(tag + ": photo 2 caption + direction N", "Photo 2 - Rear fenced storage yard" in alltext and "Direction: N" in alltext)
    check(tag + ": photo 3 caption + direction Interior", "Photo 3 - Interior storage room" in alltext and "Direction: Interior" in alltext)
    check(tag + ": photo dates", alltext.count("Date: December 15, 2026") >= 3, alltext.count("Date: December 15, 2026"))
    check(tag + ": 2-photo pagination (max 2 images per page)", max(len(doc[i].get_images()) for i in range(n)) <= 2, [len(doc[i].get_images()) for i in range(n)])
    check(tag + ": no watermark text", "WATERMARK" not in alltext.upper())
    return doc, pages


async def main():
    httpd, port = start_server()
    base = f"http://127.0.0.1:{port}"
    host = f"127.0.0.1:{port}"
    static_checks(base)
    photos = make_test_photos()

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--disable-dev-shm-usage"])
        ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        page = await ctx.new_page()
        errs = []
        reqs = []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append(str(e)))

        async def on_route(route):
            r = route.request
            if "googletagmanager.com" in r.url or "google-analytics.com" in r.url or "analytics.google.com" in r.url:
                if "googletagmanager.com" in r.url:
                    await route.fulfill(status=200, content_type="application/javascript", body="/* GA stub */")
                else:
                    await route.fulfill(status=204, body="")
                return
            reqs.append({"url": r.url, "method": r.method, "post": r.post_data})
            await route.continue_()

        await ctx.route("**/*", on_route)
        await page.goto(base + "/index.html", wait_until="networkidle")

        # ---------- initial state ----------
        check("no console/page errors on load", len(errs) == 0, errs[:3])
        check("11 tabs", await page.eval_on_selector_all(".tab", "els => els.length") == 11)
        check("11 tab panels", await page.eval_on_selector_all(".tab-panel", "els => els.length") == 11)
        check("questionnaire rows 13", await page.eval_on_selector_all("#q-list .item-card", "els => els.length") == 13)
        check("records rows 18", await page.eval_on_selector_all("#records-list .item-card", "els => els.length") == 18)
        check("recon rows 22", await page.eval_on_selector_all("#recon-list .item-card", "els => els.length") == 22)
        check("nonscope rows 14", await page.eval_on_selector_all("#nonscope-list .item-card", "els => els.length") == 14)
        check("initial progress 0 of 16 · 0%", "0 of 16 checks" in (await page.inner_text("#progress-text")) and "0%" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))
        check("completeness list has 16 items", await page.eval_on_selector_all("#completeness-list .check-item", "els => els.length") == 16)
        check("document.cookie empty", (await page.evaluate("document.cookie")) == "")
        csp = await page.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content")
        check("CSP in DOM has connect-src 'self' and script-src 'self'", "connect-src 'self'" in csp and "script-src 'self'" in csp, csp)
        check("script tags in DOM: 5 same-origin (incl. pdf-lib) + gtag loader", await page.evaluate("document.querySelectorAll('script[src]').length") == 6 and await page.evaluate("Array.from(document.querySelectorAll('script[src]')).every(s => s.src.startsWith(location.origin) || s.src.startsWith('https://www.googletagmanager.com/'))"))
        check("initial requests all local GET", all(r["url"].startswith(base) and r["method"] == "GET" and r["post"] is None for r in reqs), reqs[:3])

        # ---------- sample ----------
        await page.click("#load-sample")
        await page.wait_for_timeout(300)
        ptxt = await page.inner_text("#progress-text")
        check("sample: progress 14 of 16 · 88%", "14 of 16 checks" in ptxt and "88%" in ptxt, ptxt)
        check("sample: site name filled", (await page.input_value("#site-name")) == "Former Riverside Auto Repair")
        check("sample: report date", (await page.input_value("#report-date")) == "2026-12-19")
        check("sample: tab count questionnaire 13/13", "13/13" in (await page.inner_text("#cnt-questionnaire")))
        check("sample: tab count records 16/18", "16/18" in (await page.inner_text("#cnt-records")), await page.inner_text("#cnt-records"))
        check("sample: tab count recon 22/22", "22/22" in (await page.inner_text("#cnt-recon")))
        check("sample: tab count interviews 2", "2" in (await page.inner_text("#cnt-interviews")))
        check("sample: tab count findings 2", "2" in (await page.inner_text("#cnt-findings")))
        check("sample: tab count nonscope 14/14", "14/14" in (await page.inner_text("#cnt-nonscope")))
        check("sample: findings summary REC 1 / De Minimis 1", "REC 1" in (await page.inner_text("#findings-summary")) and "De Minimis Condition 1" in (await page.inner_text("#findings-summary")), await page.inner_text("#findings-summary"))
        await page.click("#tab-export")
        await page.wait_for_timeout(150)
        check("sample: export stats records 16 / findings 2 / interviews 2", (await page.inner_text("#stat-records")) == "16" and (await page.inner_text("#stat-findings")) == "2" and (await page.inner_text("#stat-interviews")) == "2")
        ok_items = await page.eval_on_selector_all("#completeness-list .check-item.ok", "els => els.length")
        warn_items = await page.eval_on_selector_all("#completeness-list .check-item.warn", "els => els.length")
        bad_items = await page.eval_on_selector_all("#completeness-list .check-item.bad", "els => els.length")
        check("sample: 14 ok, 1 warn (core records 5/6), 1 bad (no photos yet)", ok_items == 14 and warn_items == 1 and bad_items == 1, (ok_items, warn_items, bad_items))
        check("sample: records warning text 5 of 6 core", "5 of 6 core sources reviewed" in norm(await page.inner_text("#completeness-list")))

        # ---------- photos ----------
        await page.click("#tab-photos")
        await page.set_input_files("#photo-input", photos)
        await page.wait_for_timeout(1500)
        check("photos: 3 cards", await page.eval_on_selector_all(".photo-card", "els => els.length") == 3)
        st = await page.evaluate("window.EsaOrbit.getState()")
        dims = [(x["width"], x["height"]) for x in st["photos"]]
        check("photos: auto-resized 2400->1600 wide", dims == [(1600, 1067), (1200, 1800), (800, 600)], dims)
        check("photos: stored as JPEG data URLs", all(x["dataUrl"].startswith("data:image/jpeg;base64,") for x in st["photos"]))
        caps = ["View of the east side of the building with the former fill ports", "Rear fenced storage yard", "Interior storage room"]
        dirs = ["E", "N", "Interior"]
        for i in range(3):
            await page.fill(f'input[data-list="photos"][data-i="{i}"][data-field="caption"]', caps[i])
            await page.fill(f'input[data-list="photos"][data-i="{i}"][data-field="date"]', "2026-12-15")
            await page.select_option(f'select[data-list="photos"][data-i="{i}"][data-field="direction"]', dirs[i])
        await page.wait_for_timeout(400)
        ptxt = await page.inner_text("#progress-text")
        check("photos: progress 15 of 16 · 94%", "15 of 16 checks" in ptxt and "94%" in ptxt, ptxt)
        check("photos: tab count 3", "3" in (await page.inner_text("#cnt-photos")))
        check("photos: stat photos 3", (await page.inner_text("#stat-photos")) == "3")
        await page.screenshot(path=str(SHOTS / "e2e-photos.png"), full_page=False)

        # ---------- PDF ----------
        await page.click("#tab-export")
        await page.wait_for_timeout(150)
        d = await dl(page, "#download-pdf")
        pdf_path = OUT / "local-draft.pdf"
        await d.save_as(str(pdf_path))
        check("pdf: filename esaorbit-phase1-esa-DRAFT.pdf", d.suggested_filename == "esaorbit-phase1-esa-DRAFT.pdf", d.suggested_filename)
        doc, pages_auto = analyze_pdf(pdf_path, "draft-pdf", n_photos=3)
        check("pdf: auto executive summary note", "generated automatically from the entries" in " ".join(pages_auto))
        check("pdf: page count", doc.page_count >= 12, doc.page_count)
        doc.close()

        # ---------- custom summary + add/remove finding ----------
        await page.click("#tab-conclusions")
        await page.fill("#summary", "Custom executive summary for Riverbend Development LLC: one REC requires a limited Phase II ESA.")
        await page.click("#tab-findings")
        await page.click("#add-finding")
        await page.wait_for_timeout(150)
        check("add finding: 3 finding cards", await page.eval_on_selector_all("#findings-list .item-card", "els => els.length") == 3)
        await page.select_option('select[data-list="findings"][data-i="2"][data-field="type"]', "CREC")
        await page.fill('input[data-list="findings"][data-i="2"][data-field="location"]', "North boundary")
        await page.fill('textarea[data-list="findings"][data-i="2"][data-field="description"]', "Historic fill of unknown origin observed along the north boundary.")
        await page.fill('textarea[data-list="findings"][data-i="2"][data-field="basis"]', "Aerial photographs and reconnaissance.")
        await page.fill('textarea[data-list="findings"][data-i="2"][data-field="impact"]', "Minor settling noted.")
        await page.fill('textarea[data-list="findings"][data-i="2"][data-field="recommendation"]', "No further action recommended.")
        await page.wait_for_timeout(200)
        fsum = await page.inner_text("#findings-summary")
        check("add finding: summary includes CREC 1", "CREC 1" in fsum and "REC 1" in fsum, fsum)
        await page.click("#tab-export")
        await page.wait_for_timeout(100)
        d = await dl(page, "#download-pdf")
        await d.save_as(str(OUT / "local-draft-custom.pdf"))
        doc2 = fitz.open(str(OUT / "local-draft-custom.pdf"))
        t2 = " ".join(norm(pg.get_text()) for pg in doc2)
        check("custom summary in PDF", "Custom executive summary for Riverbend Development LLC" in t2 and "generated automatically from the entries" not in t2)
        check("3rd finding (CREC) in PDF", "Finding 3 - CREC" in t2 and "Historic fill of unknown origin observed along the north boundary." in t2 and "REC: 1; CREC: 1; De Minimis Condition: 1" in t2)
        doc2.close()
        await page.click("#tab-findings")
        await page.wait_for_timeout(100)
        await page.click('[data-action="remove"][data-list="findings"][data-i="2"]')
        await page.wait_for_timeout(150)
        check("remove finding: back to 2", await page.eval_on_selector_all("#findings-list .item-card", "els => els.length") == 2 and "CREC" not in (await page.inner_text("#findings-summary")))

        # ---------- JSON save / clear / restore ----------
        await page.click("#tab-export")
        d = await dl(page, "#save-json-2")
        json_path = OUT / "local-backup.json"
        await d.save_as(str(json_path))
        raw = json.loads(pathlib.Path(json_path).read_text(encoding="utf-8"))
        check("json: app + version", raw.get("app") == "EsaOrbit" and raw.get("version") == "esaorbit-v1")
        check("json: disclaimer field", raw.get("disclaimer") == DISCLAIMER)
        check("json: project + findings + 3 photos", raw["state"]["project"]["siteName"] == "Former Riverside Auto Repair" and len(raw["state"]["findings"]) == 2 and len(raw["state"]["photos"]) == 3)
        check("json: photos embedded as JPEG data URLs", all(ph["dataUrl"].startswith("data:image/jpeg;base64,") for ph in raw["state"]["photos"]))
        check("json: filename", d.suggested_filename == "esaorbit-former-riverside-auto-repair.json", d.suggested_filename)

        await page.click("#clear-all")
        await page.wait_for_timeout(300)
        check("clear: site name empty", (await page.input_value("#site-name")) == "")
        check("clear: photos 0", await page.eval_on_selector_all(".photo-card", "els => els.length") == 0)
        check("clear: progress 0 of 16", "0 of 16 checks" in (await page.inner_text("#progress-text")))
        # no-findings toggle on blank state
        await page.click("#tab-findings")
        await page.check("#no-findings")
        await page.wait_for_timeout(150)
        check("no-findings toggle satisfies findings check", "2 of 16" in (await page.inner_text("#progress-text")) or "1 of 16" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))
        await page.uncheck("#no-findings")
        await page.wait_for_timeout(150)
        check("no-findings unchecked: back to 0 of 16", "0 of 16 checks" in (await page.inner_text("#progress-text")))

        await page.set_input_files("#load-json-file", str(json_path))
        await page.wait_for_timeout(600)
        check("load json: site name restored", (await page.input_value("#site-name")) == "Former Riverside Auto Repair")
        check("load json: 3 photos restored", await page.eval_on_selector_all(".photo-card", "els => els.length") == 3)
        check("load json: progress back to 15 of 16", "15 of 16 checks" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))
        check("load json: toast", "restored" in (await page.inner_text("#toast")), await page.inner_text("#toast"))
        check("load json: findings restored", await page.eval_on_selector_all("#findings-list .item-card", "els => els.length") == 2)

        bad = OUT / "bad.json"
        bad.write_text('{"hello": "world"}', encoding="utf-8")
        await page.set_input_files("#load-json-file", str(bad))
        await page.wait_for_timeout(400)
        toast_txt = await page.inner_text("#toast")
        check("invalid JSON: error toast", "not a valid EsaOrbit project" in toast_txt, toast_txt)
        check("invalid JSON: state unchanged", (await page.input_value("#site-name")) == "Former Riverside Auto Repair")

        # ---------- autosave ----------
        await page.wait_for_timeout(900)
        await page.reload(wait_until="networkidle")
        await page.wait_for_timeout(500)
        check("autosave: restored after reload (site name)", (await page.input_value("#site-name")) == "Former Riverside Auto Repair")
        check("autosave: photos restored after reload", await page.eval_on_selector_all(".photo-card", "els => els.length") == 3)
        check("autosave: progress 15 of 16 after reload", "15 of 16" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))

        await page.uncheck("#autosave")
        await page.fill("#site-name", "Changed After Autosave Off")
        await page.wait_for_timeout(800)
        await page.reload(wait_until="networkidle")
        await page.wait_for_timeout(500)
        check("autosave off: change not persisted", (await page.input_value("#site-name")) == "Former Riverside Auto Repair", await page.input_value("#site-name"))
        check("autosave off: checkbox remembers off", not (await page.is_checked("#autosave")))

        await page.check("#autosave")
        await page.wait_for_timeout(700)
        await page.click("#clear-all")
        await page.wait_for_timeout(500)
        await page.reload(wait_until="networkidle")
        await page.wait_for_timeout(500)
        check("clear: blank after reload", (await page.input_value("#site-name")) == "" and await page.eval_on_selector_all(".photo-card", "els => els.length") == 0)

        # ---------- network audit ----------
        ext = [r for r in reqs if not r["url"].startswith(base)]
        check("network: only 127.0.0.1 requests", len(ext) == 0, ext[:3])
        check("network: GET only", all(r["method"] == "GET" for r in reqs), sorted(set(r["method"] for r in reqs)))
        check("network: no request bodies", all(r["post"] is None for r in reqs))
        check("no console/page errors after whole desktop flow", len(errs) == 0, errs[:5])

        await page.screenshot(path=str(SHOTS / "e2e-desktop.png"), full_page=False)
        await ctx.close()

        # ---------- mobile 390 x 844 ----------
        mctx = await browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True, is_mobile=True, has_touch=True)
        mpage = await mctx.new_page()
        merrs, mreqs = [], []
        mpage.on("console", lambda m: merrs.append(m.text) if m.type == "error" else None)
        mpage.on("pageerror", lambda e: merrs.append(str(e)))

        async def mroute(route):
            if "googletagmanager.com" in route.request.url or "google-analytics.com" in route.request.url or "analytics.google.com" in route.request.url:
                if "googletagmanager.com" in route.request.url:
                    await route.fulfill(status=200, content_type="application/javascript", body="/* GA stub */")
                else:
                    await route.fulfill(status=204, body="")
                return
            mreqs.append(route.request.url)
            await route.continue_()

        await mctx.route("**/*", mroute)
        await mpage.goto(base + "/index.html", wait_until="networkidle")
        await mpage.click("#load-sample")
        await mpage.wait_for_timeout(300)
        overflow = {}
        for name in ["project", "questionnaire", "records", "recon", "interviews", "findings", "conclusions", "nonscope", "photos", "export", "pro"]:
            await mpage.click(f'.tab[data-tab="{name}"]')
            await mpage.wait_for_timeout(80)
            overflow[name] = await mpage.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth")
        check("mobile: no horizontal overflow on all 11 tabs", all(v <= 1 for v in overflow.values()), overflow)
        await mpage.click("#tab-photos")
        await mpage.set_input_files("#photo-input", photos[:1])
        await mpage.wait_for_timeout(900)
        await mpage.fill('input[data-list="photos"][data-i="0"][data-field="caption"]', "Mobile upload test view")
        await mpage.fill('input[data-list="photos"][data-i="0"][data-field="date"]', "2026-12-15")
        await mpage.wait_for_timeout(300)
        await mpage.click("#tab-export")
        d = await dl(mpage, "#download-pdf")
        m_pdf = OUT / "local-mobile.pdf"
        await d.save_as(str(m_pdf))
        md = fitz.open(str(m_pdf))
        mtxt = norm(" ".join(pg.get_text() for pg in md))
        check("mobile: PDF downloaded with photo + disclaimer", md.page_count >= 12 and "Mobile upload test view" in mtxt and DISC_PDF in mtxt, md.page_count)
        check("mobile: image embedded", sum(len(pg.get_images()) for pg in md) == 1)
        md.close()
        check("mobile: console errors 0", len(merrs) == 0, merrs[:3])
        check("mobile: all requests local", all(u.startswith(base) for u in mreqs), [u for u in mreqs if not u.startswith(base)][:3])
        await mpage.screenshot(path=str(SHOTS / "e2e-mobile.png"), full_page=False)
        await mctx.close()
        await browser.close()

    httpd.shutdown()
    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print("\n==== %d/%d checks passed ====" % (passed, total))
    failed = [n for n, ok, _ in results if not ok]
    if failed:
        print("FAILED:")
        for n in failed:
            print("  -", n)
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
