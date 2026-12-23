/* EsaOrbit — 100% browser-local DRAFT Phase I ESA report builder.
   All data stays in this browser tab / IndexedDB; no upload endpoint. Optional Google Analytics 4 only after consent. */
(function () {
  'use strict';

  const DISCLAIMER = 'DRAFT Phase I ESA report builder — not environmental engineering advice, legal opinion, or ASTM E1527-21 compliance certification. Must be reviewed and signed by a qualified Environmental Professional (EP) as defined in 40 CFR 312.10.';
  const ASTM_NOTICE = 'Not affiliated with ASTM International. ASTM® is a registered trademark of ASTM International. Section headings and checklists are original wording organized around the ASTM E1527-21 framework and do not reproduce the standard. 40 CFR Part 312 (All Appropriate Inquiries) is a public federal regulation, cited for reference.';
  const LOCAL_NOTE = '100% browser-local: nothing you type, drop or photograph is sent to any server. There is no account and no advertising; analytics only with your consent.';
  const APP_VERSION = 'esaorbit-v1';

  /* ------------------------------------------------------------------ *
   * Checklist definitions
   * ------------------------------------------------------------------ */
  const QUESTIONNAIRE = [
    { key: 'liens', q: 'Are you aware of any environmental liens, activity and use limitations (AULs), or institutional or engineering controls recorded against the property?' },
    { key: 'specialized', q: 'Do you have specialized knowledge or experience about the property (e.g., prior use as a gas station, dry cleaner, auto repair, or industrial site)?' },
    { key: 'commonly', q: 'Are you aware of any commonly known or reasonably ascertainable environmental information about the property?' },
    { key: 'pastUse', q: 'Do you know whether the property has been used for industrial, commercial, or disposal purposes, or for activities that may have released hazardous substances?' },
    { key: 'adjacent', q: 'Are you aware of any hazardous substance releases or environmental concerns on adjoining or nearby properties?' },
    { key: 'tanks', q: 'Are you aware of any aboveground or underground storage tanks, pits, clarifiers, septic systems, floor drains, or sumps on the property?' },
    { key: 'violations', q: 'Are you aware of any current or past EPA, state, or local environmental violations, notices, or enforcement actions?' },
    { key: 'litigation', q: 'Are you aware of any pending or threatened environmental litigation, claims, or regulatory action involving the property?' },
    { key: 'priorReports', q: 'Do you have prior environmental reports, studies, or permits for the property (e.g., a previous Phase I ESA, Phase II, or tank closure report)?' },
    { key: 'title', q: 'Do you have title records, deed restrictions, or ownership history that reference environmental conditions?' },
    { key: 'waste', q: 'Are you aware of solid waste, dumping, fill material, or buried debris on the property?' },
    { key: 'water', q: 'Are you aware of wells, surface water, wetlands, or floodplain issues on the property?' },
    { key: 'other', q: 'Do you have any other observations, concerns, or information relevant to environmental conditions at the property?' }
  ];

  const RECORDS = [
    { key: 'fedDb', label: 'Federal environmental database report', hint: 'e.g., NPL / CERCLIS, RCRA, ERNS, LUST / UST', core: true },
    { key: 'stateDb', label: 'State environmental database report', hint: 'State Superfund, LUST, voluntary cleanup, UST' },
    { key: 'localDb', label: 'Local / municipal / tribal environmental records', hint: 'Health department, fire marshal, local permits' },
    { key: 'topo', label: 'USGS 7.5-minute topographic map', hint: 'Current quadrangle', core: true },
    { key: 'histTopo', label: 'Historical topographic maps', hint: 'Years reviewed' },
    { key: 'aerial', label: 'Aerial photographs', hint: 'Years reviewed (e.g., 1952, 1968, 1985, 2005, 2023)', core: true },
    { key: 'sanborn', label: 'Sanborn fire insurance maps', hint: 'Coverage / years', core: true },
    { key: 'cityDir', label: 'City directories', hint: 'Years reviewed', core: true },
    { key: 'title', label: 'Title records / chain of title', hint: 'Owner history, deed restrictions', core: true },
    { key: 'tax', label: 'Property tax / assessor records', hint: 'Parcel records, building age' },
    { key: 'permits', label: 'Building permits / occupancy records', hint: 'Renovation, demolition, use changes' },
    { key: 'zoning', label: 'Zoning / land use records', hint: 'Zoning district, historic land use' },
    { key: 'fire', label: 'Fire department / hazardous materials records', hint: 'Hazmat permits, incident reports' },
    { key: 'oilGas', label: 'Oil and gas well records', hint: 'State oil and gas commission' },
    { key: 'railroad', label: 'Railroad maps / historical atlases', hint: 'Plat maps, valuation maps' },
    { key: 'priorEsa', label: 'Prior Phase I ESA / environmental reports', hint: 'Previous assessments, Phase II reports' },
    { key: 'sitePlans', label: 'Site plans / engineering drawings', hint: 'Site layout, utility maps' },
    { key: 'news', label: 'Newspaper / historical archives', hint: 'Local news, historical records' }
  ];

  const RECON = [
    { key: 'currentUse', label: 'Current use of the subject property and adjoining properties' },
    { key: 'chemStorage', label: 'Hazardous substances or chemical products stored or used on site' },
    { key: 'ast', label: 'Aboveground storage tanks (ASTs)' },
    { key: 'ust', label: 'Underground storage tanks (USTs), fill ports, vent pipes, or manways' },
    { key: 'drums', label: 'Drums, containers, or bulk storage' },
    { key: 'petro', label: 'Petroleum odors, surface stains, or sheen' },
    { key: 'veg', label: 'Stressed vegetation or soil staining' },
    { key: 'storm', label: 'Surface water, stormwater drainage, or catch basins' },
    { key: 'wetland', label: 'Wetlands or floodplain indicators' },
    { key: 'septic', label: 'Septic systems, drain fields, or cesspools' },
    { key: 'separator', label: 'Oil-water separators, clarifiers, floor drains, or sumps' },
    { key: 'pcb', label: 'PCB-containing equipment (transformers, hydraulic equipment)' },
    { key: 'acm', label: 'Asbestos-containing materials in accessible areas (suspect)' },
    { key: 'lbp', label: 'Lead-based paint (suspect in pre-1978 structures)' },
    { key: 'radon', label: 'Radon potential (location and geology — note only)' },
    { key: 'waste', label: 'Solid waste, dumping, or debris' },
    { key: 'structures', label: 'On-site structures, buildings, foundations, or ruins' },
    { key: 'access', label: 'Access, security, fencing, and site condition' },
    { key: 'rail', label: 'Railway, siding, or spur on or adjacent to the property' },
    { key: 'wells', label: 'Water wells, monitoring wells, dry wells, or irrigation wells' },
    { key: 'adjacent', label: 'Adjoining property uses and potential environmental concerns' },
    { key: 'general', label: 'Lighting, ventilation, and general site conditions' }
  ];

  const NONSCOPE = [
    { key: 'acm', label: 'Asbestos-containing building materials' },
    { key: 'lbp', label: 'Lead-based paint' },
    { key: 'radon', label: 'Radon' },
    { key: 'mold', label: 'Mold and indoor air quality' },
    { key: 'wetlands', label: 'Wetlands and waters of the United States' },
    { key: 'cultural', label: 'Cultural and historical resources' },
    { key: 'species', label: 'Endangered species and habitat' },
    { key: 'vapor', label: 'Vapor intrusion' },
    { key: 'pfas', label: 'PFAS and emerging contaminants' },
    { key: 'ih', label: 'Industrial hygiene' },
    { key: 'geo', label: 'Geotechnical and structural conditions' },
    { key: 'pcb', label: 'PCBs in building materials' },
    { key: 'tanksBuried', label: 'Storage tanks not identified by visual reconnaissance' },
    { key: 'business', label: 'Business environmental risk' }
  ];

  const ANSWER_OPTS = ['Yes', 'No', 'Unknown', 'Not provided'];
  const RECORD_STATUS = ['Reviewed', 'Reviewed — no records found', 'Not available', 'Not reviewed', 'Not applicable'];
  const RECON_STATUS = ['Observed', 'Not observed', 'Not applicable', 'Further assessment'];
  const NONSCOPE_STATUS = ['Not in scope', 'In scope', 'Referenced'];
  const ROLES = ['Current Owner', 'Current Occupant', 'Property Manager', 'Former Owner', 'Former Occupant', 'Neighbor', 'Local Government Official', 'Other'];
  const FINDING_TYPES = ['REC', 'CREC', 'HREC', 'De Minimis Condition', 'Other'];
  const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'Overhead', 'Interior', 'Other'];
  const PURPOSE_LABELS = { acquisition: 'Property acquisition (pre-purchase)', financing: 'Financing / lending', development: 'Development / redevelopment', other: 'Other' };

  const PROJECT_FIELDS = {
    'report-date': 'reportDate', 'purpose': 'purpose', 'project-number': 'projectNumber',
    'site-name': 'siteName', 'address': 'address', 'city': 'city', 'state': 'state', 'zip': 'zip',
    'county': 'county', 'parcel': 'parcel', 'acreage': 'acreage', 'lat': 'lat', 'lng': 'lng',
    'zoning': 'zoning', 'current-use': 'currentUse', 'site-description': 'siteDescription',
    'client-name': 'clientName', 'client-contact': 'clientContact',
    'preparer-name': 'preparerName', 'preparer-title': 'preparerTitle', 'qualifications': 'qualifications',
    'firm': 'firm', 'firm-address': 'firmAddress', 'contact': 'contact', 'reviewer-name': 'reviewerName',
    'reviewer-title': 'reviewerTitle', 'site-visit-date': 'siteVisitDate', 'certified-date': 'certifiedDate',
    'ep-certify': 'certify'
  };
  const TEXTAREAS = { 'recon-notes': 'reconNotes', 'summary': 'summary', 'conclusions': 'conclusions', 'recommendations': 'recommendations', 'nonscope-notes': 'nonScopeNotes' };

  /* ------------------------------------------------------------------ *
   * State
   * ------------------------------------------------------------------ */
  function blankState() {
    return {
      version: APP_VERSION,
      project: { reportDate: '', purpose: '', projectNumber: '', clientName: '', clientContact: '', siteName: '', address: '', city: '', state: '', zip: '', county: '', parcel: '', acreage: '', lat: '', lng: '', zoning: '', currentUse: '', siteDescription: '', siteVisitDate: '', preparerName: '', preparerTitle: '', qualifications: '', firm: '', firmAddress: '', contact: '', reviewerName: '', reviewerTitle: '', certify: false, certifiedDate: '' },
      questionnaire: QUESTIONNAIRE.map(q => ({ key: q.key, answer: '', comment: '' })),
      records: RECORDS.map(r => ({ key: r.key, status: '', date: '', summary: '' })),
      recon: RECON.map(r => ({ key: r.key, status: '', notes: '' })),
      reconNotes: '',
      interviews: [],
      findings: [],
      noFindings: false,
      summary: '',
      conclusions: '',
      dataGaps: [],
      noDataGaps: false,
      recommendations: '',
      nonScope: NONSCOPE.map(n => ({ key: n.key, status: '', note: '' })),
      nonScopeNotes: '',
      photos: []
    };
  }

  let state = blankState();

  function normalizeState(raw) {
    const base = blankState();
    if (!raw || typeof raw !== 'object') return base;
    const p = raw.project || {};
    const projKeys = Object.keys(base.project);
    for (const k of projKeys) {
      if (typeof p[k] === 'boolean') base.project[k] = !!p[k];
      else if (p[k] != null) base.project[k] = String(p[k]);
    }
    const mergeByKey = (defs, src) => {
      const arr = Array.isArray(src) ? src : [];
      return defs.map((d, i) => {
        const match = arr.find(x => x && x.key === d.key) || arr[i] || {};
        const out = {};
        for (const k of Object.keys(match)) out[k] = match[k] == null ? '' : match[k];
        return Object.assign({ key: d.key }, out);
      });
    };
    base.questionnaire = mergeByKey(QUESTIONNAIRE, raw.questionnaire).map((x, i) => ({ key: QUESTIONNAIRE[i].key, answer: x.answer || '', comment: x.comment || '' }));
    base.records = mergeByKey(RECORDS, raw.records).map((x, i) => ({ key: RECORDS[i].key, status: x.status || '', date: x.date || '', summary: x.summary || '' }));
    base.recon = mergeByKey(RECON, raw.recon).map((x, i) => ({ key: RECON[i].key, status: x.status || '', notes: x.notes || '' }));
    base.nonScope = mergeByKey(NONSCOPE, raw.nonScope).map((x, i) => ({ key: NONSCOPE[i].key, status: x.status || '', note: x.note || '' }));
    const str = v => (v == null ? '' : String(v));
    base.reconNotes = str(raw.reconNotes);
    base.summary = str(raw.summary);
    base.conclusions = str(raw.conclusions);
    base.recommendations = str(raw.recommendations);
    base.nonScopeNotes = str(raw.nonScopeNotes);
    base.noFindings = !!raw.noFindings;
    base.noDataGaps = !!raw.noDataGaps;
    base.interviews = (Array.isArray(raw.interviews) ? raw.interviews : []).map(x => ({ name: str(x && x.name), role: str(x && x.role), date: str(x && x.date), contact: str(x && x.contact), notes: str(x && x.notes) }));
    base.findings = (Array.isArray(raw.findings) ? raw.findings : []).map(x => ({ type: str(x && x.type) || 'REC', location: str(x && x.location), description: str(x && x.description), basis: str(x && x.basis), impact: str(x && x.impact), recommendation: str(x && x.recommendation) }));
    base.dataGaps = (Array.isArray(raw.dataGaps) ? raw.dataGaps : []).map(x => ({ description: str(x && x.description), significance: str(x && x.significance), resolution: str(x && x.resolution) }));
    base.photos = (Array.isArray(raw.photos) ? raw.photos : []).filter(x => x && typeof x.dataUrl === 'string').map(x => ({ id: str(x.id) || ('p' + Math.random().toString(36).slice(2, 9)), name: str(x.name), dataUrl: x.dataUrl, width: Number(x.width) || 0, height: Number(x.height) || 0, caption: str(x.caption), date: str(x.date), direction: str(x.direction) }));
    return base;
  }

  /* ------------------------------------------------------------------ *
   * Small helpers
   * ------------------------------------------------------------------ */
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const norm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  function slug(s) { return String(s || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'project'; }
  function todayIso() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  let toastTimer = null;
  function toast(msg, isError) {
    const t = $('toast'); if (!t) return;
    t.textContent = msg; t.hidden = false; t.classList.toggle('is-error', !!isError);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3400);
  }
  function optionsHtml(list, current, placeholder) {
    let h = placeholder != null ? '<option value="">' + esc(placeholder) + '</option>' : '';
    for (const o of list) h += '<option value="' + esc(o) + '"' + (o === current ? ' selected' : '') + '>' + esc(o) + '</option>';
    return h;
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */
  function renderProjectForm() {
    const p = state.project;
    for (const [id, key] of Object.entries(PROJECT_FIELDS)) {
      const elx = $(id); if (!elx) continue;
      if (elx.type === 'checkbox') elx.checked = !!p[key];
      else elx.value = p[key] || '';
    }
    for (const [id, key] of Object.entries(TEXTAREAS)) { const elx = $(id); if (elx) elx.value = state[key] || ''; }
    $('no-findings').checked = !!state.noFindings;
    $('no-data-gaps').checked = !!state.noDataGaps;
  }

  function renderQuestionnaire() {
    $('q-list').innerHTML = state.questionnaire.map((row, i) => {
      const d = QUESTIONNAIRE[i];
      return '<div class="item-card q-row" data-i="' + i + '">' +
        '<div class="q-text"><strong>' + (i + 1) + '.</strong> ' + esc(d.q) + '</div>' +
        '<div class="row-field"><label>Answer</label><select data-list="questionnaire" data-i="' + i + '" data-field="answer">' + optionsHtml(ANSWER_OPTS, row.answer, 'Select…') + '</select></div>' +
        '<div class="row-field"><label>Comment</label><input type="text" data-list="questionnaire" data-i="' + i + '" data-field="comment" value="' + esc(row.comment) + '" placeholder="Optional" autocomplete="off" /></div>' +
        '</div>';
    }).join('');
  }

  function renderRecords() {
    $('records-list').innerHTML = state.records.map((row, i) => {
      const d = RECORDS[i];
      return '<div class="item-card rec-row" data-i="' + i + '">' +
        '<div class="rec-label">' + (i + 1) + '. ' + esc(d.label) + '<small>' + esc(d.hint) + '</small></div>' +
        '<div class="row-field"><label>Status</label><select data-list="records" data-i="' + i + '" data-field="status">' + optionsHtml(RECORD_STATUS, row.status, 'Select…') + '</select></div>' +
        '<div class="row-field"><label>Date / edition</label><input type="text" data-list="records" data-i="' + i + '" data-field="date" value="' + esc(row.date) + '" placeholder="e.g. 2023" autocomplete="off" /></div>' +
        '<div class="row-field summary"><label>Summary</label><input type="text" data-list="records" data-i="' + i + '" data-field="summary" value="' + esc(row.summary) + '" placeholder="What the record showed" autocomplete="off" /></div>' +
        '</div>';
    }).join('');
  }

  function renderRecon() {
    $('recon-list').innerHTML = state.recon.map((row, i) => {
      const d = RECON[i];
      return '<div class="item-card recon-row" data-i="' + i + '">' +
        '<div class="rec-label">' + (i + 1) + '. ' + esc(d.label) + '</div>' +
        '<div class="row-field"><label>Status</label><select data-list="recon" data-i="' + i + '" data-field="status">' + optionsHtml(RECON_STATUS, row.status, 'Select…') + '</select></div>' +
        '<div class="row-field notes"><label>Notes</label><input type="text" data-list="recon" data-i="' + i + '" data-field="notes" value="' + esc(row.notes) + '" placeholder="Details" autocomplete="off" /></div>' +
        '</div>';
    }).join('');
  }

  function renderInterviews() {
    const list = $('interviews-list');
    list.innerHTML = state.interviews.map((it, i) => (
      '<div class="item-card" data-i="' + i + '">' +
      '<div class="item-card-head"><strong>Interview ' + (i + 1) + '</strong><button type="button" class="btn-mini btn-danger" data-action="remove" data-list="interviews" data-i="' + i + '">Remove</button></div>' +
      '<div class="form-grid three">' +
      '<div class="row-field"><label>Name</label><input type="text" data-list="interviews" data-i="' + i + '" data-field="name" value="' + esc(it.name) + '" placeholder="Full name" autocomplete="off" /></div>' +
      '<div class="row-field"><label>Role</label><select data-list="interviews" data-i="' + i + '" data-field="role">' + optionsHtml(ROLES, it.role, 'Select…') + '</select></div>' +
      '<div class="row-field"><label>Date</label><input type="date" data-list="interviews" data-i="' + i + '" data-field="date" value="' + esc(it.date) + '" /></div>' +
      '</div>' +
      '<div class="form-grid" style="margin-top:10px">' +
      '<div class="row-field"><label>Contact</label><input type="text" data-list="interviews" data-i="' + i + '" data-field="contact" value="' + esc(it.contact) + '" placeholder="Phone / email" autocomplete="off" /></div>' +
      '<div class="row-field"><label>Topics / notes</label><input type="text" data-list="interviews" data-i="' + i + '" data-field="notes" value="' + esc(it.notes) + '" placeholder="What the person reported" autocomplete="off" /></div>' +
      '</div>' +
      '</div>'
    )).join('');
    $('interviews-empty').hidden = state.interviews.length > 0;
  }

  function findingBadgeClass(type) {
    const t = String(type || '').toLowerCase();
    if (t === 'rec') return 'rec';
    if (t === 'crec') return 'crec';
    if (t === 'hrec') return 'hrec';
    if (t.indexOf('minimis') >= 0) return 'de_minimis';
    return '';
  }

  function renderFindings() {
    $('findings-list').innerHTML = state.findings.map((f, i) => (
      '<div class="item-card" data-i="' + i + '">' +
      '<div class="item-card-head"><strong>Finding ' + (i + 1) + ' <span class="finding-badge ' + findingBadgeClass(f.type) + '">' + esc(f.type || 'REC') + '</span></strong><button type="button" class="btn-mini btn-danger" data-action="remove" data-list="findings" data-i="' + i + '">Remove</button></div>' +
      '<div class="form-grid">' +
      '<div class="row-field"><label>Type</label><select data-list="findings" data-i="' + i + '" data-field="type">' + optionsHtml(FINDING_TYPES, f.type || 'REC') + '</select></div>' +
      '<div class="row-field"><label>Location / area</label><input type="text" data-list="findings" data-i="' + i + '" data-field="location" value="' + esc(f.location) + '" placeholder="e.g. East side, former service bay" autocomplete="off" /></div>' +
      '<div class="row-field field-wide"><label>Description</label><textarea data-list="findings" data-i="' + i + '" data-field="description" placeholder="What was identified">' + esc(f.description) + '</textarea></div>' +
      '<div class="row-field"><label>Basis / evidence</label><textarea data-list="findings" data-i="' + i + '" data-field="basis" placeholder="Records, observations, interviews">' + esc(f.basis) + '</textarea></div>' +
      '<div class="row-field"><label>Impact / opinion</label><textarea data-list="findings" data-i="' + i + '" data-field="impact" placeholder="Significance and EP opinion">' + esc(f.impact) + '</textarea></div>' +
      '<div class="row-field field-wide"><label>Recommendation</label><textarea data-list="findings" data-i="' + i + '" data-field="recommendation" placeholder="Recommended next step">' + esc(f.recommendation) + '</textarea></div>' +
      '</div>' +
      '</div>'
    )).join('');
    $('findings-empty').hidden = state.findings.length > 0;
  }

  function renderDataGaps() {
    $('data-gaps-list').innerHTML = state.dataGaps.map((g, i) => (
      '<div class="item-card" data-i="' + i + '">' +
      '<div class="item-card-head"><strong>Data gap ' + (i + 1) + '</strong><button type="button" class="btn-mini btn-danger" data-action="remove" data-list="dataGaps" data-i="' + i + '">Remove</button></div>' +
      '<div class="form-grid three">' +
      '<div class="row-field"><label>Description</label><input type="text" data-list="dataGaps" data-i="' + i + '" data-field="description" value="' + esc(g.description) + '" placeholder="What information is missing" autocomplete="off" /></div>' +
      '<div class="row-field"><label>Significance</label><input type="text" data-list="dataGaps" data-i="' + i + '" data-field="significance" value="' + esc(g.significance) + '" placeholder="Effect on conclusions" autocomplete="off" /></div>' +
      '<div class="row-field"><label>Resolution</label><input type="text" data-list="dataGaps" data-i="' + i + '" data-field="resolution" value="' + esc(g.resolution) + '" placeholder="How it was addressed" autocomplete="off" /></div>' +
      '</div>' +
      '</div>'
    )).join('');
    $('data-gaps-empty').hidden = state.dataGaps.length > 0;
  }

  function renderNonScope() {
    $('nonscope-list').innerHTML = state.nonScope.map((row, i) => {
      const d = NONSCOPE[i];
      return '<div class="item-card ns-row" data-i="' + i + '">' +
        '<div class="rec-label">' + esc(d.label) + '</div>' +
        '<div class="row-field"><label>Status</label><select data-list="nonScope" data-i="' + i + '" data-field="status">' + optionsHtml(NONSCOPE_STATUS, row.status, 'Select…') + '</select></div>' +
        '<div class="row-field notes"><label>Note</label><input type="text" data-list="nonScope" data-i="' + i + '" data-field="note" value="' + esc(row.note) + '" placeholder="Optional" autocomplete="off" /></div>' +
        '</div>';
    }).join('');
  }

  function renderPhotos() {
    $('photo-list').innerHTML = state.photos.map((ph, i) => (
      '<div class="photo-card" data-i="' + i + '">' +
      '<img src="' + ph.dataUrl + '" alt="Site photograph ' + (i + 1) + '" />' +
      '<span class="photo-num">Photo ' + (i + 1) + ' · ' + (ph.width || '?') + ' × ' + (ph.height || '?') + '</span>' +
      '<div class="row-field"><label>Caption</label><input type="text" data-list="photos" data-i="' + i + '" data-field="caption" value="' + esc(ph.caption) + '" placeholder="What the photo shows" autocomplete="off" /></div>' +
      '<div class="form-grid" style="gap:8px">' +
      '<div class="row-field"><label>Date taken</label><input type="date" data-list="photos" data-i="' + i + '" data-field="date" value="' + esc(ph.date) + '" /></div>' +
      '<div class="row-field"><label>Direction</label><select data-list="photos" data-i="' + i + '" data-field="direction">' + optionsHtml(DIRECTIONS, ph.direction, '—') + '</select></div>' +
      '</div>' +
      '<div class="row-tools"><button type="button" class="btn-mini btn-danger" data-action="remove" data-list="photos" data-i="' + i + '">Remove</button></div>' +
      '</div>'
    )).join('');
  }

  function renderAll() {
    renderProjectForm();
    renderQuestionnaire();
    renderRecords();
    renderRecon();
    renderInterviews();
    renderFindings();
    renderDataGaps();
    renderNonScope();
    renderPhotos();
    updateIndicators();
  }

  /* ------------------------------------------------------------------ *
   * Completeness
   * ------------------------------------------------------------------ */
  function reviewedCount() { return state.records.filter(r => (r.status || '').indexOf('Reviewed') === 0).length; }
  function coreReviewedCount() { return state.records.filter((r, i) => RECORDS[i].core && (r.status || '').indexOf('Reviewed') === 0).length; }
  function answeredCount() { return state.questionnaire.filter(q => q.answer).length; }
  function reconStatusedCount() { return state.recon.filter(r => r.status).length; }
  function nonScopeStatusedCount() { return state.nonScope.filter(n => n.status).length; }

  function computeChecks() {
    const p = state.project, out = [];
    const push = (id, label, level, detail) => out.push({ id, label, level, detail });
    const has = v => !!(v && String(v).trim());

    push('report', 'Report date & purpose', has(p.reportDate) && has(p.purpose) ? 'ok' : 'bad', has(p.reportDate) && has(p.purpose) ? 'Report date and purpose set' : 'Set the report date and purpose in Project & site (tab 1).');
    push('client', 'Client name', has(p.clientName) ? 'ok' : 'bad', has(p.clientName) ? p.clientName : 'Add the client name (tab 1).');
    push('site', 'Site address (street, city, state)', has(p.address) && has(p.city) && has(p.state) ? 'ok' : 'bad', has(p.address) && has(p.city) && has(p.state) ? [p.address, p.city, p.state].join(', ') : 'Add street address, city and state (tab 1).');
    push('parcel', 'Parcel / APN', has(p.parcel) ? 'ok' : 'warn', has(p.parcel) ? p.parcel : 'Parcel / APN is empty — add it if available.');
    push('ep', 'EP name & qualifications', has(p.preparerName) && has(p.qualifications) ? 'ok' : 'bad', has(p.preparerName) && has(p.qualifications) ? p.preparerName + ' — qualifications recorded' : 'Add the EP name and qualifications (tab 1).');
    push('cert', 'EP certification confirmed', p.certify && has(p.certifiedDate) ? 'ok' : 'warn', p.certify && has(p.certifiedDate) ? 'Certification checkbox checked · ' + p.certifiedDate : 'Confirm the EP certification checkbox and date (tab 1).');
    push('visit', 'Site visit date', has(p.siteVisitDate) ? 'ok' : 'warn', has(p.siteVisitDate) ? p.siteVisitDate : 'Add the site visit date (tab 1).');

    const qa = answeredCount(), qt = QUESTIONNAIRE.length;
    push('questionnaire', 'User questionnaire', qa === qt ? 'ok' : (qa > 0 ? 'warn' : 'bad'), qa + ' of ' + qt + ' questions answered' + (qa === qt ? '' : ' — answer the rest in tab 2.'));

    const cr = coreReviewedCount(), rt = reviewedCount();
    push('records', 'Core records reviewed (6)', cr === 6 ? 'ok' : (rt > 0 ? 'warn' : 'bad'), cr + ' of 6 core sources reviewed · ' + rt + ' of ' + RECORDS.length + ' total marked reviewed (tab 3).');

    const rs = reconStatusedCount(), rn = RECON.length;
    push('recon', 'Site reconnaissance checklist', rs === rn ? 'ok' : (rs > 0 ? 'warn' : 'bad'), rs + ' of ' + rn + ' items given a status (tab 4).');

    const ivGood = state.interviews.filter(x => has(x.name) && has(x.date)).length;
    push('interviews', 'Interviews', ivGood > 0 ? 'ok' : (state.interviews.length > 0 ? 'warn' : 'bad'), ivGood > 0 ? ivGood + ' interview(s) with name and date' : (state.interviews.length ? 'Complete the name and date on an interview.' : 'Record at least one interview (tab 5).'));

    const fGood = state.findings.filter(f => has(f.type) && has(f.description) && has(f.basis)).length;
    const fLevel = state.noFindings ? 'ok' : (fGood > 0 ? 'ok' : (state.findings.length > 0 ? 'warn' : 'bad'));
    push('findings', 'Findings & opinions', fLevel, state.noFindings ? 'No RECs, CRECs, HRECs, or de minimis conditions identified (statement checked).' : (fGood > 0 ? fGood + ' finding(s) with type, description and basis' : (state.findings.length ? 'Complete type, description and basis on a finding.' : 'Add a finding or check the no-findings statement (tab 6).')));

    push('conclusions', 'Conclusions', has(state.conclusions) ? 'ok' : 'bad', has(state.conclusions) ? 'Conclusions recorded' : 'Write the conclusions (tab 7).');

    const dgGood = state.dataGaps.filter(g => has(g.description)).length;
    const dgLevel = state.noDataGaps ? 'ok' : (dgGood > 0 ? 'ok' : 'warn');
    push('datagaps', 'Data gaps', dgLevel, state.noDataGaps ? 'No significant data gaps identified (statement checked).' : (dgGood > 0 ? dgGood + ' data gap(s) recorded' : 'Check "No significant data gaps" or add a data gap (tab 7).'));

    const ns = nonScopeStatusedCount(), nt = NONSCOPE.length;
    push('nonscope', 'Non-scope considerations', ns === nt ? 'ok' : (ns > 0 ? 'warn' : 'bad'), ns + ' of ' + nt + ' items given a status (tab 8).');

    const phGood = state.photos.filter(ph => has(ph.caption) && has(ph.date)).length;
    push('photos', 'Photo appendix', phGood > 0 ? 'ok' : (state.photos.length > 0 ? 'warn' : 'bad'), phGood > 0 ? phGood + ' captioned photo(s)' : (state.photos.length ? 'Add a caption and date to a photo.' : 'Add at least one site photograph (tab 9).'));

    return out;
  }

  function updateIndicators() {
    const checks = computeChecks();
    const okCount = checks.filter(c => c.level === 'ok').length;
    const total = checks.length;
    const pct = Math.round((okCount / total) * 100);
    $('progress-text').textContent = okCount + ' of ' + total + ' checks · ' + pct + '%';
    $('progress-bar').style.width = pct + '%';

    const list = $('completeness-list');
    if (list) {
      list.innerHTML = checks.map(c => {
        const icon = c.level === 'ok' ? '✓' : (c.level === 'warn' ? '!' : '✗');
        return '<div class="check-item ' + c.level + '" data-check="' + c.id + '"><span class="icon" aria-hidden="true">' + icon + '</span><div class="ci-body"><strong>' + esc(c.label) + '</strong><span>' + esc(c.detail) + '</span></div></div>';
      }).join('');
      $('completeness-summary').textContent = okCount + ' of ' + total + ' checks passed';
    }

    const qa = answeredCount(); const cntQ = $('cnt-questionnaire');
    cntQ.textContent = qa + '/' + QUESTIONNAIRE.length; cntQ.classList.toggle('done', qa === QUESTIONNAIRE.length);
    $('q-summary').textContent = qa + ' of ' + QUESTIONNAIRE.length + ' answered';

    const rt = reviewedCount(); const cntR = $('cnt-records');
    cntR.textContent = rt + '/' + RECORDS.length; cntR.classList.toggle('done', coreReviewedCount() === 6);
    const rs = reconStatusedCount(); const cntRe = $('cnt-recon');
    cntRe.textContent = rs + '/' + RECON.length; cntRe.classList.toggle('done', rs === RECON.length);
    $('recon-summary').textContent = rs + ' of ' + RECON.length + ' items with a status';

    const cntI = $('cnt-interviews'); cntI.textContent = String(state.interviews.length);
    cntI.classList.toggle('done', state.interviews.filter(x => x.name && x.date).length > 0);

    const counts = {};
    for (const f of state.findings) counts[f.type || 'REC'] = (counts[f.type || 'REC'] || 0) + 1;
    const summaryParts = Object.keys(counts).map(k => k + ' ' + counts[k]);
    const cntF = $('cnt-findings');
    cntF.textContent = state.noFindings && !state.findings.length ? 'none' : String(state.findings.length);
    cntF.classList.toggle('done', state.noFindings || state.findings.length > 0);
    $('findings-summary').textContent = state.noFindings ? 'No findings identified' : (summaryParts.join(' · ') || 'none yet');

    const ns = nonScopeStatusedCount(); const cntN = $('cnt-nonscope');
    cntN.textContent = ns + '/' + NONSCOPE.length; cntN.classList.toggle('done', ns === NONSCOPE.length);
    $('nonscope-summary').textContent = ns + ' of ' + NONSCOPE.length + ' items with a status';

    const cntP = $('cnt-photos'); cntP.textContent = String(state.photos.length);
    cntP.classList.toggle('done', state.photos.length > 0);
    $('photo-summary').textContent = state.photos.length + ' photo(s)';

    $('stat-records').textContent = String(rt);
    $('stat-findings').textContent = state.noFindings && !state.findings.length ? '0 (none)' : String(state.findings.length);
    $('stat-interviews').textContent = String(state.interviews.length);
    $('stat-photos').textContent = String(state.photos.length);
  }

  /* ------------------------------------------------------------------ *
   * Persistence: IndexedDB autosave + JSON save/restore
   * ------------------------------------------------------------------ */
  const DB_NAME = 'esaorbit', STORE = 'kv', DRAFT_KEY = 'draft', AUTOSAVE_PREF = 'esaorbit_autosave';
  const PRO_STORE = 'projects';
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE); if (!db.objectStoreNames.contains(PRO_STORE)) db.createObjectStore(PRO_STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGet(key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      tx.onsuccess = () => resolve(tx.result);
      tx.onerror = () => reject(tx.error);
    });
  }
  async function idbSet(key, val) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).put(val, key);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
  }
  async function idbDel(key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).delete(key);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
  }

  let saveTimer = null;
  function scheduleSave() {
    const cb = $('autosave');
    if (!cb || !cb.checked) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 350);
  }
  async function saveDraft() {
    try {
      await idbSet(DRAFT_KEY, { app: 'EsaOrbit', version: APP_VERSION, savedAt: new Date().toISOString(), state: state });
    } catch (e) { /* storage unavailable — stay quiet */ }
  }
  function afterChange() {
    updateIndicators();
    scheduleSave();
  }

  function saveJson() {
    const payload = { app: 'EsaOrbit', version: APP_VERSION, savedAt: new Date().toISOString(), disclaimer: DISCLAIMER, state: state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const name = 'esaorbit-' + slug(state.project.siteName || state.project.address || 'project') + '.json';
    downloadBlob(blob, name);
    toast('Project JSON saved to your downloads (' + name + ')');
  }

  function loadJsonFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || ''));
        const raw = data && data.state ? data.state : (data && data.project ? data : null);
        if (!raw || typeof raw !== 'object' || !raw.project) throw new Error('not an EsaOrbit project');
        state = normalizeState(raw);
        renderAll();
        saveDraft();
        toast('Project restored from ' + file.name);
      } catch (e) {
        toast('Could not load that JSON file — it is not a valid EsaOrbit project backup.', true);
      }
    };
    reader.onerror = () => toast('Could not read that file.', true);
    reader.readAsText(file);
  }

  function clearAll() {
    state = blankState();
    renderAll();
    idbDel(DRAFT_KEY).catch(() => {});
    toast('Draft cleared from this browser.');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ------------------------------------------------------------------ *
   * Sample project
   * ------------------------------------------------------------------ */
  function loadSample() {
    const s = blankState();
    Object.assign(s.project, {
      reportDate: '2026-12-19', purpose: 'acquisition', projectNumber: 'ESA-2026-014',
      siteName: 'Former Riverside Auto Repair', address: '1420 River Rd', city: 'Sacramento', state: 'CA', zip: '95814',
      county: 'Sacramento County', parcel: '006-0210-012', acreage: '0.85', lat: '38.5816', lng: '-121.4944',
      zoning: 'General Commercial (C-2)', currentUse: 'Vacant — former auto repair shop',
      siteDescription: 'One single-story masonry service building with a paved parking area at the front and a fenced equipment yard at the rear. The surrounding area is a mix of commercial uses and a two-lane road to the north.',
      clientName: 'Riverbend Development LLC', clientContact: '(916) 555-0142 · contact@example.com',
      preparerName: 'Alex Morgan', preparerTitle: 'Environmental Scientist', siteVisitDate: '2026-12-15',
      qualifications: 'B.S. Environmental Science; 8 years of Phase I ESA experience in California and Nevada.',
      firm: 'Northline Environmental Consulting', firmAddress: '800 K St, Suite 210, Sacramento, CA 95814',
      contact: '(916) 555-0180 · ep@example.com', reviewerName: 'Jordan Lee', reviewerTitle: 'Senior Environmental Professional',
      certify: true, certifiedDate: '2026-12-19'
    });
    const qa = {
      liens: ['No', ''], specialized: ['No', ''], commonly: ['No', ''], pastUse: ['Yes', 'The site operated as an auto repair shop from the 1970s to 2018.'],
      adjacent: ['No', ''], tanks: ['Yes', 'Two underground storage tanks were reportedly removed in 2011.'], violations: ['No', ''],
      litigation: ['No', ''], priorReports: ['Yes', '2011 tank closure report provided by the owner.'], title: ['No', ''], waste: ['No', ''],
      water: ['No', ''], other: ['No', '']
    };
    s.questionnaire.forEach((q, i) => { const v = qa[QUESTIONNAIRE[i].key]; if (v) { q.answer = v[0]; q.comment = v[1]; } });
    const rv = {
      fedDb: ['Reviewed', '2026-12-10', 'No listed federal sites at or adjacent to the subject property.'],
      stateDb: ['Reviewed', '2026-12-10', 'One leaking UST case (former tanks) closed in 2012.'],
      localDb: ['Reviewed', '2026-12-11', 'No local hazmat permits or complaints on file.'],
      topo: ['Reviewed', '2023', 'Commercial buildings shown; no water bodies on the site.'],
      histTopo: ['Reviewed', '1952, 1980', 'Site shown as undeveloped in 1952 and commercial in 1980.'],
      aerial: ['Reviewed', '1952, 1968, 1985, 2005, 2023', 'Site developed with a service building by 1968; no lagoons or pits visible.'],
      sanborn: ['Not available', '', 'Maps do not cover this address.'],
      cityDir: ['Reviewed', '1975–2018', 'Listed as an auto repair shop from 1975 through 2018.'],
      title: ['Reviewed', '2026-12-08', 'Chain of title shows commercial ownership since 1966; no environmental deed restrictions.'],
      tax: ['Reviewed', '2026-12-08', 'Assessor records show the building constructed in 1966.'],
      permits: ['Reviewed', '2026-12-11', 'Demolition and tank removal permits issued in 2011.'],
      zoning: ['Reviewed', '2026-12-11', 'General Commercial (C-2).'],
      fire: ['Reviewed', '2026-12-12', 'No hazardous materials incidents reported.'],
      oilGas: ['Reviewed', '2026-12-12', 'No oil or gas wells on or near the property.'],
      railroad: ['Reviewed', '2026-12-12', 'No historic railroad right-of-way on the site.'],
      priorEsa: ['Reviewed', '2011', 'Tank closure report documents removal of two 1,000-gallon gasoline tanks.'],
      sitePlans: ['Reviewed', '2011', 'Site plan shows the former tank locations on the east side.'],
      news: ['Not reviewed', '', 'No searchable local archive found.']
    };
    s.records.forEach((r, i) => { const v = rv[RECORDS[i].key]; if (v) { r.status = v[0]; r.date = v[1]; r.summary = v[2]; } });
    const rc = {
      currentUse: ['Observed', 'Vacant service building; fenced tire storage area at the rear.'],
      chemStorage: ['Observed', 'A few plastic containers of automotive fluids in an interior storage room.'],
      ast: ['Not observed', ''], ust: ['Observed', 'Two 1-inch fill ports and a vent pipe remain on the east side of the building.'],
      drums: ['Not observed', ''], petro: ['Observed', 'Minor dark staining near the east bay door; no sheen or odor.'],
      veg: ['Not observed', ''], storm: ['Not observed', ''], wetland: ['Not observed', ''], septic: ['Not observed', ''],
      separator: ['Not observed', ''], pcb: ['Not observed', ''], acm: ['Further assessment', 'Suspected floor and roof materials — outside Phase I scope.'],
      lbp: ['Further assessment', 'Building constructed in 1966 — outside Phase I scope.'], radon: ['Not applicable', 'Narrative note only.'],
      waste: ['Not observed', ''], structures: ['Observed', 'One masonry service building; asphalt parking area.'],
      access: ['Observed', 'Chain-link fence and gate at the rear yard.'], rail: ['Not observed', ''],
      wells: ['Not observed', ''], adjacent: ['Observed', 'Adjacent uses include a retail store (north) and a warehouse (east).'],
      general: ['Not observed', '']
    };
    s.recon.forEach((r, i) => { const v = rc[RECON[i].key]; if (v) { r.status = v[0]; r.notes = v[1]; } });
    s.reconNotes = 'Site visit conducted on 2026-12-15 by Alex Morgan. Weather was clear and dry. All exterior areas were accessible; the interior storage room was inspected from the doorway.';
    s.interviews = [
      { name: 'Maria Ortega', role: 'Current Owner', date: '2026-12-15', contact: '(916) 555-0110', notes: 'Owner since 2008; confirmed auto repair operations since the 1970s and tank removal in 2011.' },
      { name: 'Daniel Kim', role: 'Property Manager', date: '2026-12-16', contact: 'dkim@example.com', notes: 'No reports of spills or complaints during his management period.' }
    ];
    s.findings = [
      { type: 'REC', location: 'East side of the site, near the former service bay', description: 'Two reported former underground storage tank locations and staining observed near the east bay door.', basis: 'Interview with the current owner; 2011 tank closure report; staining noted during site reconnaissance.', impact: 'A release from the former tanks cannot be ruled out from the records reviewed.', recommendation: 'Conduct a limited Phase II ESA soil and groundwater investigation near the former tank locations.' },
      { type: 'De Minimis Condition', location: 'Interior storage room', description: 'Several unlabeled plastic containers of automotive fluids in a storage room.', basis: 'Observed during site reconnaissance.', impact: 'Minor housekeeping issue; no indication of a release.', recommendation: 'Remove and dispose of the containers through a licensed waste hauler.' }
    ];
    s.noFindings = false;
    s.summary = '';
    s.conclusions = 'This DRAFT Phase I ESA identified one recognized environmental condition (REC) associated with the reported former underground storage tanks on the east side of the site. Based on the findings, a limited Phase II ESA is recommended. This draft must be reviewed and signed by a qualified Environmental Professional before reliance.';
    s.dataGaps = [{ description: 'Sanborn fire insurance maps do not cover the site address.', significance: 'Low — site history was otherwise established through aerial photographs and city directories.', resolution: 'No further action; historical use is reasonably understood.' }];
    s.noDataGaps = false;
    s.recommendations = 'Conduct a limited Phase II ESA (soil borings and groundwater samples) in the area of the former tanks, and remove the containers from the storage room.';
    s.nonScope.forEach(n => { n.status = 'Not in scope'; });
    const vapor = s.nonScope.find(n => n.key === 'vapor'); if (vapor) { vapor.status = 'Referenced'; vapor.note = 'Vapor intrusion not assessed; a limited screen is recommended with the Phase II.'; }
    s.nonScopeNotes = 'The client did not request asbestos or lead-based paint surveys.';
    s.photos = [];
    state = s;
    renderAll();
    saveDraft();
    toast('Sample project loaded — explore the tabs, then download the PDF.');
  }

  /* ------------------------------------------------------------------ *
   * Photos
   * ------------------------------------------------------------------ */
  function resizeImage(file, maxW, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, maxW / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ dataUrl: c.toDataURL('image/jpeg', quality), width: w, height: h });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image load failed')); };
      img.src = url;
    });
  }

  async function handlePhotoFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => /^image\//i.test(f.type));
    if (!files.length) return;
    for (const f of files) {
      try {
        const r = await resizeImage(f, 1600, 0.82);
        state.photos.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: f.name, dataUrl: r.dataUrl, width: r.width, height: r.height, caption: '', date: '', direction: '' });
      } catch (e) { toast('Could not read ' + f.name + ' as an image.', true); }
    }
    renderPhotos(); afterChange();
    toast(state.photos.length + ' photo(s) stored locally in this browser.');
  }

  /* ------------------------------------------------------------------ *
   * PDF builder (pdf-lib, Letter 612 x 792)
   * ------------------------------------------------------------------ */
  function pdfSanitize(s) {
    let out = String(s == null ? '' : s).replace(/\r\n?/g, '\n');
    out = out.replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/\u2022/g, '-').replace(/\u2026/g, '...').replace(/\u00a0/g, ' ').replace(/\u2192/g, '->').replace(/\u00d7/g, 'x');
    let r = '';
    for (const ch of out) {
      const c = ch.codePointAt(0);
      if (c === 10) { r += '\n'; continue; }
      if (c >= 32 && c <= 126) { r += ch; continue; }
      if (c >= 0xA0 && c <= 0xFF) { r += ch; continue; }
      if (c === 0x20AC) { r += 'EUR'; continue; }
      if (c === 0x2122) { r += 'TM'; continue; }
      r += '?';
    }
    return r;
  }

  async function buildPdf(stateOverride) {
    const prevState = state;
    if (stateOverride) state = stateOverride;
    try {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.create();
    doc.setTitle('Phase I ESA DRAFT Report - ' + (state.project.siteName || state.project.address || 'Subject Property'));
    doc.setAuthor(state.project.preparerName || 'EsaOrbit user');
    doc.setSubject('DRAFT Phase I ESA report (not environmental engineering advice or ASTM E1527-21 compliance certification)');
    doc.setCreator('EsaOrbit - browser-local report builder');

    const fonts = {
      regular: await doc.embedFont(StandardFonts.Helvetica),
      bold: await doc.embedFont(StandardFonts.HelveticaBold),
      italic: await doc.embedFont(StandardFonts.HelveticaOblique)
    };
    const C = {
      ink: rgb(0.09, 0.12, 0.16), muted: rgb(0.36, 0.40, 0.45), accent: rgb(0.04, 0.45, 0.34),
      line: rgb(0.74, 0.78, 0.82), soft: rgb(0.94, 0.96, 0.97), band: rgb(0.07, 0.42, 0.36),
      warnBg: rgb(1, 0.97, 0.92), warnBorder: rgb(0.86, 0.60, 0.25), warnText: rgb(0.45, 0.22, 0.04), white: rgb(1, 1, 1)
    };
    const PW = 612, PH = 792, M = 54, CW = PW - 2 * M, TOP = PH - 58, BOTTOM = 92;

    function wrap(text, font, size, maxWidth) {
      const lines = [];
      const paras = pdfSanitize(text).split('\n');
      for (const para of paras) {
        const words = para.split(/\s+/).filter(w => w.length);
        if (!words.length) { lines.push(''); continue; }
        let line = '';
        for (const w of words) {
          const test = line ? line + ' ' + w : w;
          if (font.widthOfTextAtSize(test, size) <= maxWidth) { line = test; }
          else {
            if (line) lines.push(line);
            if (font.widthOfTextAtSize(w, size) > maxWidth) {
              let chunk = '';
              for (const ch of w) {
                if (font.widthOfTextAtSize(chunk + ch, size) > maxWidth) { lines.push(chunk); chunk = ch; } else chunk += ch;
              }
              line = chunk;
            } else line = w;
          }
        }
        if (line) lines.push(line);
      }
      if (!lines.length) lines.push('');
      return lines;
    }

    /* ---- pages ---- */
    const pages = [];
    let page = null, cursor = TOP;
    let tocPage = null;

    function newPage() {
      page = doc.addPage([PW, PH]);
      pages.push(page);
      cursor = TOP;
      return page;
    }
    function ensure(h) { if (!page || cursor - h < BOTTOM) newPage(); }

    function drawLineText(p, str, x, y, font, size, color) { p.drawText(pdfSanitize(str), { x, y, size, font, color }); }

    function textBlock(str, opts) {
      const o = opts || {};
      const size = o.size || 10, font = o.font || fonts.regular, color = o.color || C.ink;
      const lh = o.lineH || size * 1.35, width = o.width || CW, x = o.x != null ? o.x : M;
      const gap = o.gapAfter != null ? o.gapAfter : 6;
      const lines = wrap(str, font, size, width);
      for (const line of lines) {
        ensure(lh);
        cursor -= lh;
        if (line) drawLineText(page, line, x, cursor + (lh - size) * 0.55, font, size, color);
      }
      cursor -= gap;
    }

    function heading(text, level) {
      const lvl = level || 1;
      if (lvl === 1) {
        if (page && cursor < BOTTOM + 150) newPage();
        else ensure(60);
        cursor -= 6;
        page.drawRectangle({ x: M, y: cursor - 16, width: 4, height: 18, color: C.accent });
        drawLineText(page, text, M + 12, cursor - 12, fonts.bold, 15, C.ink);
        cursor -= 24;
        page.drawLine({ start: { x: M, y: cursor }, end: { x: M + CW, y: cursor }, thickness: 1, color: C.line });
        cursor -= 14;
      } else if (lvl === 2) {
        ensure(34);
        cursor -= 4;
        drawLineText(page, text, M, cursor - 10, fonts.bold, 11.5, C.accent);
        cursor -= 19;
      } else {
        ensure(28);
        cursor -= 2;
        drawLineText(page, text, M, cursor - 9, fonts.bold, 9.5, C.ink);
        cursor -= 16;
      }
    }

    function drawRowUnits(cellsLines, rowH, size, lh, padY, padX, isHeader) {
      const cols = drawRowUnits.cols;
      let x = M;
      for (let i = 0; i < cols.length; i++) {
        const w = cols[i].width;
        if (isHeader) page.drawRectangle({ x, y: cursor - rowH, width: w, height: rowH, color: C.soft });
        page.drawRectangle({ x, y: cursor - rowH, width: w, height: rowH, borderColor: C.line, borderWidth: 0.5 });
        const lines = cellsLines[i] || [];
        for (let k = 0; k < lines.length; k++) {
          const yBase = cursor - padY - k * lh - size;
          if (lines[k]) drawLineText(page, lines[k], x + padX, yBase, isHeader ? fonts.bold : fonts.regular, size, C.ink);
        }
        x += w;
      }
      cursor -= rowH;
    }

    function drawTable(cols, rows, opts) {
      const o = opts || {};
      const size = o.size || 8.5, lh = size * 1.3, padX = 4, padY = 4;
      drawRowUnits.cols = cols;
      const maxFit = Math.max(1, Math.floor((TOP - BOTTOM - padY * 2) / lh));

      function header() {
        const lines = cols.map(c => wrap(c.label, fonts.bold, size, c.width - padX * 2));
        const h = Math.max.apply(null, lines.map(l => l.length).concat([1])) * lh + padY * 2;
        ensure(h);
        drawRowUnits(lines, h, size, lh, padY, padX, true);
      }
      header();
      for (const row of rows) {
        const cells = cols.map((c, i) => {
          const v = row[i];
          const txt = (v == null || v === '') ? (o.empty || '-') : String(v);
          return wrap(txt, fonts.regular, size, c.width - padX * 2);
        });
        let remaining = Math.max.apply(null, cells.map(l => l.length).concat([1]));
        while (remaining > 0) {
          const chunk = Math.min(remaining, maxFit);
          const rowH = chunk * lh + padY * 2;
          if (cursor - rowH < BOTTOM) { newPage(); header(); }
          const chunkCells = cells.map(l => l.slice(0, chunk));
          drawRowUnits(chunkCells, rowH, size, lh, padY, padX, false);
          for (const l of cells) l.splice(0, chunk);
          remaining = Math.max.apply(null, cells.map(l => l.length).concat([0]));
          if (remaining > 0) { newPage(); header(); }
        }
      }
      cursor -= 8;
    }

    /* ---- helper: boxed paragraph at absolute position on a given page ---- */
    function boxed(p, x, top, w, text, opts) {
      const o = opts || {};
      const size = o.size || 8.5, font = o.font || fonts.regular, lh = o.lineH || size * 1.38, pad = o.pad || 8;
      const lines = wrap(text, font, size, w - pad * 2);
      const h = lines.length * lh + pad * 2;
      if (o.bg) p.drawRectangle({ x, y: top - h, width: w, height: h, color: o.bg });
      if (o.border) p.drawRectangle({ x, y: top - h, width: w, height: h, borderColor: o.border, borderWidth: 0.8 });
      for (let i = 0; i < lines.length; i++) {
        drawLineText(p, lines[i], x + pad, top - pad - i * lh - size, font, size, o.color || C.ink);
      }
      return h;
    }

    /* ================= COVER PAGE ================= */
    const cover = doc.addPage([PW, PH]);
    cover.drawRectangle({ x: 0, y: PH - 16, width: PW, height: 16, color: C.band });
    cover.drawRectangle({ x: 0, y: 0, width: PW, height: 8, color: C.band });
    drawLineText(cover, 'EsaOrbit', M, PH - 44, fonts.bold, 11, C.accent);
    const draftW = fonts.bold.widthOfTextAtSize('DRAFT REPORT', 9) + 16;
    cover.drawRectangle({ x: PW - M - draftW, y: PH - 52, width: draftW, height: 18, color: C.warnBg, borderColor: C.warnBorder, borderWidth: 0.8 });
    drawLineText(cover, 'DRAFT REPORT', PW - M - draftW + 8, PH - 46, fonts.bold, 9, C.warnText);

    // Pro: custom company logo on the report cover page
    const _brandLogo = await embedBrandImage(doc, activeBrand().logo);
    if (_brandLogo) {
      const _lsc = Math.min(120 / (_brandLogo.width || 200), 30 / (_brandLogo.height || 60));
      const _lw = (_brandLogo.width || 200) * _lsc, _lh = (_brandLogo.height || 60) * _lsc;
      cover.drawImage(_brandLogo, { x: PW - M - draftW - 12 - _lw, y: PH - 28 - _lh, width: _lw, height: _lh });
    }

    let cy = PH - 130;
    const tLines = wrap('PHASE I ENVIRONMENTAL SITE ASSESSMENT', fonts.bold, 23, CW);
    for (const l of tLines) { drawLineText(cover, l, M, cy, fonts.bold, 23, C.ink); cy -= 28; }
    cy -= 4;
    drawLineText(cover, 'DRAFT REPORT', M, cy, fonts.bold, 16, C.accent);
    cy -= 34;
    cover.drawLine({ start: { x: M, y: cy + 8 }, end: { x: M + CW, y: cy + 8 }, thickness: 1.2, color: C.line });
    cy -= 14;

    const p = state.project;
    const siteLabel = p.siteName || p.address || 'Subject Property';
    let siteLines = wrap(siteLabel, fonts.bold, 16, CW);
    for (const l of siteLines) { drawLineText(cover, l, M, cy, fonts.bold, 16, C.ink); cy -= 21; }
    const addr = [p.address, [p.city, p.state].filter(Boolean).join(', '), p.zip].filter(x => x && x.trim()).join(', ');
    if (addr) { for (const l of wrap(addr, fonts.regular, 11, CW)) { drawLineText(cover, l, M, cy, fonts.regular, 11, C.muted); cy -= 15; } }
    cy -= 24;

    const meta = [
      ['Report date', p.reportDate ? fmtDate(p.reportDate) : ''],
      ['Project number', p.projectNumber],
      ['Purpose', PURPOSE_LABELS[p.purpose] || p.purpose || ''],
      ['Client', p.clientName],
      ['Prepared by', [p.preparerName, p.preparerTitle].filter(Boolean).join(', ')],
      ['Firm', p.firm],
      ['Site visit date', p.siteVisitDate ? fmtDate(p.siteVisitDate) : ''],
      ['Parcel / APN', p.parcel]
    ];
    for (const [k, v] of meta) {
      if (!v) continue;
      drawLineText(cover, k + ':', M, cy, fonts.bold, 9.5, C.accent);
      const vl = wrap(v, fonts.regular, 9.5, CW - 110);
      for (let i = 0; i < vl.length; i++) {
        drawLineText(cover, vl[i], M + 110, cy, fonts.regular, 9.5, C.ink);
        cy -= 14;
      }
      cy -= 2;
    }

    // disclaimer box pinned near the bottom of the cover
    const discLines = wrap(DISCLAIMER, fonts.regular, 8.5, CW - 20);
    const discH = discLines.length * 11.5 + 18;
    let by = 205;
    const dh = boxed(cover, M, by, CW, DISCLAIMER, { size: 8.5, bg: C.warnBg, border: C.warnBorder, color: C.warnText, pad: 9 });
    boxed(cover, M, by - dh - 8, CW, ASTM_NOTICE, { size: 7.5, color: C.muted, pad: 0 });
    boxed(cover, M, by - dh - 8 - 36, CW, LOCAL_NOTE, { size: 7.5, color: C.muted, pad: 0 });

    /* ================= TOC PAGE (filled after content) ================= */
    tocPage = doc.addPage([PW, PH]);
    pages.push(cover);
    pages.push(tocPage);

    /* ================= CONTENT ================= */
    page = null;
    const tocEntries = [];
    function startSection(num, title) {
      if (num === 'A' && page) newPage();
      if (!page) newPage();
      heading(level1Label(num, title), 1);
      tocEntries.push({ num, title, page: pages.length });
    }
    function level1Label(num, title) { return num === 'A' ? title : (num + '. ' + title); }

    /* ---------- 1. Executive Summary ---------- */
    startSection('1', 'Executive Summary');
    const findingsSummary = summariseFindings();
    if (state.summary && state.summary.trim()) {
      textBlock(state.summary);
    } else {
      const who = p.firm || 'The preparer';
      const purposeTxt = PURPOSE_LABELS[p.purpose] ? PURPOSE_LABELS[p.purpose].toLowerCase() : 'proposed transaction';
      textBlock(who + ' prepared this DRAFT Phase I Environmental Site Assessment for ' + (p.clientName || 'the client') + ' in connection with the ' + purposeTxt + ' of the subject property at ' + ([p.address, [p.city, p.state].filter(Boolean).join(', '), p.zip].filter(x => x && x.trim()).join(', ') || 'the project site') + '.');
      textBlock('The assessment is organized around the ASTM E1527-21 framework. It is a DRAFT report prepared with EsaOrbit and must be reviewed, edited and signed by a qualified Environmental Professional before any reliance.');
      textBlock('Records review: ' + reviewedCount() + ' of ' + RECORDS.length + ' listed sources were recorded as reviewed (' + coreReviewedCount() + ' of 6 core sources). User questionnaire: ' + answeredCount() + ' of ' + QUESTIONNAIRE.length + ' questions answered. Site reconnaissance: ' + reconStatusedCount() + ' of ' + RECON.length + ' checklist items given a status. Interviews: ' + state.interviews.length + '.');
      if (state.noFindings && !state.findings.length) {
        textBlock('Findings: the Environmental Professional identified no recognized environmental conditions (RECs), controlled RECs (CRECs), historical RECs (HRECs), or de minimis conditions in this draft.');
      } else if (state.findings.length) {
        textBlock('Findings identified in this draft: ' + findingsSummary.counts + '.');
        for (let i = 0; i < state.findings.length; i++) {
          const f = state.findings[i];
          textBlock((i + 1) + '. ' + (f.type || 'REC') + (f.location ? ' - ' + f.location : '') + (f.description ? ': ' + f.description : ''), { size: 9.5, x: M + 10, width: CW - 10, gapAfter: 2 });
        }
        cursor -= 4;
      } else {
        textBlock('Findings: no findings have been entered in this draft yet.');
      }
      if (state.noDataGaps) textBlock('Data gaps: no significant data gaps were identified.');
      else if (state.dataGaps.length) textBlock('Data gaps: ' + state.dataGaps.length + ' data gap(s) recorded (see Section 8).');
      else textBlock('Data gaps: not yet addressed in this draft.');
      if (state.conclusions && state.conclusions.trim()) {
        heading('Conclusions (excerpt)', 3);
        const c = state.conclusions.trim();
        textBlock(c.length > 900 ? c.slice(0, 900) + '...' : c);
      }
      if (state.recommendations && state.recommendations.trim()) {
        heading('Recommendations (excerpt)', 3);
        const rtext = state.recommendations.trim();
        textBlock(rtext.length > 600 ? rtext.slice(0, 600) + '...' : rtext);
      }
      textBlock('(This executive summary was generated automatically from the entries in this draft; type a custom summary in tab 7 to replace it.)', { size: 8, font: fonts.italic, color: C.muted });
    }
    heading('Key details', 2);
    const keyRows = [
      ['Report date', p.reportDate ? fmtDate(p.reportDate) : ''],
      ['Purpose', PURPOSE_LABELS[p.purpose] || p.purpose || ''],
      ['Client', p.clientName],
      ['Site', [p.siteName, p.address].filter(Boolean).join(' — ')],
      ['Parcel / APN', p.parcel],
      ['Environmental Professional', [p.preparerName, p.preparerTitle].filter(Boolean).join(', ')],
      ['Site visit date', p.siteVisitDate ? fmtDate(p.siteVisitDate) : '']
    ].filter(r => r[1]);
    if (keyRows.length) drawTable([{ label: 'Item', width: 150 }, { label: 'Detail', width: CW - 150 }], keyRows);
    else textBlock('No project details entered yet.', { font: fonts.italic, color: C.muted });

    /* ---------- 2. Project and Site Overview ---------- */
    startSection('2', 'Project and Site Overview');
    const coord = (p.lat || p.lng) ? [p.lat, p.lng].filter(Boolean).join(', ') : '';
    const projRows = [
      ['Report date', p.reportDate ? fmtDate(p.reportDate) : ''],
      ['Purpose of the report', PURPOSE_LABELS[p.purpose] || p.purpose || ''],
      ['Project number', p.projectNumber],
      ['Client', p.clientName],
      ['Client contact', p.clientContact],
      ['Site name', p.siteName],
      ['Street address', p.address],
      ['City / State / ZIP', [p.city, p.state].filter(Boolean).join(', ') + (p.zip ? ' ' + p.zip : '')],
      ['County', p.county],
      ['Parcel / APN', p.parcel],
      ['Site area (acres)', p.acreage],
      ['Coordinates (lat, lng)', coord],
      ['Zoning / land use', p.zoning],
      ['Current use / occupants', p.currentUse],
      ['Site description', p.siteDescription],
      ['Site visit date', p.siteVisitDate ? fmtDate(p.siteVisitDate) : ''],
      ['Environmental Professional', [p.preparerName, p.preparerTitle].filter(Boolean).join(', ')],
      ['EP qualifications', p.qualifications],
      ['Firm', p.firm],
      ['Firm address', p.firmAddress],
      ['Contact', p.contact],
      ['Reviewer', [p.reviewerName, p.reviewerTitle].filter(Boolean).join(', ')]
    ].filter(r => r[1] && String(r[1]).trim());
    if (projRows.length) drawTable([{ label: 'Field', width: 150 }, { label: 'Detail', width: CW - 150 }], projRows);
    else textBlock('No project or site details have been entered yet.', { font: fonts.italic, color: C.muted });

    /* ---------- 3. User Questionnaire ---------- */
    startSection('3', 'User Questionnaire');
    textBlock('The user (client or prospective purchaser, or their representative) was asked the following questions. Answers are recorded below; comments are the user\'s own statements and have not been independently verified.');
    drawTable(
      [{ label: '#', width: 22 }, { label: 'Question', width: 250 }, { label: 'Answer', width: 68 }, { label: 'Comments', width: CW - 340 }],
      state.questionnaire.map((row, i) => [String(i + 1), QUESTIONNAIRE[i].q, row.answer || 'Not provided', row.comment])
    );

    /* ---------- 4. Historical Records Review ---------- */
    startSection('4', 'Historical Records Review');
    textBlock('The following record sources were considered for the subject property. Status, date / edition and a summary of what the record showed are recorded for each source. Records that were not available or not reviewed may constitute data gaps (see Section 8).');
    textBlock('Core sources reviewed: ' + coreReviewedCount() + ' of 6 (federal database report, USGS topographic map, aerial photographs, Sanborn maps, city directories, title records). Total sources marked reviewed: ' + reviewedCount() + ' of ' + RECORDS.length + '.', { size: 9, color: C.muted });
    drawTable(
      [{ label: 'Record source', width: 142 }, { label: 'Status', width: 78 }, { label: 'Date / edition', width: 66 }, { label: 'Summary', width: CW - 286 }],
      state.records.map((row, i) => [RECORDS[i].label, row.status || '-', row.date, row.summary])
    );

    /* ---------- 5. Site Reconnaissance ---------- */
    startSection('5', 'Site Reconnaissance');
    const rc = { Observed: 0, 'Not observed': 0, 'Not applicable': 0, 'Further assessment': 0 };
    state.recon.forEach(r => { if (r.status && rc[r.status] != null) rc[r.status]++; });
    textBlock('Site visit date: ' + (p.siteVisitDate ? fmtDate(p.siteVisitDate) : 'not recorded') + '. Status counts — Observed: ' + rc.Observed + '; Not observed: ' + rc['Not observed'] + '; Not applicable: ' + rc['Not applicable'] + '; Further assessment: ' + rc['Further assessment'] + '.');
    drawTable(
      [{ label: 'Observation item', width: 190 }, { label: 'Status', width: 82 }, { label: 'Notes', width: CW - 272 }],
      state.recon.map((row, i) => [RECON[i].label, row.status || '-', row.notes])
    );
    heading('General observations and limitations', 2);
    textBlock(state.reconNotes && state.reconNotes.trim() ? state.reconNotes : 'No general observations recorded.', state.reconNotes && state.reconNotes.trim() ? {} : { font: fonts.italic, color: C.muted });

    /* ---------- 6. Interviews ---------- */
    startSection('6', 'Interviews');
    if (!state.interviews.length) {
      textBlock('No interviews were recorded in this draft.', { font: fonts.italic, color: C.muted });
    } else {
      textBlock('The following people were interviewed during preparation of this draft. Statements are summarized as reported and were not independently verified.');
      drawTable(
        [{ label: 'Name', width: 90 }, { label: 'Role', width: 82 }, { label: 'Date', width: 58 }, { label: 'Contact', width: 100 }, { label: 'Topics / notes', width: CW - 330 }],
        state.interviews.map(it => [it.name, it.role, it.date ? fmtDate(it.date) : '', it.contact, it.notes])
      );
    }

    /* ---------- 7. Findings and Opinions ---------- */
    startSection('7', 'Findings and Opinions');
    textBlock('Findings are classified as a recognized environmental condition (REC), controlled recognized environmental condition (CREC), historical recognized environmental condition (HREC), or de minimis condition. Classification is the Environmental Professional\'s judgment and is made in the context of the ASTM E1527-21 framework and 40 CFR Part 312.');
    const fs = summariseFindings();
    textBlock('Summary: ' + (state.noFindings && !state.findings.length ? 'no RECs, CRECs, HRECs, or de minimis conditions identified.' : (fs.counts || 'no findings entered.')));
    if (state.noFindings && !state.findings.length) {
      textBlock('No recognized environmental conditions (RECs), controlled RECs (CRECs), historical RECs (HRECs), or de minimis conditions were identified in this draft.');
    } else if (state.findings.length) {
      for (let i = 0; i < state.findings.length; i++) {
        const f = state.findings[i];
        heading('Finding ' + (i + 1) + ' — ' + (f.type || 'REC'), 2);
        drawTable(
          [{ label: 'Field', width: 96 }, { label: 'Detail', width: CW - 96 }],
          [
            ['Type', f.type || 'REC'],
            ['Location / area', f.location],
            ['Description', f.description],
            ['Basis / evidence', f.basis],
            ['Impact / opinion', f.impact],
            ['Recommendation', f.recommendation]
          ]
        );
      }
      if (state.noFindings) textBlock('The "no findings" statement was also checked in the builder — confirm the findings above are consistent.', { size: 8, font: fonts.italic, color: C.muted });
    } else {
      textBlock('No findings have been entered in this draft yet.', { font: fonts.italic, color: C.muted });
    }

    /* ---------- 8. Conclusions and Data Gaps ---------- */
    startSection('8', 'Conclusions and Data Gaps');
    heading('Conclusions', 2);
    textBlock(state.conclusions && state.conclusions.trim() ? state.conclusions : 'No conclusions entered.', state.conclusions && state.conclusions.trim() ? {} : { font: fonts.italic, color: C.muted });
    heading('Data gaps', 2);
    if (state.noDataGaps) {
      textBlock('No significant data gaps were identified in this draft.');
    } else if (state.dataGaps.length) {
      textBlock('The following data gaps were identified during preparation of this draft:');
      drawTable(
        [{ label: 'Description', width: 220 }, { label: 'Significance', width: 140 }, { label: 'Resolution', width: CW - 360 }],
        state.dataGaps.map(g => [g.description, g.significance, g.resolution])
      );
    } else {
      textBlock('No data gaps have been recorded in this draft yet.', { font: fonts.italic, color: C.muted });
    }
    heading('Recommendations', 2);
    textBlock(state.recommendations && state.recommendations.trim() ? state.recommendations : 'No recommendations entered.', state.recommendations && state.recommendations.trim() ? {} : { font: fonts.italic, color: C.muted });

    /* ---------- 9. Non-Scope Considerations ---------- */
    startSection('9', 'Non-Scope Considerations');
    textBlock('The following items are considered non-scope for this assessment unless marked otherwise below. They were not evaluated as part of this DRAFT Phase I ESA.');
    drawTable(
      [{ label: 'Consideration', width: 200 }, { label: 'Status', width: 80 }, { label: 'Note', width: CW - 280 }],
      state.nonScope.map((row, i) => [NONSCOPE[i].label, row.status || '-', row.note])
    );
    heading('Non-scope notes', 2);
    textBlock(state.nonScopeNotes && state.nonScopeNotes.trim() ? state.nonScopeNotes : 'No additional non-scope notes.', state.nonScopeNotes && state.nonScopeNotes.trim() ? {} : { font: fonts.italic, color: C.muted });

    /* ---------- 10. EP Certification and Signatures ---------- */
    startSection('10', 'Environmental Professional Certification and Signatures');
    textBlock('40 CFR 312.21(d) requires the Environmental Professional to declare that, to the best of their professional knowledge and belief, they meet the definition of Environmental Professional in 40 CFR 312.10 and have the specific qualifications based on education, training, and experience to assess a property of the nature, history, and setting of the subject property.');
    boxed(page && (cursor - 70 < BOTTOM) ? (newPage(), page) : page, M, cursor, CW,
      'CERTIFICATION (DRAFT — TO BE CONFIRMED AND SIGNED BY THE ENVIRONMENTAL PROFESSIONAL): To the best of my professional knowledge and belief, I meet the definition of Environmental Professional as defined in 40 CFR 312.10 and have the specific qualifications based on education, training, and experience to assess a property of the nature, history, and setting of the subject property.',
      { size: 8.5, font: fonts.regular, bg: C.soft, border: C.line, pad: 8 });
    // compute height for cursor: boxed() drew without moving cursor, so measure:
    {
      const bl = wrap('CERTIFICATION (DRAFT — TO BE CONFIRMED AND SIGNED BY THE ENVIRONMENTAL PROFESSIONAL): To the best of my professional knowledge and belief, I meet the definition of Environmental Professional as defined in 40 CFR 312.10 and have the specific qualifications based on education, training, and experience to assess a property of the nature, history, and setting of the subject property.', fonts.regular, 8.5, CW - 16);
      cursor -= (bl.length * 8.5 * 1.38 + 16 + 8);
    }
    cursor -= 14;
    const certLines = [
      ['EP certification checkbox', p.certify ? '[X] Confirmed — the Environmental Professional has reviewed this draft' : '[ ] Not yet confirmed'],
      ['Certification date', p.certifiedDate ? fmtDate(p.certifiedDate) : '(not entered)'],
      ['Environmental Professional', p.preparerName || '(name)'],
      ['Title', p.preparerTitle || ''],
      ['Qualifications', p.qualifications || ''],
      ['Firm', [p.firm, p.firmAddress].filter(Boolean).join(' — ')],
      ['Contact', p.contact || '']
    ].filter(r => r[1] || r[0] === 'EP certification checkbox');
    drawTable([{ label: 'Field', width: 150 }, { label: 'Detail', width: CW - 150 }], certLines);

    cursor -= 10;
    ensure(120);
    drawLineText(page, 'SIGNATURES', M, cursor - 10, fonts.bold, 10, C.accent);
    cursor -= 24;
    const sigRows = [
      ['Environmental Professional signature', '____________________________________', 'Date: ______________'],
      ['Reviewer signature', '____________________________________', 'Date: ______________'],
      ['Client acknowledgment', '____________________________________', 'Date: ______________']
    ];
    for (const [label, line, date] of sigRows) {
      ensure(34);
      drawLineText(page, label, M, cursor - 9, fonts.regular, 8.5, C.muted);
      drawLineText(page, line, M, cursor - 24, fonts.regular, 10, C.ink);
      drawLineText(page, date, M + 340, cursor - 24, fonts.regular, 10, C.ink);
      cursor -= 38;
    }
    cursor -= 8;
    boxed(page && (cursor - 60 < BOTTOM) ? (newPage(), page) : page, M, cursor, CW, DISCLAIMER, { size: 8.5, bg: C.warnBg, border: C.warnBorder, color: C.warnText, pad: 8 });
    {
      const dl = wrap(DISCLAIMER, fonts.regular, 8.5, CW - 16);
      cursor -= (dl.length * 8.5 * 1.38 + 16 + 6);
    }

    /* ---------- Appendix A — Site Photographs ---------- */
    startSection('A', 'Appendix A — Site Photographs');
    if (!state.photos.length) {
      textBlock('No site photographs were attached to this draft.', { font: fonts.italic, color: C.muted });
    } else {
      textBlock(state.photos.length + ' site photograph(s) attached. Photographs are placed up to two per page with caption, date and direction.');
      for (let i = 0; i < state.photos.length; i++) {
        const ph = state.photos[i];
        const blockH = 290;
        if (cursor - blockH < BOTTOM) newPage();
        // heading on continuation pages
        if (i > 0 && cursor >= TOP - 1) {
          drawLineText(page, 'Appendix A — Site Photographs (continued)', M, cursor - 10, fonts.bold, 9, C.accent);
          cursor -= 20;
        }
        // decode data URL
        try {
          const b64 = ph.dataUrl.split(',')[1] || '';
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
          let img = null;
          if (ph.dataUrl.indexOf('image/png') === 0) img = await doc.embedPng(bytes);
          else img = await doc.embedJpg(bytes);
          const boxW = CW, boxH = 220;
          const scale = Math.min(boxW / img.width, boxH / img.height);
          const dw = img.width * scale, dh2 = img.height * scale;
          const ix = M + (boxW - dw) / 2;
          const iyTop = cursor;
          page.drawRectangle({ x: M, y: iyTop - boxH, width: boxW, height: boxH, borderColor: C.line, borderWidth: 0.5 });
          page.drawImage(img, { x: ix, y: iyTop - (boxH + dh2) / 2, width: dw, height: dh2 });
          cursor = iyTop - boxH - 14;
          const cap = 'Photo ' + (i + 1) + (ph.caption ? ' — ' + ph.caption : '');
          for (const l of wrap(cap, fonts.bold, 9.5, CW)) { ensure(14); cursor -= 13; drawLineText(page, l, M, cursor + 2, fonts.bold, 9.5, C.ink); }
          const meta2 = ['Date: ' + (ph.date ? fmtDate(ph.date) : 'not recorded'), 'Direction: ' + (ph.direction || 'not recorded'), 'File: ' + (ph.name || 'photo')].join('  |  ');
          for (const l of wrap(meta2, fonts.regular, 8, CW)) { ensure(12); cursor -= 11; drawLineText(page, l, M, cursor + 1, fonts.regular, 8, C.muted); }
          cursor -= 18;
        } catch (e) {
          textBlock('Photo ' + (i + 1) + ': could not embed this image.', { size: 8, color: C.muted });
        }
      }
    }

    /* ================= TOC (draw into tocPage) ================= */
    {
      const t = tocPage;
      let ty = PH - 78;
      t.drawRectangle({ x: M, y: ty - 4, width: 4, height: 20, color: C.accent });
      drawLineText(t, 'Table of Contents', M + 12, ty, fonts.bold, 17, C.ink);
      ty -= 14;
      t.drawLine({ start: { x: M, y: ty }, end: { x: M + CW, y: ty }, thickness: 1, color: C.line });
      ty -= 30;
      for (const e of tocEntries) {
        const label = level1Label(e.num, e.title);
        drawLineText(t, label, M, ty, fonts.regular, 10.5, C.ink);
        const numStr = String(e.page);
        const w = fonts.bold.widthOfTextAtSize(numStr, 10.5);
        drawLineText(t, numStr, M + CW - w, ty, fonts.bold, 10.5, C.ink);
        const lw = fonts.regular.widthOfTextAtSize(pdfSanitize(label), 10.5);
        const dotStart = M + lw + 8, dotEnd = M + CW - w - 8;
        if (dotEnd > dotStart) {
          let dots = '';
          const dotW = fonts.regular.widthOfTextAtSize('.', 10.5);
          const n = Math.floor((dotEnd - dotStart) / (dotW + 1.5));
          for (let k = 0; k < n; k++) dots += '.';
          drawLineText(t, dots, dotStart, ty, fonts.regular, 10.5, C.muted);
        }
        ty -= 24;
      }
      ty -= 6;
      boxed(t, M, ty, CW, 'This document is a DRAFT report generated with EsaOrbit. ' + DISCLAIMER, { size: 8, bg: C.warnBg, border: C.warnBorder, color: C.warnText, pad: 8 });
      boxed(t, M, ty - 52, CW, ASTM_NOTICE, { size: 7.5, color: C.muted, pad: 0 });
    }

    /* ================= HEADERS + FOOTERS (all pages) ================= */
    const totalPages = doc.getPageCount();
    const shortTitle = 'Phase I ESA — DRAFT Report — ' + pdfSanitize(p.siteName || p.address || 'Subject Property');
    const footLines = wrap(DISCLAIMER, fonts.regular, 6.6, CW - 64);
    for (let i = 0; i < totalPages; i++) {
      const pg = doc.getPage(i);
      if (i >= 2) {
        // header
        let ht = shortTitle;
        const maxW = CW - 40;
        while (fonts.regular.widthOfTextAtSize(ht, 7.5) > maxW && ht.length > 4) ht = ht.slice(0, -2);
        if (ht !== shortTitle) ht += '...';
        drawLineText(pg, ht, M, PH - 34, fonts.regular, 7.5, C.muted);
        const dr = 'DRAFT';
        const dw = fonts.bold.widthOfTextAtSize(dr, 7.5);
        drawLineText(pg, dr, M + CW - dw, PH - 34, fonts.bold, 7.5, C.accent);
        pg.drawLine({ start: { x: M, y: PH - 42 }, end: { x: M + CW, y: PH - 42 }, thickness: 0.5, color: C.line });
      }
      // footer
      pg.drawLine({ start: { x: M, y: 76 }, end: { x: M + CW, y: 76 }, thickness: 0.5, color: C.line });
      for (let k = 0; k < footLines.length; k++) {
        drawLineText(pg, footLines[k], M, 68 - k * 8.2, fonts.regular, 6.6, C.muted);
      }
      const pnum = 'Page ' + (i + 1) + ' of ' + totalPages;
      const pw = fonts.regular.widthOfTextAtSize(pnum, 7.5);
      drawLineText(pg, pnum, M + CW - pw, 32, fonts.regular, 7.5, C.muted);
    }

    return await doc.save();
    } finally { state = prevState; }
  }

  function summariseFindings() {
    const counts = {};
    for (const f of state.findings) { const t = f.type || 'REC'; counts[t] = (counts[t] || 0) + 1; }
    const order = ['REC', 'CREC', 'HREC', 'De Minimis Condition', 'Other'];
    const parts = [];
    for (const k of order) if (counts[k]) parts.push(k + ': ' + counts[k]);
    for (const k of Object.keys(counts)) if (order.indexOf(k) < 0) parts.push(k + ': ' + counts[k]);
    return { counts: parts.join('; '), by: counts };
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return iso;
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return months[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1];
  }

  async function downloadPdf() {
    const btn = $('download-pdf');
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = 'Building PDF…';
    try {
      const bytes = await buildPdf();
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'esaorbit-phase1-esa-DRAFT.pdf');
      track('pdf_export', { kind: 'esa_report', pro: isPro() });
      toast('DRAFT report PDF downloaded (built in your browser).');
    } catch (e) {
      toast('Could not build the PDF: ' + (e && e.message ? e.message : 'unknown error'), true);
    } finally {
      btn.disabled = false; btn.textContent = old;
    }
  }

  /* ------------------------------------------------------------------ *
   * Pro: project library, company logo, DOCX export, batch ZIP
   * ------------------------------------------------------------------ */
  const PRO_LIMIT = 1;
  const PRO_BRAND_KEY = 'esaorbit_brand_v1';
  function isPro() { return !!(window.EsaPro && window.EsaPro.isActive()); }
  function track(name, params) {
    try { if (typeof window.rltTrack === 'function') window.rltTrack(name, params || {}); } catch (e) {}
  }
  function gate(feature, message) {
    track('pro_gate_click', { feature: feature });
    toast(message || 'This is a Pro feature. Activate a license to use it.', true);
    if (window.EsaPro) window.EsaPro.openModal();
  }
  function readBrand() {
    try {
      const raw = localStorage.getItem(PRO_BRAND_KEY);
      const b = raw ? JSON.parse(raw) : null;
      return b && typeof b === 'object' ? { logo: typeof b.logo === 'string' ? b.logo : '' } : { logo: '' };
    } catch (e) { return { logo: '' }; }
  }
  function activeBrand() { return isPro() ? readBrand() : { logo: '' }; }
  function writeBrand(b) { try { localStorage.setItem(PRO_BRAND_KEY, JSON.stringify(b)); return true; } catch (e) { return false; } }

  async function embedBrandImage(doc, dataUrl) {
    if (!dataUrl) return null;
    const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl);
    if (!m) return null;
    try {
      const bin = atob(m[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return m[1].toLowerCase() === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    } catch (e) { return null; }
  }


  /* local ZIP writer (Store / Deflate-raw via CompressionStream) */
  var CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    CRC_TABLE = table;
    return table;
  }
  function crc32(bytes) {
    var table = crcTable();
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function dosDateTime(d) {
    var time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((Math.floor(d.getSeconds() / 2)) & 31);
    var date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    return { time: time, date: date };
  }
  async function deflateRaw(bytes) {
    if (typeof CompressionStream === "undefined" || typeof Response === "undefined") return null;
    try {
      var stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (e) { return null; }
  }
  async function buildZip(entries) {
    var encoder = new TextEncoder();
    var stamp = dosDateTime(new Date());
    var parts = [], central = [], offset = 0;
    for (var i = 0; i < entries.length; i++) {
      var nameBytes = encoder.encode(entries[i].name);
      var raw = entries[i].data instanceof Uint8Array ? entries[i].data : new Uint8Array(entries[i].data);
      var crc = crc32(raw);
      var method = 0, payload = raw;
      if (raw.length > 512) {
        var deflated = await deflateRaw(raw);
        if (deflated && deflated.length < raw.length) { method = 8; payload = deflated; }
      }
      var local = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, method, true); lv.setUint16(10, stamp.time, true); lv.setUint16(12, stamp.date, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, payload.length, true); lv.setUint32(22, raw.length, true);
      lv.setUint16(26, nameBytes.length, true); lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      parts.push(local, payload);
      var cd = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, method, true); cv.setUint16(12, stamp.time, true); cv.setUint16(14, stamp.date, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, payload.length, true); cv.setUint32(24, raw.length, true);
      cv.setUint16(28, nameBytes.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      central.push(cd);
      offset += local.length + payload.length;
    }
    var centralSize = 0;
    for (var j = 0; j < central.length; j++) centralSize += central[j].length;
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    var total = offset + centralSize + eocd.length;
    var out = new Uint8Array(total), pos = 0;
    for (var a = 0; a < parts.length; a++) { out.set(parts[a], pos); pos += parts[a].length; }
    for (var b = 0; b < central.length; b++) { out.set(central[b], pos); pos += central[b].length; }
    out.set(eocd, pos);
    return out;
  }

  function idbProjectsAll() {
    return openDb().then(db => new Promise((resolve, reject) => {
      const req = db.transaction(PRO_STORE, 'readonly').objectStore(PRO_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    }));
  }
  function idbProjectPut(obj) {
    return openDb().then(db => new Promise((resolve, reject) => {
      const t = db.transaction(PRO_STORE, 'readwrite');
      t.objectStore(PRO_STORE).put(obj);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    }));
  }
  function idbProjectDel(id) {
    return openDb().then(db => new Promise((resolve, reject) => {
      const t = db.transaction(PRO_STORE, 'readwrite');
      t.objectStore(PRO_STORE).delete(id);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    }));
  }
  function fmtSavedAt(iso) {
    try { const d = new Date(iso); return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso || ''; }
  }
  async function proRefreshProjects() {
    const listEl = $('proProjectList'), emptyEl = $('proProjectEmpty'), hintEl = $('proLibraryHint');
    if (!listEl) return;
    let list = [];
    try { list = await idbProjectsAll(); } catch (e) { list = []; }
    list.sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
    if (hintEl) hintEl.textContent = isPro()
      ? 'Pro: unlimited saved projects in this browser.'
      : 'Free saves ' + PRO_LIMIT + ' project slot. Pro unlocks unlimited projects and the batch ZIP.';
    if (emptyEl) emptyEl.hidden = list.length > 0;
    listEl.innerHTML = list.map(rec => {
      const site = rec.state && rec.state.project ? (rec.state.project.siteName || rec.state.project.address || '') : '';
      return '<div class="pro-item" data-id="' + esc(rec.id) + '">' +
        '<div><strong>' + esc(rec.name || 'Untitled project') + '</strong><br /><span class="muted small">' +
        esc([site, 'saved ' + fmtSavedAt(rec.savedAt)].filter(Boolean).join(' · ')) + '</span></div>' +
        '<div class="tool-actions"><button type="button" class="btn-secondary btn-sm" data-pro-load="' + esc(rec.id) + '">Load</button>' +
        '<button type="button" class="btn-ghost btn-sm" data-pro-del="' + esc(rec.id) + '">Delete</button></div></div>';
    }).join('');
  }
  async function proSaveCurrentProject() {
    const nameEl = $('proProjectName');
    const name = (nameEl && nameEl.value.trim()) || state.project.siteName || state.project.address || ('Project ' + new Date().toLocaleDateString());
    let list = [];
    try { list = await idbProjectsAll(); } catch (e) { list = []; }
    if (!isPro() && list.length >= PRO_LIMIT) { gate('project_library', 'Free saves 1 project. Activate Pro to keep unlimited projects.'); return; }
    const id = 'prj_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try { await idbProjectPut({ id: id, name: name, savedAt: new Date().toISOString(), state: JSON.parse(JSON.stringify(state)) }); }
    catch (e) { toast('Could not save the project (browser storage may be full).', true); return; }
    if (nameEl) nameEl.value = '';
    await proRefreshProjects();
    toast('Project saved to this browser: ' + name);
  }
  async function proLoadProject(id) {
    let list = [];
    try { list = await idbProjectsAll(); } catch (e) { list = []; }
    const rec = list.find(x => x.id === id);
    if (!rec) { toast('That saved project was not found.', true); return; }
    state = normalizeState(rec.state);
    renderAll();
    afterChange();
    toast('Loaded project: ' + (rec.name || 'Untitled project'));
  }
  async function proDeleteProject(id) {
    try { await idbProjectDel(id); } catch (e) { toast('Could not delete the saved project.', true); return; }
    await proRefreshProjects();
    toast('Saved project deleted from this browser.');
  }
  function proRenderBrand() {
    const b = readBrand();
    const img = $('proLogoPreview');
    if (!img) return;
    if (b.logo) { img.src = b.logo; img.hidden = false; } else { img.removeAttribute('src'); img.hidden = true; }
  }
  function proLogoPicked(file) {
    if (!file) return;
    if (!isPro()) { gate('logo', 'Company logo is a Pro feature. Activate a license to use it.'); return; }
    if (file.size > 1024 * 1024) { toast('Logo is too large (max 1 MB).', true); return; }
    if (!/^image\/(png|jpeg)$/i.test(file.type)) { toast('Upload a PNG or JPG logo.', true); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const b = readBrand(); b.logo = String(fr.result || '');
      if (!writeBrand(b)) { toast('Could not save the logo in this browser.', true); return; }
      proRenderBrand();
      toast('Logo saved — it will be drawn on the report cover page.');
    };
    fr.readAsDataURL(file);
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function docxParagraph(text, opts) {
    const o = opts || {};
    const rpr = (o.bold ? '<w:b/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : '');
    const pr = rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '';
    return '<w:p><w:pPr>' + pr + '</w:pPr><w:r>' + pr + '<w:t xml:space="preserve">' + xmlEsc(text) + '</w:t></w:r></w:p>';
  }
  async function buildDocxBytes(stateOverride) {
    const prevState = state;
    if (stateOverride) state = stateOverride;
    try {
      const p = state.project;
      const paras = [];
      const H = t => paras.push(docxParagraph(t, { bold: true, size: 32 }));
      const H2 = t => paras.push(docxParagraph(t, { bold: true, size: 26 }));
      const P = t => { if (String(t == null ? '' : t).trim()) paras.push(docxParagraph(String(t))); };
      H('PHASE I ENVIRONMENTAL SITE ASSESSMENT — DRAFT REPORT');
      P(DISCLAIMER);
      P(ASTM_NOTICE);
      H2('1. Executive Summary');
      P(state.summary && state.summary.trim() ? state.summary : ('DRAFT Phase I ESA for ' + (p.siteName || p.address || 'the subject property') + '. Records reviewed: ' + reviewedCount() + ' of ' + RECORDS.length + '; findings: ' + state.findings.length + '.'));
      H2('2. Project and Site Overview');
      const fields = [
        ['Report date', p.reportDate], ['Purpose', PURPOSE_LABELS[p.purpose] || p.purpose], ['Project number', p.projectNumber],
        ['Client', p.clientName], ['Client contact', p.clientContact], ['Site name', p.siteName],
        ['Address', [p.address, [p.city, p.state].filter(Boolean).join(', '), p.zip].filter(Boolean).join(', ')],
        ['County', p.county], ['Parcel / APN', p.parcel], ['Site area (acres)', p.acreage], ['Zoning', p.zoning],
        ['Current use', p.currentUse], ['Site description', p.siteDescription], ['Site visit date', p.siteVisitDate],
        ['Environmental Professional', [p.preparerName, p.preparerTitle].filter(Boolean).join(', ')],
        ['EP qualifications', p.qualifications], ['Firm', p.firm], ['Firm address', p.firmAddress], ['Contact', p.contact],
        ['Reviewer', [p.reviewerName, p.reviewerTitle].filter(Boolean).join(', ')]
      ];
      for (const [k, v] of fields) if (v) P(k + ': ' + v);
      H2('3. User Questionnaire');
      state.questionnaire.forEach((row, i) => P((i + 1) + '. ' + QUESTIONNAIRE[i].q + ' — ' + (row.answer || 'Not provided') + (row.comment ? ' (' + row.comment + ')' : '')));
      H2('4. Historical Records Review');
      state.records.forEach((row, i) => P(RECORDS[i].label + ' — ' + (row.status || 'Not reviewed') + (row.date ? ' · ' + row.date : '') + (row.summary ? ': ' + row.summary : '')));
      H2('5. Site Reconnaissance');
      state.recon.forEach((row, i) => { if (row.status || row.notes) P(RECON[i].label + ' — ' + (row.status || '—') + (row.notes ? ': ' + row.notes : '')); });
      P(state.reconNotes);
      H2('6. Interviews');
      if (!state.interviews.length) P('No interviews recorded.');
      state.interviews.forEach((it, i) => P((i + 1) + '. ' + [it.name, it.role, it.date, it.contact, it.notes].filter(Boolean).join(' — ')));
      H2('7. Findings and Opinions');
      if (state.noFindings && !state.findings.length) P('No RECs, CRECs, HRECs, or de minimis conditions were identified.');
      state.findings.forEach((f, i) => P((i + 1) + '. ' + (f.type || 'REC') + ' — ' + [f.location, f.description, f.basis ? 'Basis: ' + f.basis : '', f.impact ? 'Impact: ' + f.impact : '', f.recommendation ? 'Recommendation: ' + f.recommendation : ''].filter(Boolean).join(' | ')));
      H2('8. Conclusions and Data Gaps');
      P(state.conclusions);
      if (state.noDataGaps) P('No significant data gaps identified.');
      state.dataGaps.forEach((g, i) => P('Data gap ' + (i + 1) + ': ' + [g.description, g.significance ? 'Significance: ' + g.significance : '', g.resolution ? 'Resolution: ' + g.resolution : ''].filter(Boolean).join(' | ')));
      if (state.recommendations) P('Recommendations: ' + state.recommendations);
      H2('9. Non-Scope Considerations');
      state.nonScope.forEach((row, i) => { if (row.status || row.note) P(NONSCOPE[i].label + ' — ' + (row.status || '—') + (row.note ? ': ' + row.note : '')); });
      P(state.nonScopeNotes);
      H2('10. Environmental Professional Certification and Signatures');
      P('EP certification: ' + (p.certify ? 'checked' : 'not yet checked') + (p.certifiedDate ? ' · ' + p.certifiedDate : ''));
      H2('Appendix A — Site Photographs');
      if (!state.photos.length) P('No site photographs attached.');
      state.photos.forEach((ph, i) => { const meta = [ph.date, ph.direction].filter(Boolean).join(' · '); P('Photo ' + (i + 1) + (ph.caption ? ' — ' + ph.caption : '') + (meta ? ' (' + meta + ')' : '')); });

      const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + paras.join('') +
        '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>';
      const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>';
      const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>';
      const enc = new TextEncoder();
      return await buildZip([
        { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
        { name: '_rels/.rels', data: enc.encode(rels) },
        { name: 'word/document.xml', data: enc.encode(docXml) }
      ]);
    } finally { state = prevState; }
  }

  async function proDownloadDocx() {
    if (!isPro()) { gate('docx_export', 'DOCX export is a Pro feature. Activate a license to use it.'); return; }
    const btn = $('proDocxBtn');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Building DOCX…'; }
    try {
      const bytes = await buildDocxBytes();
      const name = 'esaorbit-' + slug(state.project.siteName || state.project.address || 'project') + '-DRAFT.docx';
      downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), name);
      track('pdf_export', { kind: 'docx', pro: true });
      toast('DOCX export downloaded (' + name + ').');
    } catch (e) {
      toast('Could not build the DOCX: ' + (e && e.message ? e.message : 'unknown error'), true);
    } finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
  }

  async function proDownloadBatchZip() {
    if (!isPro()) { gate('batch_zip', 'Batch ZIP export is a Pro feature. Activate a license to use it.'); return; }
    const btn = $('proBatchZipBtn');
    let list = [];
    try { list = await idbProjectsAll(); } catch (e) { list = []; }
    if (!list.length) { toast('Save at least one project to the library first.', true); return; }
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Building ZIP…'; }
    try {
      const entries = [];
      const used = {};
      for (const rec of list) {
        const s = normalizeState(rec.state);
        let base = slug(rec.name || s.project.siteName || 'project') + '-DRAFT';
        if (used[base]) { used[base]++; base += '-' + used[base]; } else { used[base] = 1; }
        entries.push({ name: base + '.pdf', data: await buildPdf(s) });
        entries.push({ name: base + '.docx', data: await buildDocxBytes(s) });
      }
      const zip = await buildZip(entries);
      downloadBlob(new Blob([zip], { type: 'application/zip' }), 'esaorbit-reports.zip');
      track('pdf_export', { kind: 'batch_zip', pro: true });
      toast('Batch ZIP downloaded — ' + list.length + ' project(s), PDF + DOCX each.');
    } catch (e) {
      toast('Could not build the batch ZIP: ' + (e && e.message ? e.message : 'unknown error'), true);
    } finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
  }

  function proWire() {
    if ($('proSaveProjectBtn')) $('proSaveProjectBtn').addEventListener('click', proSaveCurrentProject);
    if ($('proProjectList')) $('proProjectList').addEventListener('click', e => {
      const load = e.target.closest ? e.target.closest('[data-pro-load]') : null;
      const del = e.target.closest ? e.target.closest('[data-pro-del]') : null;
      if (load) proLoadProject(load.getAttribute('data-pro-load'));
      else if (del) proDeleteProject(del.getAttribute('data-pro-del'));
    });
    if ($('proLogoBtn')) $('proLogoBtn').addEventListener('click', () => {
      if (!isPro()) { gate('logo', 'Company logo is a Pro feature. Activate a license to use it.'); return; }
      $('proLogoInput').click();
    });
    if ($('proLogoInput')) $('proLogoInput').addEventListener('change', e => { proLogoPicked(e.target.files && e.target.files[0]); e.target.value = ''; });
    if ($('proLogoClearBtn')) $('proLogoClearBtn').addEventListener('click', () => {
      if (!isPro()) { gate('logo', 'Company logo is a Pro feature. Activate a license to use it.'); return; }
      const b = readBrand(); b.logo = ''; writeBrand(b); proRenderBrand(); toast('Logo removed.');
    });
    if ($('proDocxBtn')) $('proDocxBtn').addEventListener('click', proDownloadDocx);
    if ($('proBatchZipBtn')) $('proBatchZipBtn').addEventListener('click', proDownloadBatchZip);
    window.__toast = function (msg) { toast(msg); };
    if (window.EsaPro) window.EsaPro.onChange(function () { proRefreshProjects(); proRenderBrand(); });
  }

  /* ------------------------------------------------------------------ *
   * Wiring
   * ------------------------------------------------------------------ */
  function activateTab(name) {
    document.querySelectorAll('.tab').forEach(t => {
      const on = t.dataset.tab === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(p => { p.hidden = p.id !== 'panel-' + name; });
  }

  function wire() {
    document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => activateTab(t.dataset.tab)));

    // project fields
    for (const [id, key] of Object.entries(PROJECT_FIELDS)) {
      const elx = $(id); if (!elx) continue;
      const ev = elx.type === 'checkbox' || elx.tagName === 'SELECT' ? 'change' : 'input';
      elx.addEventListener(ev, () => { state.project[key] = elx.type === 'checkbox' ? elx.checked : elx.value; afterChange(); });
    }
    for (const [id, key] of Object.entries(TEXTAREAS)) {
      const elx = $(id); if (!elx) continue;
      elx.addEventListener('input', () => { state[key] = elx.value; afterChange(); });
    }
    $('no-findings').addEventListener('change', e => { state.noFindings = e.target.checked; afterChange(); });
    $('no-data-gaps').addEventListener('change', e => { state.noDataGaps = e.target.checked; afterChange(); });

    // delegated list editing
    document.addEventListener('input', onListField);
    document.addEventListener('change', onListField);
    document.addEventListener('click', e => {
      const btn = e.target.closest ? e.target.closest('[data-action="remove"]') : null;
      if (!btn) return;
      const listName = btn.dataset.list, i = Number(btn.dataset.i);
      if (state[listName] && state[listName][i] != null) {
        state[listName].splice(i, 1);
        if (listName === 'photos') renderPhotos();
        else if (listName === 'interviews') renderInterviews();
        else if (listName === 'findings') renderFindings();
        else if (listName === 'dataGaps') renderDataGaps();
        afterChange();
      }
    });

    $('add-interview').addEventListener('click', () => { state.interviews.push({ name: '', role: '', date: '', contact: '', notes: '' }); renderInterviews(); afterChange(); });
    $('add-finding').addEventListener('click', () => { state.findings.push({ type: 'REC', location: '', description: '', basis: '', impact: '', recommendation: '' }); renderFindings(); afterChange(); });
    $('add-data-gap').addEventListener('click', () => { state.dataGaps.push({ description: '', significance: '', resolution: '' }); renderDataGaps(); afterChange(); });

    $('load-sample').addEventListener('click', loadSample);
    $('save-json').addEventListener('click', saveJson);
    $('save-json-2').addEventListener('click', saveJson);
    $('load-json-btn').addEventListener('click', () => $('load-json-file').click());
    $('load-json-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) loadJsonFile(f); e.target.value = ''; });
    $('clear-all').addEventListener('click', clearAll);
    $('autosave').addEventListener('change', e => {
      try { localStorage.setItem(AUTOSAVE_PREF, e.target.checked ? '1' : '0'); } catch (err) {}
      if (e.target.checked) saveDraft();
    });

    // photos
    const drop = $('photo-drop'), input = $('photo-input');
    $('photo-pick').addEventListener('click', () => input.click());
    input.addEventListener('change', e => { handlePhotoFiles(e.target.files); e.target.value = ''; });
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files) handlePhotoFiles(e.dataTransfer.files); });

    $('download-pdf').addEventListener('click', downloadPdf);
    proWire();

    window.EsaOrbit = {
      version: APP_VERSION,
      disclaimer: DISCLAIMER,
      getState: () => JSON.parse(JSON.stringify(state)),
      computeChecks: () => computeChecks()
    };
  }

  function onListField(e) {
    const t = e.target;
    if (!t || !t.dataset || !t.dataset.list || t.dataset.field == null) return;
    const arr = state[t.dataset.list];
    const i = Number(t.dataset.i);
    if (!arr || !arr[i]) return;
    arr[i][t.dataset.field] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.list === 'findings' && t.dataset.field === 'type') {
      const card = t.closest('.item-card');
      const badge = card ? card.querySelector('.finding-badge') : null;
      if (badge) { badge.textContent = t.value; badge.className = 'finding-badge ' + findingBadgeClass(t.value); }
    }
    afterChange();
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  async function init() {
    wire();
    let autosaveOn = true;
    try { autosaveOn = localStorage.getItem(AUTOSAVE_PREF) !== '0'; } catch (e) {}
    $('autosave').checked = autosaveOn;
    try {
      const saved = await idbGet(DRAFT_KEY);
      if (saved && saved.state) state = normalizeState(saved.state);
    } catch (e) { /* no stored draft */ }
    renderAll();
    proRefreshProjects();
    proRenderBrand();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
