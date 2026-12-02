/*
 * render.js: small DOM helpers shared by the site and the admin.
 * All text goes through textContent, so content can't inject HTML.
 */
(function () {
  // Where the site root is, relative to the current page ('./' on the site, '../' in /admin/).
  const BASE = window.LAB_BASE || './';

  function el(tag, attrs, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return e;
  }

  // Blank lines become paragraphs; single newlines become <br>.
  function paras(text, cls) {
    const box = el('div', { class: cls || 'prose' });
    String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).forEach((p) => {
      const para = el('p');
      p.split('\n').forEach((line, i) => { if (i) para.append(el('br')); para.append(line); });
      box.append(para);
    });
    return box;
  }

  // Allow only safe URLs. Site paths ("/uploads/x.png") are resolved against BASE so the
  // site also works from a sub-folder (e.g. GitHub Pages at /Kunz_Lab_Website/).
  function url(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^data:image\/(png|jpe?g|gif|webp);/i.test(u)) return u;
    if (/^(https?:|mailto:|#)/i.test(u)) return u;
    if (/^\/[^/]/.test(u)) return BASE + u.slice(1);
    if (/^(\.\/|\.\.\/)/.test(u) || /^[\w\-./]+$/.test(u)) return u;
    return '';
  }

  // Emails arrive masked as "enc:" + base64(reversed) so plain-text scrapers can't read them.
  function decodeEmail(s) {
    s = String(s || '');
    if (!s.startsWith('enc:')) return s;
    try { return atob(s.slice(4)).split('').reverse().join(''); } catch (e) { return ''; }
  }

  // A mail link whose address only becomes a real mailto: when someone points at it.
  // The "@" is drawn by CSS, so the address never appears as one string in the page text.
  function emailLink(raw, label) {
    const addr = decodeEmail(raw);
    if (!addr || !addr.includes('@')) return null;
    const [user, domain] = addr.split('@');
    const a = el('a', { class: 'email', href: '#', title: 'Send email' },
      label || [el('span', {}, user), el('span', { class: 'at', 'aria-label': 'at' }), el('span', {}, domain)]);
    const arm = () => { a.href = 'mailto:' + addr; };
    a.addEventListener('pointerenter', arm);
    a.addEventListener('focus', arm);
    a.addEventListener('click', (e) => { if (a.getAttribute('href') === '#') { e.preventDefault(); location.href = 'mailto:' + addr; } });
    return a;
  }

  function fmtDate(d) {
    if (!d) return '';
    if (/^\d{4}-\d{2}$/.test(d)) {
      const m = new Date(d + '-15T12:00:00');
      return isNaN(m) ? d : m.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
    }
    const dt = new Date(d + 'T12:00:00');
    return isNaN(dt) ? d : dt.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function fullName(m) { return [m.title, m.name].filter(Boolean).join(' '); }

  function initials(name) {
    return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  function avatar(m, cls) {
    const src = url(m.photo);
    if (src) return el('img', { class: 'avatar ' + (cls || ''), src, alt: fullName(m), loading: 'lazy' });
    return el('div', { class: 'avatar avatar-initials ' + (cls || ''), 'aria-hidden': 'true' }, initials(m.name));
  }

  window.LabRender = { el, paras, url, decodeEmail, emailLink, fmtDate, fullName, initials, avatar, BASE };
})();
