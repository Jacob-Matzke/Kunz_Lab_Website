/*
 * editor.js: point-and-click editor for the whole site.
 * Tabs, fields, and list items are all generated from SCHEMA below, so adding
 * a new editable field means adding one line here plus showing it in render.js.
 *
 * LabEditor.mount(rootElement, {
 *   content,                      // the content object (edited in place)
 *   save(content) -> Promise,     // where Save sends it
 *   uploadImage(file) -> Promise<url>,
 *   extraTabs: [{ key, label, help, render(panel) }],
 *   toolbarExtras: [elements],
 * })
 */
(function () {
  const GROUPS = [
    'Principal Investigator',
    'Postdoctoral Researchers',
    'Graduate Students',
    'Undergraduate Researchers',
    'Staff',
    'Past Members',
  ];
  // Options for "which research area" dropdowns, read from the content being edited.
  let currentContent = null;
  const areaOptions = () => [['', '(none)']].concat((currentContent.research || []).map((r) => [r.id, r.shortTitle || r.title]));

  const SCHEMA = [
    {
      key: 'site', label: 'Site & Home Page', type: 'object',
      help: 'The lab name, the big banner on the home page, the About text, and site switches.',
      fields: [
        { key: 'labName', label: 'Lab name' },
        { key: 'tagline', label: 'Tagline (next to the name in the top bar)' },
        { key: 'department', label: 'Department' },
        { key: 'university', label: 'University' },
        { key: 'heroTitle', label: 'Home banner headline' },
        { key: 'heroText', label: 'Home banner text', type: 'textarea', rows: 3 },
        { key: 'heroImage', label: 'Home banner image (used when a view\'s hero is set to "Image")', type: 'image' },
        { key: 'utLogo', label: 'UT logo (hero corner)', type: 'image', hint: 'A transparent PNG works best. Without one, a text badge is shown.' },
        { key: 'utLogoDark', label: 'UT logo, version for dark backgrounds (optional)', type: 'image' },
        { key: 'arlLogo', label: 'ARL logo (hero corner)', type: 'image' },
        { key: 'arlLogoDark', label: 'ARL logo, version for dark backgrounds (optional)', type: 'image', hint: 'Used on dark heroes. White text versions work best.' },
        { key: 'aboutTitle', label: 'About section title' },
        { key: 'about', label: 'About text', type: 'textarea', rows: 7, hint: 'Leave a blank line between paragraphs.' },
        { key: 'footerText', label: 'Footer note' },
        { key: 'featureNews', label: 'Show the "Connections / News" tab (feature flag)', type: 'checkbox' },
        { key: 'defaultView', label: 'Default view', type: 'select', options: ['rydberg', 'field', 'modern', 'narrative', 'minimal'] },
      ],
    },
    {
      key: 'research', label: 'Research areas', type: 'list', singular: 'research area',
      help: 'The three cards on the home page. Turn on "Has a full page" to give an area its own in-depth page (and a spot in the Research dropdown).',
      itemTitle: (r) => r.shortTitle || r.title,
      fields: [
        { key: 'shortTitle', label: 'Short name (card label and menu)', hint: 'e.g. Quantum Sensing' },
        { key: 'title', label: 'Full title' },
        { key: 'summary', label: 'One-line summary (cards and menu)' },
        { key: 'details', label: 'Narrative for the Research page', type: 'textarea', rows: 7, hint: 'Leave a blank line between paragraphs.' },
        { key: 'image', label: 'Image', type: 'image' },
        { key: 'hasPage', label: 'Has a full page', type: 'checkbox' },
        { key: 'pageIntro', label: 'Full page: "The big picture" text', type: 'textarea', rows: 7, hint: 'The overarching story for the full page. Projects are added under "Research projects".' },
      ],
    },
    {
      key: 'researchSections', label: 'Research projects', type: 'list', singular: 'project',
      help: 'Projects shown on a research area\'s full page, in this order.',
      itemTitle: (p) => p.heading,
      fields: [
        { key: 'area', label: 'Research area', type: 'select', options: areaOptions },
        { key: 'heading', label: 'Heading' },
        { key: 'lead', label: 'Led by (optional)', hint: 'e.g. Jack Dickson, Paul Kunz' },
        { key: 'body', label: 'Text', type: 'textarea', rows: 6 },
        { key: 'image', label: 'Image', type: 'image' },
      ],
    },
    {
      key: 'members', label: 'People', type: 'list', singular: 'person',
      help: 'Click a person to edit them. Use the up and down arrows to change the order they appear in. Each person is listed under their group.',
      itemTitle: (m) => [[m.title, m.name].filter(Boolean).join(' '), m.group].filter(Boolean).join(': '),
      fields: [
        { key: 'title', label: 'Title', type: 'select', options: ['', 'Dr.', 'Prof.'], hint: 'Shown before the name.' },
        { key: 'name', label: 'Name', hint: 'First and last name, without the title' },
        { key: 'role', label: 'Position', hint: 'e.g. Physics PhD Candidate, or "Now at Google" for past members' },
        { key: 'group', label: 'Group', type: 'select', options: GROUPS },
        { key: 'email', label: 'Email', type: 'email', hint: 'Shown masked on the site so spam bots can\'t read it.' },
        { key: 'website', label: 'Personal website (optional)', type: 'url' },
        { key: 'photo', label: 'Photo', type: 'image', hint: 'Square photos look best. Without one, their initials are shown.' },
        { key: 'bio', label: 'Short bio', type: 'textarea', rows: 4 },
      ],
    },
    {
      key: 'publications', label: 'Publications', type: 'list', singular: 'publication', addToTop: true,
      help: 'Publications are grouped by year automatically (newest first).',
      itemTitle: (p) => [p.year, p.title].filter(Boolean).join(': '),
      fields: [
        { key: 'title', label: 'Title' },
        { key: 'authors', label: 'Authors', hint: 'e.g. A. Smith, B. Jones, J. Reyes' },
        { key: 'venue', label: 'Journal / venue', hint: 'e.g. Nature Physics 21, 100' },
        { key: 'year', label: 'Year', default: String(new Date().getFullYear()) },
        { key: 'link', label: 'Link (DOI or PDF URL)', type: 'url' },
        { key: 'thumbnail', label: 'Thumbnail (main figure)', type: 'image', hint: 'One image of the paper\'s key figure. Landscape works best.' },
        { key: 'area', label: 'Research area (lists it on that area\'s full page)', type: 'select', options: areaOptions },
      ],
    },
    {
      key: 'news', label: 'News', type: 'list', singular: 'news post', addToTop: true,
      help: 'Shown on the Connections / News page (when that tab is switched on). Sorted by date, newest first.',
      itemTitle: (n) => [n.date, n.title].filter(Boolean).join(': '),
      fields: [
        { key: 'date', label: 'Date', default: new Date().toISOString().slice(0, 10), hint: 'YYYY-MM-DD, or YYYY-MM if the day is unknown' },
        { key: 'title', label: 'Headline' },
        { key: 'body', label: 'Text', type: 'textarea', rows: 4 },
      ],
    },
    {
      key: 'partners', label: 'Partners & logos', type: 'list', singular: 'partner',
      help: 'Centers, institutes and software shown in the footer and/or on the Connections / News page.',
      itemTitle: (p) => p.name,
      fields: [
        { key: 'name', label: 'Name' },
        { key: 'logo', label: 'Logo', type: 'image', hint: 'Transparent PNG. When set, the logo replaces the name.' },
        { key: 'logoDark', label: 'Logo for dark backgrounds (footer, dark views)', type: 'image', hint: 'Optional light/white version.' },
        { key: 'url', label: 'Link', type: 'url' },
        { key: 'inFooter', label: 'Show in footer', type: 'checkbox' },
        { key: 'onConnections', label: 'Show on Connections / News', type: 'checkbox' },
      ],
    },
    {
      key: 'contact', label: 'Contact & Joining', type: 'object',
      fields: [
        { key: 'email', label: 'Lab email', type: 'email' },
        { key: 'phone', label: 'Phone' },
        { key: 'building', label: 'Office / building & room' },
        { key: 'address', label: 'Mailing address', type: 'textarea', rows: 3 },
        { key: 'officeHours', label: 'Hours' },
        { key: 'mapLink', label: 'Map link', type: 'url' },
        { key: 'joinTitle', label: 'Call-to-action heading', hint: 'e.g. Interested? Join us!' },
        { key: 'joinText', label: 'Call-to-action text', type: 'textarea', rows: 5 },
      ],
    },
    {
      key: 'internalLinks', label: 'Internal links', type: 'list', singular: 'link',
      help: 'The lab dashboard on the Internal tab: Box folders, datasets, procedures. Only shown to people logged in here, and never included in the public preview.',
      itemTitle: (l) => [l.category, l.label].filter(Boolean).join(': '),
      fields: [
        { key: 'category', label: 'Category', hint: 'e.g. Shared drives, Data, How-to' },
        { key: 'label', label: 'Label' },
        { key: 'url', label: 'Link', type: 'url' },
        { key: 'note', label: 'Note (optional)' },
      ],
    },
  ];

  function el(tag, attrs, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of children.flat()) {
      if (c === null || c === undefined || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return e;
  }

  const uid = () => Math.random().toString(36).slice(2, 10);

  function mount(root, opts) {
    let content = opts.content;
    currentContent = content;
    let dirty = false;
    let openId = null;
    const tabs = SCHEMA.concat(opts.extraTabs || []);
    let current = tabs[0].key;

    const status = el('span', { class: 'ed-status', role: 'status' });
    function setDirty(d) {
      dirty = d;
      status.textContent = d ? '● Unsaved changes' : '✓ All changes saved';
      status.className = 'ed-status ' + (d ? 'dirty' : 'clean');
    }
    window.addEventListener('beforeunload', (e) => {
      if (dirty) { e.preventDefault(); e.returnValue = ''; }
    });

    const nav = el('nav', { class: 'ed-nav', 'aria-label': 'Sections' });
    const panel = el('section', { class: 'ed-panel' });

    function renderNav() {
      nav.innerHTML = '';
      tabs.forEach((t) => {
        const count = t.type === 'list' && Array.isArray(content[t.key]) ? content[t.key].length : null;
        nav.append(el('button', {
          type: 'button',
          class: 'ed-tab' + (t.key === current ? ' active' : ''),
          onclick: () => { current = t.key; openId = null; renderNav(); renderPanel(); },
        }, t.label, count !== null ? el('span', { class: 'ed-count' }, count) : null));
      });
    }

    function renderPanel() {
      panel.innerHTML = '';
      const t = tabs.find((x) => x.key === current);
      panel.append(el('h2', {}, t.label));
      if (t.help) panel.append(el('p', { class: 'ed-help' }, t.help));
      if (t.render) return t.render(panel);
      if (t.type === 'object') {
        if (!content[t.key] || typeof content[t.key] !== 'object') content[t.key] = {};
        panel.append(renderFields(t.fields, content[t.key]));
      } else if (t.type === 'list') {
        if (!Array.isArray(content[t.key])) content[t.key] = [];
        panel.append(renderList(t, content[t.key]));
      }
    }

    function renderFields(fields, obj, onAnyChange) {
      const wrap = el('div', { class: 'ed-fields' });
      fields.forEach((f) => wrap.append(renderField(f, obj, onAnyChange)));
      return wrap;
    }

    function renderField(f, obj, onAnyChange) {
      const id = 'f' + uid();
      const label = el('label', { for: id }, f.label);
      const changed = (v) => { obj[f.key] = v; setDirty(true); if (onAnyChange) onAnyChange(); };
      if (f.type === 'image') return renderImage(f, obj, id, label, onAnyChange);
      let input;
      if (f.type === 'textarea') {
        input = el('textarea', { id, rows: f.rows || 5 });
        input.value = obj[f.key] || '';
        input.addEventListener('input', () => changed(input.value));
      } else if (f.type === 'checkbox') {
        input = el('input', { id, type: 'checkbox' });
        input.checked = !!obj[f.key];
        input.addEventListener('change', () => changed(input.checked));
        return el('div', { class: 'ed-field ed-check' }, input, label, f.hint ? el('small', {}, f.hint) : null);
      } else if (f.type === 'select') {
        const opts = (typeof f.options === 'function' ? f.options() : f.options).map((o) => (Array.isArray(o) ? o : [o, o || '(none)']));
        input = el('select', { id }, opts.map(([v, t]) => el('option', { value: v }, t)));
        if (obj[f.key] && !opts.some(([v]) => v === obj[f.key])) input.append(el('option', { value: obj[f.key] }, obj[f.key]));
        input.value = obj[f.key] !== undefined ? obj[f.key] : opts[0][0];
        input.addEventListener('change', () => changed(input.value));
      } else {
        input = el('input', { id, type: f.type || 'text' });
        input.value = obj[f.key] || '';
        input.addEventListener('input', () => changed(input.value));
      }
      return el('div', { class: 'ed-field' + (f.type === 'textarea' ? ' wide' : '') },
        label, input, f.hint ? el('small', {}, f.hint) : null);
    }

    function renderImage(f, obj, id, label, onAnyChange) {
      const preview = el('img', { class: 'ed-img-preview', alt: 'Current image' });
      const empty = el('div', { class: 'ed-img-empty' }, 'No image');
      const fileIn = el('input', { id, type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp' });
      const urlIn = el('input', { type: 'text', placeholder: '…or paste an image URL' });
      const msg = el('small', { class: 'ed-img-msg' });
      function refresh() {
        const v = obj[f.key] || '';
        const isData = v.startsWith('data:');
        urlIn.value = isData ? '' : v;
        urlIn.placeholder = isData ? 'Uploaded image (stored with the site)' : '…or paste an image URL';
        preview.style.display = v ? '' : 'none';
        empty.style.display = v ? 'none' : '';
        if (v) preview.src = window.LabRender ? window.LabRender.url(v) : v;
      }
      urlIn.addEventListener('change', () => {
        obj[f.key] = urlIn.value.trim(); setDirty(true); refresh(); if (onAnyChange) onAnyChange();
      });
      fileIn.addEventListener('change', async () => {
        const file = fileIn.files[0];
        if (!file) return;
        msg.textContent = 'Uploading…';
        try {
          obj[f.key] = await opts.uploadImage(file);
          setDirty(true);
          msg.textContent = 'Image updated. Click Save to publish it.';
          refresh();
        } catch (err) {
          msg.textContent = 'Upload failed: ' + err.message;
        }
        fileIn.value = '';
      });
      const remove = el('button', {
        type: 'button', class: 'ed-btn small ghost',
        onclick: () => { obj[f.key] = ''; setDirty(true); refresh(); msg.textContent = ''; },
      }, 'Remove');
      refresh();
      return el('div', { class: 'ed-field wide ed-image' }, label,
        el('div', { class: 'ed-image-row' },
          el('div', { class: 'ed-img-box' }, preview, empty),
          el('div', { class: 'ed-image-controls' },
            el('label', { class: 'ed-btn small', for: id }, 'Upload new image…'), fileIn, urlIn, remove, msg,
            f.hint ? el('small', {}, f.hint) : null)));
    }

    function renderList(t, arr) {
      const wrap = el('div', { class: 'ed-list' });
      const add = el('button', {
        type: 'button', class: 'ed-btn',
        onclick: () => {
          const item = { id: uid() };
          t.fields.forEach((f) => {
            const first = f.type === 'select' ? (typeof f.options === 'function' ? f.options() : f.options)[0] : '';
            item[f.key] = f.default !== undefined ? f.default
              : f.type === 'checkbox' ? false
              : Array.isArray(first) ? first[0] : first;
          });
          if (t.addToTop) arr.unshift(item); else arr.push(item);
          openId = item.id;
          setDirty(true); renderNav(); renderPanel();
        },
      }, '+ Add ' + t.singular);
      wrap.append(add);

      const move = (i, d) => {
        const j = i + d;
        if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        openId = arr[j].id;
        setDirty(true); renderPanel();
      };
      const iconBtn = (txt, title, fn) => el('button', {
        type: 'button', class: 'ed-icon', title, 'aria-label': title,
        onclick: (e) => { e.preventDefault(); e.stopPropagation(); fn(); },
      }, txt);

      arr.forEach((item, i) => {
        if (!item.id) item.id = uid();
        const title = el('span', { class: 'ed-item-title' }, t.itemTitle(item) || '(untitled)');
        const det = el('details', { class: 'ed-item' });
        if (openId === item.id) det.open = true;
        det.addEventListener('toggle', () => { if (det.open) openId = item.id; });
        det.append(
          el('summary', {}, title, el('span', { class: 'ed-item-actions' },
            iconBtn('↑', 'Move up', () => move(i, -1)),
            iconBtn('↓', 'Move down', () => move(i, 1)),
            iconBtn('✕', 'Delete', () => {
              if (confirm('Delete "' + (t.itemTitle(item) || 'this item') + '"?')) {
                arr.splice(i, 1); setDirty(true); renderNav(); renderPanel();
              }
            }))),
          el('div', { class: 'ed-item-body' },
            renderFields(t.fields, item, () => { title.textContent = t.itemTitle(item) || '(untitled)'; })));
        wrap.append(det);
      });
      if (!arr.length) wrap.append(el('p', { class: 'ed-help' }, 'Nothing here yet.'));
      return wrap;
    }

    async function doSave() {
      saveBtn.disabled = true;
      status.textContent = 'Saving…';
      try {
        await opts.save(content);
        setDirty(false);
      } catch (err) {
        status.textContent = '✕ Save failed: ' + err.message;
        status.className = 'ed-status dirty';
      }
      saveBtn.disabled = false;
    }
    const saveBtn = el('button', { type: 'button', class: 'ed-btn primary', onclick: doSave }, 'Save changes');
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); }
    });

    root.innerHTML = '';
    root.append(
      el('div', { class: 'ed-toolbar' }, saveBtn, status, el('span', { class: 'ed-spacer' }), ...(opts.toolbarExtras || [])),
      el('div', { class: 'ed-layout' }, nav, panel));
    renderNav();
    renderPanel();
    setDirty(false);

    return {
      getContent: () => content,
      setContent: (c, isDirty) => { content = c; currentContent = c; openId = null; renderNav(); renderPanel(); setDirty(isDirty !== false); },
      isDirty: () => dirty,
      markSaved: () => setDirty(false),
      refresh: () => { renderNav(); renderPanel(); },
    };
  }

  window.LabEditor = { mount, SCHEMA, GROUPS, el };
})();
