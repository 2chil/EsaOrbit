#!/usr/bin/env python3
"""EsaOrbit Pro E2E test (local static server + headless Chromium).

Covers the Gumroad Pro $19 integration:
  * static: Gumroad URL / PRODUCT_ID constants, Pro section, license modal, pro.js before app.js
  * free state: 1 saved project slot, logo + DOCX + batch ZIP gated (license modal opens)
  * license modal: empty / short / invalid key errors, valid key (stubbed Gumroad verify) activates Pro,
    localStorage saved, masked key shown, Pro tab state
  * Pro: unlimited saved projects (save 2, load, delete); company logo embedded on the report cover
    page; DOCX export (real OOXML zip with word/document.xml); batch ZIP (PDF + DOCX per project)
  * deactivate: Pro off, logo no longer drawn, library limit returns
  * zero page errors / console errors
"""
import asyncio
import functools
import http.server
import io
import json
import pathlib
import re
import sys
import threading
import warnings
import zipfile
from urllib.parse import parse_qs, unquote

warnings.filterwarnings("ignore")
import fitz
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent   # site/
OUT = ROOT.parent / "test-output"
OUT.mkdir(parents=True, exist_ok=True)

PRODUCT_URL = "https://2chil.gumroad.com/l/esaorbit-pro"
PRODUCT_ID = "4rfsBhbIeseK1vAblgEg4A=="

results = []
BUCKET = {"page_errors": [], "console_errors": [], "verify_requests": []}


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def attach(page):
    page.on("pageerror", lambda e: BUCKET["page_errors"].append(str(e)))
    page.on("console", lambda m: BUCKET["console_errors"].append(m.text) if m.type == "error" else None)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def make_logo(path):
    img = Image.new("RGB", (240, 80), (16, 60, 48))
    d = ImageDraw.Draw(img)
    d.rectangle((8, 8, 231, 71), outline=(245, 200, 80), width=4)
    d.text((24, 30), "NORTHLINE ENV", fill=(255, 255, 255))
    img.save(path)
    return path


async def make_verify_response(route, request, valid_key):
    body = request.post_data or ""
    BUCKET["verify_requests"].append(body)
    q = parse_qs(body)
    key = (q.get("license_key") or [""])[0]
    pid = (q.get("product_id") or [""])[0]
    if key == valid_key and pid == PRODUCT_ID:
        await route.fulfill(status=200, content_type="application/json", body=json.dumps({
            "success": True,
            "purchase": {"email": "buyer@example.com", "product_id": PRODUCT_ID, "refunded": False,
                         "chargebacked": False, "disputed": False, "license_key": key}
        }))
    else:
        await route.fulfill(status=404, content_type="application/json", body=json.dumps({
            "success": False, "message": "That license does not exist for the provided product."
        }))


async def download_via(page, selector, dest_name):
    async with page.expect_download(timeout=60000) as dl:
        await page.click(selector)
    d = await dl.value
    path = OUT / dest_name
    await d.save_as(str(path))
    return d.suggested_filename, path


async def text(page, sel):
    return (await page.text_content(sel)) or ""


