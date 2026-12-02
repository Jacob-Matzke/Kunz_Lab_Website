/*
 * studio.js: the "Studio" view (?view=studio). A side panel to mix any option from any
 * view and swap images, live. Everything is saved in this browser only (localStorage);
 * use the admin editor to make an image or text change permanent.
 */
(function () {
  const KEY = 'kunzlab.studio.view';
  const IMG_KEY = 'kunzlab.studio.images';
  const R = window.LabRender;
  const el = R.el;

  const OPTIONS = [
    ['theme', 'Color theme', ['modern', 'narrative', 'minimal']],
    ['font', 'Typeface', { inter: 'Inter (clean sans)', serif: 'Source Serif (editorial)', grotesk: 'Space Grotesk (technical)' }],
    ['accent', 'Accent color', 'color'],
    ['hero', 'Hero background', { beam: 'Atomic beam + laser', swirl: 'Swirling atoms', orbits: 'Abstract orbits', image: 'Image (upload below)' }],
    ['heroHeight', 'Hero height', { full: 'Full screen', tall: 'Tall', compact: 'Compact' }],
    ['logos', 'UT / ARL logos', { corner: 'In hero corner', none: 'Hidden' }],
    ['researchLayout', 'Research cards', { row: 'Side by side', stack: 'Stacked', alternating: 'Large, alternating' }],
    ['peopleLayout', 'People layout', { tree: 'Tree (PI → groups)', grid: 'Grid of cards', list: 'List rows' }],
    ['density', 'Spacing', { compact: 'Compact', comfy: 'Roomy' }],
    ['navStyle', 'Nav bar', { glass: 'Frosted', solid: 'Solid' }],
    ['pubThumbs', 'Publication thumbnails', 'bool'],
    ['showNews', 'Show Connections / News tab', 'bool'],
  ];

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) {
      alert('This browser ran out of space for Studio images. Remove one or use a smaller image.');
      return false;
    }
  }

  // Shrink uploads so several fit in localStorage.
  function shrink(file, max) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85));
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => reject(new Error('Not an image'));
      img.src = URL.createObjectURL(file);
    });
  }

  function init(state) {
    const app = () => window.LabApp;
    const base = load(KEY, null);
    state.overrides = load(IMG_KEY, {});
    // Set the starting options once content is known (boot assigns state.view after init).
    queueMicrotask(() => {
      state.view = Object.assign({}, app().VIEWS.modern, { showNews: !!state.content.site.featureNews }, base || {});
      build(state);
      app().rerender();
    });
  }

  function build(state) {
    const c = state.content;
    const apply = () => { save(KEY, state.view); window.LabApp.rerender(); };

    const controls = OPTIONS.map(([key, label, kind]) => {
      let input;
      if (kind === 'color') {
        input = el('input', { type: 'color', value: state.view[key] });
        input.addEventListener('input', () => { state.view[key] = input.value; apply(); });
      } else if (kind === 'bool') {
        input = el('input', { type: 'checkbox' });
        input.checked = !!state.view[key];
        input.addEventListener('change', () => { state.view[key] = input.checked; apply(); });
        return el('label', { class: 'st-check' }, input, label);
      } else {
        const opts = Array.isArray(kind) ? Object.fromEntries(kind.map((k) => [k, k[0].toUpperCase() + k.slice(1)])) : kind;
        input = el('select', {}, Object.entries(opts).map(([v, t]) => el('option', { value: v }, t)));
        input.value = state.view[key];
        input.addEventListener('change', () => { state.view[key] = input.value; apply(); });
      }
      return el('label', { class: 'st-field' }, el('span', {}, label), input);
    });

    const slot = (key, label) => {
      const thumb = el('div', { class: 'st-thumb' });
      const refresh = () => {
        thumb.innerHTML = '';
        const v = state.overrides[key];
        thumb.append(v ? el('img', { src: v, alt: '' }) : el('span', {}, 'default'));
        clear.hidden = !v;
      };
      const file = el('input', { type: 'file', accept: 'image/*', hidden: true });
      file.addEventListener('change', async () => {
        if (!file.files[0]) return;
        try {
          state.overrides[key] = await shrink(file.files[0], key === 'hero' ? 1920 : 1000);
          if (!save(IMG_KEY, state.overrides)) delete state.overrides[key];
          if (key === 'hero' && state.view.hero !== 'image') { state.view.hero = 'image'; save(KEY, state.view); syncControls(); }
          refresh(); window.LabApp.rerender();
        } catch (e) { alert(e.message); }
        file.value = '';
      });
      const clear = el('button', { type: 'button', class: 'st-mini', onclick: () => {
        delete state.overrides[key]; save(IMG_KEY, state.overrides); refresh(); window.LabApp.rerender();
      } }, 'Reset');
      refresh();
      return el('div', { class: 'st-slot' }, thumb, el('div', { class: 'st-slot-text' }, el('span', {}, label),
        el('div', {}, el('button', { type: 'button', class: 'st-mini', onclick: () => file.click() }, 'Upload…'), clear)), file);
    };

    const images = [
      slot('hero', 'Hero image'),
      slot('utLogo', 'UT logo'),
      slot('arlLogo', 'ARL logo'),
      (c.research || []).map((r) => slot('research:' + r.id, 'Research: ' + (r.shortTitle || r.title))),
      (c.researchSections || []).map((s) => slot('section:' + s.id, 'Project: ' + s.heading)),
      (c.publications || []).map((p) => slot('pub:' + p.id, 'Paper: ' + p.title)),
      (c.partners || []).map((p) => slot('partner:' + p.id, 'Logo: ' + p.name)),
    ];

    function syncControls() {
      panel.querySelectorAll('.st-field select, .st-field input, .st-check input').forEach((inp, i) => {
        const key = OPTIONS[i][0];
        if (inp.type === 'checkbox') inp.checked = !!state.view[key]; else inp.value = state.view[key];
      });
    }

    const presetSel = el('select', {}, el('option', { value: '' }, 'Start from a view…'),
      Object.entries(window.LabApp.VIEWS).map(([k, v]) => el('option', { value: k }, v.label)));
    presetSel.addEventListener('change', () => {
      if (!presetSel.value) return;
      state.view = Object.assign({}, window.LabApp.VIEWS[presetSel.value], { showNews: state.view.showNews });
      presetSel.value = ''; syncControls(); apply();
    });

    const status = el('small', { class: 'st-status' });
    const panel = el('aside', { class: 'studio', 'aria-label': 'Studio controls' },
      el('div', { class: 'st-head' }, el('strong', {}, 'Studio ✦'),
        el('button', { type: 'button', class: 'st-mini', onclick: () => document.body.classList.toggle('studio-closed') }, 'Hide')),
      el('p', { class: 'st-note' }, 'Mix any option from any view and try your own images. Saved in this browser only.'),
      presetSel,
      el('h4', {}, 'Layout & style'), controls,
      el('h4', {}, 'Images'), el('div', { class: 'st-slots' }, images),
      el('h4', {}, 'Share'),
      el('div', { class: 'st-actions' },
        el('button', { type: 'button', class: 'st-mini', onclick: async () => {
          const txt = JSON.stringify(state.view, null, 2);
          try { await navigator.clipboard.writeText(txt); status.textContent = 'Settings copied. Paste them to the group.'; }
          catch (e) { prompt('Copy these settings:', JSON.stringify(state.view)); }
        } }, 'Copy settings'),
        el('button', { type: 'button', class: 'st-mini', onclick: () => {
          const txt = prompt('Paste settings to load:');
          if (!txt) return;
          try { state.view = Object.assign({}, state.view, JSON.parse(txt)); syncControls(); apply(); } catch (e) { alert('Those settings could not be read.'); }
        } }, 'Load settings'),
        el('button', { type: 'button', class: 'st-mini danger', onclick: () => {
          if (!confirm('Reset Studio options and remove all Studio images?')) return;
          localStorage.removeItem(KEY); localStorage.removeItem(IMG_KEY); location.reload();
        } }, 'Reset all')),
      status);

    const tab = el('button', { type: 'button', class: 'studio-tab', onclick: () => document.body.classList.remove('studio-closed') }, 'Studio ✦');
    document.head.append(el('style', {}, CSS));
    document.body.classList.add('has-studio');
    document.body.append(panel, tab);
  }

  const CSS = `
  .has-studio { padding-right: 340px; }
  .has-studio.studio-closed { padding-right: 0; }
  .studio { position: fixed; top: 0; right: 0; bottom: 0; width: 340px; z-index: 70; overflow-y: auto; background: #161b1f; color: #e8ecee;
    font: 13px/1.4 Inter, system-ui, sans-serif; padding: 16px 16px 80px; box-shadow: -8px 0 30px rgba(0,0,0,.25); }
  .studio-closed .studio { display: none; }
  .studio-tab { display: none; position: fixed; right: 0; top: 40%; z-index: 70; writing-mode: vertical-rl; background: #bf5700; color: #fff;
    border: 0; padding: 14px 8px; border-radius: 8px 0 0 8px; font: 600 13px Inter, sans-serif; cursor: pointer; }
  .studio-closed .studio-tab { display: block; }
  .st-head { display: flex; justify-content: space-between; align-items: center; font-size: 16px; }
  .st-note { color: #9aa8b0; margin: 6px 0 12px; }
  .studio h4 { margin: 20px 0 8px; font-size: 11px; text-transform: uppercase; letter-spacing: .12em; color: #f08a3c; }
  .studio select, .studio input[type=color] { width: 100%; background: #222a30; color: #fff; border: 1px solid #36424b; border-radius: 6px; padding: 6px 8px; font: inherit; }
  .studio input[type=color] { height: 34px; padding: 2px; }
  .st-field { display: grid; gap: 4px; margin-bottom: 10px; }
  .st-field span { color: #b8c3c9; }
  .st-check { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; color: #b8c3c9; }
  .st-slots { display: grid; gap: 8px; }
  .st-slot { display: grid; grid-template-columns: 56px 1fr; gap: 10px; align-items: center; }
  .st-thumb { width: 56px; height: 42px; border-radius: 6px; background: #222a30; display: grid; place-items: center; overflow: hidden; color: #66747d; font-size: 10px; }
  .st-thumb img { width: 100%; height: 100%; object-fit: cover; }
  .st-slot-text span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; color: #d6dde1; }
  .st-mini { background: #2a343b; color: #fff; border: 1px solid #3b4851; border-radius: 6px; padding: 4px 10px; font: inherit; cursor: pointer; margin: 4px 4px 0 0; }
  .st-mini:hover { background: #34414a; }
  .st-mini.danger { border-color: #8a3b2a; }
  .st-actions { display: flex; flex-wrap: wrap; }
  .st-status { display: block; margin-top: 8px; color: #8fd19e; }
  @media (max-width: 900px) { .has-studio { padding-right: 0; } .studio { width: 100%; top: auto; height: 55vh; } }
  `;

  window.LabStudio = { init };
})();
