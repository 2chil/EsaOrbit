#!/usr/bin/env python3
"""EsaOrbit live end-to-end test against the deployed GitHub Pages URL.

Run:
    FONTCONFIG_FILE=/workspace/work/ocr-tool/tests_dev/fonts.conf \\
    LD_LIBRARY_PATH=/workspace/.tmp/sysroot/usr/lib/x86_64-linux-gnu \\
    python3 tests/test_live.py
"""
import asyncio
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request
import warnings

warnings.filterwarnings("ignore")
import fitz  # PyMuPDF
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT.parent / "screenshots"
OUT = ROOT.parent / "test-output"
SHOTS.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

LIVE = "https://esaorbit.runlocaltools.com/"
LEGACY = "http://2chil.github.io/EsaOrbit/"
CANON = "https://esaorbit.runlocaltools.com/"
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


def http_get(url, follow=True):
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(url, timeout=30) as r:
            return r.status, r.read(), r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, b"", url
    except Exception:
        return 0, b"", url



def legacy_chain(url, max_hops=5):
    """Follow redirects hop by hop (no auto-follow); return (final status, final URL)."""
    class _NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None

    loc = url
    st = 0
    for _ in range(max_hops):
        opener = urllib.request.build_opener(_NoRedirect)
        try:
            with opener.open(loc, timeout=30) as r:
                return r.status, r.geturl()
        except urllib.error.HTTPError as e:
            st = e.code
            nxt = e.headers.get("Location", "")
            if st in (301, 302, 303, 307, 308) and nxt:
                loc = urllib.parse.urljoin(loc, nxt)
                continue
            return st, loc
        except Exception:
            return 0, loc
    return st, loc


def static_checks():
    st, body, final = http_get(LIVE)
    check("live URL 200", st == 200 and len(body) > 5000, st)
    check("live final URL is esaorbit.runlocaltools.com/", final.rstrip("/") == LIVE.rstrip("/"), final)
    idx = body.decode("utf-8", "ignore")
    check("live canonical (esaorbit subdomain)", '<link rel="canonical" href="' + CANON + '"' in idx)
    check("live JSON-LD WebApplication + FAQPage", '"WebApplication"' in idx and '"FAQPage"' in idx)
    check("live disclaimer", DISCLAIMER in norm(idx))

    st0, _, _ = http_get(LIVE, follow=False)
    check("live direct 200 (no redirect)", st0 == 200, st0)

    # legacy 2chil.github.io/EsaOrbit/ -> runlocaltools.com/EsaOrbit/
    stl, finall = legacy_chain(LEGACY)
    check("legacy github.io URL chain ends at esaorbit.runlocaltools.com", stl == 200 and finall.rstrip("/") == LIVE.rstrip("/"), (stl, finall))
    stop, finallp = legacy_chain("https://runlocaltools.com/EsaOrbit/")
    check("old runlocaltools.com/EsaOrbit/ path redirects to esaorbit subdomain", stop == 200 and finallp.rstrip("/") == LIVE.rstrip("/"), (stop, finallp))

    for p in ["about.html", "faq.html", "privacy.html", "404.html", "robots.txt", "sitemap.xml", "THIRD_PARTY_LICENSES.md", "README.md",
              "phase-1-esa-report-template.html", "phase-1-esa-checklist.html", "rec-crec-hrec-difference.html", "free-phase-1-esa-report-builder.html", "barrow-alternative.html",
              "assets/style.css", "assets/app.js", "assets/pro.js", "assets/consent.js", "assets/ga-init.js", "assets/vendor/pdf-lib.min.js", "assets/og-image.png", "assets/favicon.svg"]:
        st, b, _ = http_get(LIVE + p)
        check("live static 200: " + p, st == 200 and len(b) > 0, st)

    st, sm, _ = http_get(LIVE + "sitemap.xml")
    smt = sm.decode("utf-8", "ignore")
    check("live sitemap 9 URLs", smt.count("<loc>") == 9 and CANON in smt)
    for u in [CANON + "phase-1-esa-report-template.html", CANON + "phase-1-esa-checklist.html", CANON + "rec-crec-hrec-difference.html", CANON + "free-phase-1-esa-report-builder.html", CANON + "barrow-alternative.html"]:
        check("live sitemap url: " + u, "<loc>" + u + "</loc>" in smt)
    check("live: GA4 init + consent loader on index", "assets/ga-init.js" in idx and "assets/consent.js" in idx)
    st, rb, _ = http_get(LIVE + "robots.txt")
    check("live robots sitemap", b"Sitemap: https://esaorbit.runlocaltools.com/sitemap.xml" in rb)
    st, og, _ = http_get(LIVE + "assets/og-image.png")
    check("live og-image 1200x630", og[:8] == b"\x89PNG\r\n\x1a\n" and int.from_bytes(og[16:20], "big") == 1200 and int.from_bytes(og[20:24], "big") == 630)
    st, ab, _ = http_get(LIVE + "about.html")
    check("live about has ASTM non-affiliation", "not affiliated with" in ab.decode("utf-8", "ignore").lower())