async def main():
    srv, port = start_server()
    base = f"http://127.0.0.1:{port}/"
    valid_key = "VALID-KEY-1234-ABCD"
    logo_path = make_logo(OUT / "esa-pro-logo-test.png")

    # ---------- static ----------
    idx = (ROOT / "index.html").read_text(encoding="utf-8")
    projs = (ROOT / "assets/pro.js").read_text(encoding="utf-8")
    check("static: index Pro section Gumroad URL", PRODUCT_URL in idx and "Buy EsaOrbit Pro — $19" in idx)
    check("static: Activate license button + modal", 'id="proActivateBtn"' in idx and 'id="proModal"' in idx and "Already bought? Activate license" in idx and "Activate license</button>" in idx)
    check("static: pro.js PRODUCT_ID matches Gumroad", f"'{PRODUCT_ID}'" in projs)
    check("static: pro.js PRODUCT_URL matches", f"'{PRODUCT_URL}'" in projs)
    check("static: Gumroad verify endpoint", "https://api.gumroad.com/v2/licenses/verify" in projs)
    check("static: JSON-LD paid offer $19", '"price": "19"' in idx and PRODUCT_URL in idx)
    check("static: no 'not on sale' / 'Planned' left in index", "not on sale" not in idx and "Planned" not in idx)
    check("static: index loads pro.js before app.js", idx.index('src="assets/pro.js"') < idx.index('src="assets/app.js"'))
    csp = re.search(r'Content-Security-Policy" content="([^"]+)"', idx).group(1)
    check("static: CSP allows Gumroad API only", "connect-src 'self' https://api.gumroad.com" in csp and "script-src 'self'" in csp, csp)
    check("static: Pro tools present in panel", all(x in idx for x in ['id="proSaveProjectBtn"', 'id="proLogoBtn"', 'id="proDocxBtn"', 'id="proBatchZipBtn"']))
    check("static: free core unchanged (PDF button)", 'id="download-pdf"' in idx and 'id="load-sample"' in idx)

    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        page = await ctx.new_page()
        attach(page)
        await ctx.route("https://api.gumroad.com/v2/licenses/verify", lambda route, request: make_verify_response(route, request, valid_key))
        await page.goto(base + "index.html", wait_until="load")
        await page.wait_for_selector("#proStateText")

        # ---------- free state ----------
        check("free: Pro inactive", "not active" in (await text(page, "#proStateText")))
        check("free: no body pro-active class", await page.evaluate("document.body.classList.contains('pro-active')") is False)
        await page.click('.tab[data-tab="pro"]')
        await page.wait_for_selector("#panel-pro:not([hidden])")
        hint = await text(page, "#proLibraryHint")
        check("free: library hint mentions 1 slot", "1 project slot" in hint, hint)
        await page.click("#load-sample")
        await page.wait_for_timeout(300)
        await page.fill("#proProjectName", "First Free Project")
        await page.click("#proSaveProjectBtn")
        await page.wait_for_selector("#proProjectList .pro-item")
        check("free: 1 saved project allowed", await page.locator("#proProjectList .pro-item").count() == 1)
        # second save gated
        await page.fill("#proProjectName", "Second Project Should Gate")
        await page.click("#proSaveProjectBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        check("free: second project opens license modal", await page.is_visible("#proModal") and "Pro" in (await text(page, "#proModalTitle")))
        check("free: second project not saved", await page.locator("#proProjectList .pro-item").count() == 1 and ("VALID" not in await page.evaluate("JSON.stringify(Object.keys(localStorage))")))
        # free logo gate
        await page.click("#btnProClose")
        await page.wait_for_selector("#proModal", state="hidden")
        await page.click("#proLogoBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        check("free: logo button gated", await page.is_visible("#proModal"))
        # free DOCX gate
        await page.click("#btnProClose")
        await page.wait_for_selector("#proModal", state="hidden")
        await page.click("#proDocxBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        check("free: DOCX gated", await page.is_visible("#proModal"))
        await page.click("#btnProClose")
        await page.wait_for_selector("#proModal", state="hidden")
        check("free: no license stored yet", await page.evaluate("localStorage.getItem('esaorbit_pro_license')") is None)

        # ---------- license modal errors ----------
        await page.click("#proActivateBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        await page.click("#btnActivate")
        await page.wait_for_timeout(150)
        check("modal: empty key error", "Paste your Gumroad license key" in (await text(page, "#licenseStatus")))
        await page.fill("#licenseKeyInput", "abc")
        await page.click("#btnActivate")
        await page.wait_for_timeout(150)
        check("modal: short key error", "doesn" in (await text(page, "#licenseStatus")).lower() or "look like" in (await text(page, "#licenseStatus")))
        await page.fill("#licenseKeyInput", "INVALID-KEY-0000-0000")
        await page.click("#btnActivate")
        await page.wait_for_timeout(600)
        st = await text(page, "#licenseStatus")
        check("modal: invalid key error shown", "wasn’t recognized" in st or "wasn't recognized" in st, st)
        check("modal: invalid key called verify with product_id", any(PRODUCT_ID in unquote(r) for r in BUCKET["verify_requests"]))
        check("modal: still inactive after invalid key", await page.evaluate("localStorage.getItem('esaorbit_pro_license')") is None)

        # ---------- valid key activation ----------
        await page.fill("#licenseKeyInput", valid_key)
        await page.click("#btnActivate")
        await page.wait_for_timeout(700)
        check("modal: valid key unlocks Pro", "Pro unlocked" in (await text(page, "#licenseStatus")))
        stored = await page.evaluate("localStorage.getItem('esaorbit_pro_license')")
        check("modal: license stored in localStorage", stored is not None and valid_key in stored and PRODUCT_ID in stored)
        check("modal: masked key shown (not full)", await page.locator("#modalActive").is_visible() and valid_key not in (await text(page, "#modalActiveKey")) and "…" in (await text(page, "#modalActiveKey")))
        check("modal: body pro-active class set", await page.evaluate("document.body.classList.contains('pro-active')"))
        await page.click("#btnProClose")
        await page.wait_for_selector("#proModal", state="hidden")
        check("pro: section state text updated", "active" in (await text(page, "#proStateText")).lower() and (await text(page, "#proActivateBtn")) == "Manage license")
        hint = await text(page, "#proLibraryHint")
        check("pro: library hint shows unlimited", "unlimited" in hint.lower(), hint)

        # ---------- unlimited projects ----------
        await page.fill("#proProjectName", "Second Pro Project")
        await page.click("#proSaveProjectBtn")
        await page.wait_for_timeout(500)
        check("pro: second saved project added", await page.locator("#proProjectList .pro-item").count() == 2, str(await page.locator("#proProjectList .pro-item").count()))
        await page.fill("#proProjectName", "Third Pro Project")
        await page.click("#proSaveProjectBtn")
        await page.wait_for_timeout(500)
        check("pro: third saved project added", await page.locator("#proProjectList .pro-item").count() == 3)

        # load the first project after changing state
        await page.click('.tab[data-tab="project"]')
        await page.fill("#site-name", "CHANGED SITE NAME")
        await page.click('.tab[data-tab="pro"]')
        first_load = page.locator("#proProjectList .pro-item", has_text="First Free Project").locator("[data-pro-load]")
        await first_load.click()
        await page.wait_for_timeout(500)
        await page.click('.tab[data-tab="project"]')
        check("pro: load project restores site name", (await page.input_value("#site-name")) == "Former Riverside Auto Repair", await page.input_value("#site-name"))
        check("pro: load project restores findings (2)", await page.locator("#findings-list .item-card").count() == 2)

        # delete third project
        await page.click('.tab[data-tab="pro"]')
        third_del = page.locator("#proProjectList .pro-item", has_text="Third Pro Project").locator("[data-pro-del]")
        await third_del.click()
        await page.wait_for_timeout(400)
        check("pro: delete removes project", await page.locator("#proProjectList .pro-item").count() == 2)

        # ---------- logo + PDF ----------
        await page.set_input_files("#proLogoInput", str(logo_path))
        await page.wait_for_function("document.getElementById('proLogoPreview') && !document.getElementById('proLogoPreview').hidden")
        check("pro: logo preview visible", await page.locator("#proLogoPreview").is_visible())
        brand = await page.evaluate("localStorage.getItem('esaorbit_brand_v1')")
        check("pro: logo stored in localStorage", brand is not None and "data:image/png" in brand)
        await page.click('.tab[data-tab="export"]')
        fname, pdf_path = await download_via(page, "#download-pdf", "esa-pro-report-with-logo.pdf")
        doc = fitz.open(str(pdf_path))
        imgs = doc.get_page_images(0)
        p1 = doc[0].get_text("text")
        doc.close()
        check("pro: PDF download filename", fname.endswith(".pdf"), fname)
        check("pro: logo image embedded on cover page", len(imgs) >= 1, str(len(imgs)))
        p1n = " ".join(p1.split())
        check("pro: cover text intact", "PHASE I ENVIRONMENTAL SITE ASSESSMENT" in p1n and "Former Riverside Auto Repair" in p1n)

        # ---------- DOCX ----------
        await page.click('.tab[data-tab="pro"]')
        fname, docx_path = await download_via(page, "#proDocxBtn", "esa-pro-report.docx")
        check("pro: DOCX filename", fname.endswith(".docx"), fname)
        z = zipfile.ZipFile(str(docx_path))
        names = z.namelist()
        check("pro: DOCX is OOXML zip", "[Content_Types].xml" in names and "_rels/.rels" in names and "word/document.xml" in names, str(names))
        xml = z.read("word/document.xml").decode("utf-8")
        check("pro: DOCX content (title, site, finding)", "PHASE I ENVIRONMENTAL SITE ASSESSMENT" in xml and "Former Riverside Auto Repair" in xml and "REC" in xml and "Two underground storage tanks" in xml)
        check("pro: DOCX zip integrity", z.testzip() is None)
        z.close()

        # ---------- batch ZIP ----------
        fname, zip_path = await download_via(page, "#proBatchZipBtn", "esa-pro-reports.zip")
        check("pro: batch ZIP filename", fname == "esaorbit-reports.zip", fname)
        zz = zipfile.ZipFile(str(zip_path))
        znames = zz.namelist()
        check("pro: batch ZIP has 2 projects x (PDF+DOCX)", len([n for n in znames if n.endswith(".pdf")]) == 2 and len([n for n in znames if n.endswith(".docx")]) == 2, str(znames))
        check("pro: batch ZIP integrity", zz.testzip() is None)
        pdf_entry = [n for n in znames if n.endswith(".pdf")][0]
        docx_entry = [n for n in znames if n.endswith(".docx")][0]
        bdoc = fitz.open(stream=zz.read(pdf_entry), filetype="pdf")
        btxt = bdoc[0].get_text("text")
        bdoc.close()
        btxtn = " ".join(btxt.split())
        check("pro: batch PDF parses (cover + site)", "PHASE I ENVIRONMENTAL SITE ASSESSMENT" in btxtn and "Former Riverside Auto Repair" in btxtn)
        bx = zipfile.ZipFile(io.BytesIO(zz.read(docx_entry)))
        check("pro: batch DOCX parses", "word/document.xml" in bx.namelist() and "Former Riverside Auto Repair" in bx.read("word/document.xml").decode("utf-8"))
        bx.close()
        zz.close()

        # ---------- deactivate ----------
        await page.click("#proActivateBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        await page.click("#btnDeactivate")
        await page.wait_for_timeout(200)
        check("deactivate: license removed", await page.evaluate("localStorage.getItem('esaorbit_pro_license')") is None)
        check("deactivate: inactive state text", "not active" in (await text(page, "#proStateText")))
        await page.click("#btnProClose")
        await page.wait_for_selector("#proModal", state="hidden")
        hint = await text(page, "#proLibraryHint")
        check("deactivate: library hint back to 1 slot", "1 project slot" in hint, hint)
        # logo no longer drawn once deactivated
        await page.click('.tab[data-tab="export"]')
        _, pdf2 = await download_via(page, "#download-pdf", "esa-pro-report-nologo.pdf")
        d2 = fitz.open(str(pdf2))
        imgs2 = d2.get_page_images(0)
        d2.close()
        check("deactivate: logo not drawn on cover", len(imgs2) == 0, str(len(imgs2)))
        # gated again after deactivate (2 saved exist already -> save blocked)
        await page.click('.tab[data-tab="pro"]')
        await page.click("#proDocxBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        check("deactivate: DOCX gated again", await page.is_visible("#proModal"))
        await page.click("#btnProClose")

        # reload: license persists when active (activate again, reload)
        await page.click("#proActivateBtn")
        await page.wait_for_selector("#proModal:not([hidden])")
        await page.fill("#licenseKeyInput", valid_key)
        await page.click("#btnActivate")
        await page.wait_for_timeout(600)
        await page.reload(wait_until="load")
        await page.wait_for_selector("#proStateText")
        check("reload: Pro stays active from localStorage", "active" in (await text(page, "#proStateText")).lower())
        check("reload: projects still listed", await page.locator("#proProjectList .pro-item").count() == 2)

        # ---------- free core regression ----------
        await page.click('.tab[data-tab="export"]')
        await page.click("#load-sample")
        await page.wait_for_timeout(300)
        _, pdf3 = await download_via(page, "#download-pdf", "esa-pro-free-regression.pdf")
        d3 = fitz.open(str(pdf3))
        check("regression: sample PDF pages >= 3 and has REC table", d3.page_count >= 3 and "Findings and Opinions" in "".join(p.get_text() for p in d3))
        d3.close()

        check("errors: zero page errors", len(BUCKET["page_errors"]) == 0, str(BUCKET["page_errors"][:3]))
        console_left = [m for m in BUCKET["console_errors"] if "404" not in m]
        check("errors: zero console errors (expected 404 from invalid-key stub filtered)", len(console_left) == 0, str(console_left[:3]))
        await browser.close()

    srv.shutdown()
    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n==== {passed}/{len(results)} checks passed ====", flush=True)
    fails = [n for n, ok, _ in results if not ok]
    if fails:
        print("FAILED:", flush=True)
        for n in fails:
            print("  -", n, flush=True)
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    asyncio.run(main())
