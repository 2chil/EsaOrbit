# EsaOrbit

**Browser-local DRAFT Phase I ESA report builder — 100% in your browser.**

Live: https://esaorbit.runlocaltools.com/

EsaOrbit is a free, static web tool for Environmental Professionals, environmental consultants and due-diligence teams. It assembles a structured DRAFT Phase I ESA report — project and site overview, user questionnaire, historical records review, site reconnaissance, interviews, findings and opinions (REC / CREC / HREC / de minimis), conclusions and data gaps, non-scope considerations, EP certification and a photo appendix — and exports a Letter-size vector PDF with a table of contents and page numbers. Everything runs in the browser tab: no upload, no account, no advertising and no cookie of its own. Optional Google Analytics 4 runs only after the visitor presses Accept (Consent Mode v2, denied by default); analytics sends anonymous page and button events only.

> **DRAFT Phase I ESA report builder — not environmental engineering advice, legal opinion, or ASTM E1527-21 compliance certification. Must be reviewed and signed by a qualified Environmental Professional (EP) as defined in 40 CFR 312.10.**
>
> EsaOrbit is independent and not affiliated with, endorsed by, or sponsored by ASTM International. ASTM® is a registered trademark of ASTM International. Section headings and checklists are original wording organized around the ASTM E1527-21 framework and do not reproduce the standard. 40 CFR Part 312 (All Appropriate Inquiries) is a public federal regulation cited for reference.

## What it does

- **11-step builder**: 1 Project & site · 2 User questionnaire (13 questions) · 3 Historical records review (18 sources) · 4 Site reconnaissance (22 items) · 5 Interviews · 6 Findings & opinions (REC / CREC / HREC / de minimis table) · 7 Conclusions & data gaps · 8 Non-scope considerations (14 items) · 9 Photos · 10 Review & export · 11 Pro tools.
- **Photo appendix**: drag-and-drop or pick local images; resized in the browser (max 1600 px wide, JPEG), stored in IndexedDB, caption + date + direction (N/S/E/W and more); the PDF appendix places up to two photos per page with embedded images.
- **Draft completeness checks**: 16 advisory checks (report date/purpose, client, site, parcel, EP qualifications, EP certification, site visit date, questionnaire, 6 core records, reconnaissance, interviews, findings, conclusions, data gaps, non-scope, photos).
- **Exports**: Letter-size (612 × 792 pt) vector PDF built locally with pdf-lib — cover page, table of contents with page numbers, numbered sections, page footers, the full disclaimer on every page, no watermark; JSON save / restore (photos included); optional IndexedDB autosave.
- **Pro ($19 one-time, lifetime license)**: unlimited saved projects in a local IndexedDB project library (free: 1), custom company logo on the report cover page, DOCX export (editable Word document) and batch ZIP export (PDF + DOCX per saved project). Sold on Gumroad at https://2chil.gumroad.com/l/esaorbit-pro; activated in the Pro section with “Already bought? Activate license” (Gumroad license API, key kept in localStorage).

## Privacy

The page loads its own static files (`index.html`, `assets/style.css`, `assets/app.js`, `assets/vendor/pdf-lib.min.js`, `assets/og-image.png`, `assets/favicon.svg`) plus `assets/ga-init.js` and `assets/consent.js`. There is no API, no upload endpoint and no third-party font. Every page declares a Content-Security-Policy with `script-src 'self' https://www.googletagmanager.com` and `connect-src 'self' https://api.gumroad.com https://www.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://www.googletagmanager.com`. The only external requests are the optional Gumroad license-key check on Pro activation and — only after Accept — Google Analytics 4 (measurement ID `G-WH175JXRE1`; conversion events `pdf_export`, `pro_gate_click`, `pro_buy_click`, `pro_activate`; consent choice in `localStorage` key `esaorbit_consent`). JSON backups and autosave stay on the device.

## Files

```
index.html                 landing + tool (11 tabs)
about.html, faq.html, privacy.html, 404.html
phase-1-esa-report-template.html, phase-1-esa-checklist.html, rec-crec-hrec-difference.html, free-phase-1-esa-report-builder.html, barrow-alternative.html
assets/app.js              UI, checklist definitions, PDF builder, JSON save/load, IndexedDB autosave
assets/ga-init.js          Consent Mode v2 default + GA4 init (G-WH175JXRE1)
assets/consent.js          cookie banner + footer Cookie settings
assets/style.css
assets/vendor/pdf-lib.min.js   pdf-lib 1.17.1 (MIT)
assets/og-image.png       1200x630 social card
assets/favicon.svg
robots.txt, sitemap.xml, .nojekyll
tests/e2e.py               local end-to-end test (headless Chromium + PyMuPDF)
tests/test_live.py         live end-to-end test against the deployed URL
THIRD_PARTY_LICENSES.md
```

## Tests

```bash
# local — static server + headless Chromium + PyMuPDF
FONTCONFIG_FILE=/workspace/work/ocr-tool/tests_dev/fonts.conf \
LD_LIBRARY_PATH=/workspace/.tmp/sysroot/usr/lib/x86_64-linux-gnu \
python3 tests/e2e.py

# live
FONTCONFIG_FILE=/workspace/work/ocr-tool/tests_dev/fonts.conf \
LD_LIBRARY_PATH=/workspace/.tmp/sysroot/usr/lib/x86_64-linux-gnu \
python3 tests/test_live.py
```

## License

The site code is provided for use as this public repository. `pdf-lib` is MIT-licensed — see `THIRD_PARTY_LICENSES.md`.

EsaOrbit is part of the [RunLocalTools](https://runlocaltools.com/) family of free browser-local tools.