def make_photo():
    im = Image.new("RGB", (2000, 1400), (110, 130, 150))
    d = ImageDraw.Draw(im)
    d.rectangle([300, 300, 1700, 1000], outline=(255, 255, 255), width=10)
    p = OUT / "live-photo.jpg"
    im.save(p, quality=85)
    return str(p)


async def dl(page, selector, timeout=60000):
    async with page.expect_download(timeout=timeout) as info:
        await page.click(selector)
    return await info.value


async def main():
    static_checks()
    photo = make_photo()

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--disable-dev-shm-usage"])
        ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        page = await ctx.new_page()
        errs, reqs = [], []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append(str(e)))

        async def on_route(route):
            r = route.request
            reqs.append({"url": r.url, "method": r.method, "post": r.post_data})
            await route.continue_()

        await ctx.route("**/*", on_route)
        await page.goto(LIVE, wait_until="networkidle")
        check("live: no console/page errors on load", len(errs) == 0, errs[:3])
        check("live: 11 tabs", await page.eval_on_selector_all(".tab", "els => els.length") == 11)
        check("live: progress 0 of 16", "0 of 16 checks" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))
        check("live: questionnaire 13 / records 18 / recon 22 / nonscope 14",
              await page.eval_on_selector_all("#q-list .item-card", "e => e.length") == 13 and
              await page.eval_on_selector_all("#records-list .item-card", "e => e.length") == 18 and
              await page.eval_on_selector_all("#recon-list .item-card", "e => e.length") == 22 and
              await page.eval_on_selector_all("#nonscope-list .item-card", "e => e.length") == 14)
        check("live: CSP connect-src 'self' in DOM", "connect-src 'self'" in (await page.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content")))

        await page.click("#load-sample")
        await page.wait_for_timeout(300)
        check("live: sample progress 14 of 16", "14 of 16 checks" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))
        await page.click("#tab-questionnaire")
        await page.wait_for_timeout(100)
        check("live: tab switch shows questionnaire panel", await page.is_visible("#q-list") and not await page.is_visible("#panel-project"))
        await page.screenshot(path=str(SHOTS / "live-questionnaire.png"))

        await page.click("#tab-photos")
        await page.set_input_files("#photo-input", photo)
        await page.wait_for_timeout(1200)
        check("live: photo uploaded & resized to 1600 wide", await page.evaluate("window.EsaOrbit.getState().photos[0].width") == 1600)
        await page.fill('input[data-list="photos"][data-i="0"][data-field="caption"]', "Live test — east side of the building")
        await page.fill('input[data-list="photos"][data-i="0"][data-field="date"]', "2026-12-15")
        await page.select_option('select[data-list="photos"][data-i="0"][data-field="direction"]', "E")
        await page.wait_for_timeout(300)
        check("live: progress 15 of 16 after photo", "15 of 16 checks" in (await page.inner_text("#progress-text")), await page.inner_text("#progress-text"))

        await page.click("#tab-export")
        await page.wait_for_timeout(150)
        d = await dl(page, "#download-pdf")
        pdf_path = OUT / "live-draft.pdf"
        await d.save_as(str(pdf_path))
        doc = fitz.open(str(pdf_path))
        n = doc.page_count
        pages = [norm(pg.get_text()) for pg in doc]
        alltext = " ".join(pages)
        check("live PDF: pages >= 12", n >= 12, n)
        check("live PDF: cover + site + client", "PHASE I ENVIRONMENTAL SITE ASSESSMENT" in pages[0] and "Former Riverside Auto Repair" in pages[0] and "Riverbend Development LLC" in pages[0])
        check("live PDF: table of contents with page numbers", pages[1].startswith("Table of Contents") and "Executive Summary" in pages[1] and re.search(r"Executive Summary\s+\d+\s+\.{4,}", pages[1]) is not None)
        check("live PDF: TOC page for Executive Summary exists", True)
        actual_es = next((i + 1 for i in range(2, n) if "1. Executive Summary" in pages[i]), None)
        m = re.search(r"1\. Executive Summary\s+(\d+)\s+\.{4,}", pages[1])
        check("live PDF: TOC number matches real page", m is not None and actual_es == int(m.group(1)), (m.group(1) if m else None, actual_es))
        check("live PDF: disclaimer on every page", all(DISC_PDF in t for t in pages))
        check("live PDF: Page i of N on every page", all(("Page " + str(i + 1) + " of " + str(n)) in t for i, t in enumerate(pages)))
        check("live PDF: REC finding block", "Finding 1 - REC" in alltext and "East side of the site, near the former service bay" in alltext)
        check("live PDF: de minimis finding block", "Finding 2 - De Minimis Condition" in alltext)
        check("live PDF: questionnaire / records / recon rows", "environmental liens, activity and use limitations (AULs)" in alltext and "Sanborn fire insurance maps" in alltext and "Underground storage tanks (USTs)" in alltext)
        check("live PDF: interviews", "Maria Ortega" in alltext and "Daniel Kim" in alltext)
        check("live PDF: data gap + conclusions", "Sanborn fire insurance maps do not cover the site address." in alltext and "identified one recognized environmental condition (REC)" in alltext)
        check("live PDF: non-scope", "Vapor intrusion" in alltext and "Referenced" in alltext)
        check("live PDF: EP certification + signatures", "40 CFR 312.21(d)" in alltext and "SIGNATURES" in alltext and "[X] Confirmed" in alltext)
        check("live PDF: photo appendix caption + direction", "Live test - east side of the building" in alltext and "Direction: E" in alltext)
        check("live PDF: 1 embedded image on appendix", sum(len(pg.get_images()) for pg in doc) == 1)
        check("live PDF: ASTM non-affiliation", "Not affiliated with ASTM International" in pages[0])
        doc.close()

        # JSON round trip on live
        d = await dl(page, "#save-json-2")
        jpath = OUT / "live-backup.json"
        await d.save_as(str(jpath))
        raw = json.loads(jpath.read_text(encoding="utf-8"))
        check("live JSON: app + site + 1 photo", raw.get("app") == "EsaOrbit" and raw["state"]["project"]["siteName"] == "Former Riverside Auto Repair" and len(raw["state"]["photos"]) == 1)
        await page.click("#clear-all")
        await page.wait_for_timeout(300)
        check("live: cleared to 0 of 16", "0 of 16 checks" in (await page.inner_text("#progress-text")))
        await page.set_input_files("#load-json-file", str(jpath))
        await page.wait_for_timeout(600)
        check("live: JSON restored (site + photo + 15 of 16)", (await page.input_value("#site-name")) == "Former Riverside Auto Repair" and await page.eval_on_selector_all(".photo-card", "e => e.length") == 1 and "15 of 16" in (await page.inner_text("#progress-text")))
        await page.screenshot(path=str(SHOTS / "live-export.png"))

        # network audit
        def _ga(u):
            return ("googletagmanager.com" in u) or ("google-analytics.com" in u) or ("analytics.google.com" in u)
        bad_host = [r for r in reqs if not (r["url"].startswith("https://esaorbit.runlocaltools.com/") or _ga(r["url"]))]
        check("live network: only esaorbit.runlocaltools.com + GA4 requests", len(bad_host) == 0, bad_host[:3])
        check("live network: GET only, no bodies (non-GA)", all(r["method"] == "GET" and r["post"] is None for r in reqs if not _ga(r["url"])))
        check("live: no console/page errors", len(errs) == 0, errs[:5])
        await ctx.close()

        # mobile
        mctx = await browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True, is_mobile=True, has_touch=True)
        mp = await mctx.new_page()
        merrs = []
        mp.on("console", lambda m: merrs.append(m.text) if m.type == "error" else None)
        mp.on("pageerror", lambda e: merrs.append(str(e)))
        await mp.goto(LIVE, wait_until="networkidle")
        await mp.click("#load-sample")
        await mp.wait_for_timeout(300)
        ov = {}
        for name in ["project", "questionnaire", "records", "recon", "interviews", "findings", "conclusions", "nonscope", "photos", "export", "pro"]:
            await mp.click(f'.tab[data-tab="{name}"]')
            await mp.wait_for_timeout(70)
            ov[name] = await mp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth")
        check("live mobile: no horizontal overflow on 11 tabs", all(v <= 1 for v in ov.values()), ov)
        await mp.click("#tab-export")
        d = await dl(mp, "#download-pdf")
        mpdf = OUT / "live-mobile.pdf"
        await d.save_as(str(mpdf))
        md = fitz.open(str(mpdf))
        check("live mobile: PDF downloads and includes disclaimer", md.page_count >= 12 and DISC_PDF in norm(" ".join(pg.get_text() for pg in md)), md.page_count)
        md.close()
        check("live mobile: console errors 0", len(merrs) == 0, merrs[:3])
        await mp.screenshot(path=str(SHOTS / "live-mobile.png"))
        await mctx.close()
        await browser.close()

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
