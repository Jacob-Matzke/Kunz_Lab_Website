/*
 * app.js: the public site. One page, hash routes:
 *   #/                     home (hero, about, research cards, publications, join us)
 *   #/research             research overview          #/research/<id>   full topic page
 *   #/people  #/publications  #/connections (feature flag)  #/internal
 *
 * Views are presets of display options (see VIEWS). Pick one with ?view=rydberg|field|modern|narrative|minimal.
 * The default comes from content.site.defaultView (falls back to rydberg).
 */
(function () {
  const R = window.LabRender;
  const el = R.el;

  const VIEWS = {
    // Built around the cesium three-photon Rydberg ladder graphic: deep navy, editorial headings.
    rydberg: {
      label: 'Rydberg', theme: 'rydberg', font: 'serif', accent: '#ee8a3c', hero: 'levels', heroHeight: 'full',
      logos: 'corner', researchLayout: 'row', peopleLayout: 'tree', pubThumbs: true, density: 'compact', navStyle: 'glass',
    },
    // Built around the electric-field-lines graphic: UT charcoal hero, clean light pages.
    field: {
      label: 'Field', theme: 'field', font: 'inter', accent: '#bf5700', hero: 'field', heroHeight: 'tall',
      logos: 'corner', researchLayout: 'stack', peopleLayout: 'grid', pubThumbs: true, density: 'compact', navStyle: 'solid',
    },
    modern: {
      label: 'Modern', theme: 'modern', font: 'inter', accent: '#bf5700', hero: 'beam', heroHeight: 'tall',
      logos: 'corner', researchLayout: 'row', peopleLayout: 'tree', pubThumbs: true, density: 'compact', navStyle: 'glass',
    },
    narrative: {
      label: 'Narrative', theme: 'narrative', font: 'serif', accent: '#f08a3c', hero: 'swirl', heroHeight: 'full',
      logos: 'corner', researchLayout: 'alternating', peopleLayout: 'grid', pubThumbs: true, density: 'comfy', navStyle: 'solid',
    },
    minimal: {
      label: 'Minimal', theme: 'minimal', font: 'grotesk', accent: '#bf5700', hero: 'orbits', heroHeight: 'compact',
      logos: 'corner', researchLayout: 'stack', peopleLayout: 'list', pubThumbs: false, density: 'compact', navStyle: 'solid',
    },
  };

  const GROUP_ORDER = ['Principal Investigator', 'Postdoctoral Researchers', 'Graduate Students',
    'Undergraduate Researchers', 'Staff', 'Past Members'];

  const DEFAULT_VIEW = 'rydberg';
  const state = { content: null, view: null, viewKey: DEFAULT_VIEW, staticMode: false, stopHero: null };

  // ---------- data ----------
  async function loadContent() {
    try {
      const r = await fetch('api/content', { cache: 'no-store', credentials: 'same-origin' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) return r.json();
    } catch (e) { /* no server: static preview */ }
    state.staticMode = true;
    const r = await fetch('content.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('Could not load content (HTTP ' + r.status + ').');
    return r.json();
  }

  const img = (_key, src) => R.url(src);
  const newsOn = () => !!state.content.site.featureNews;
  const areaPages = () => (state.content.research || []).filter((r) => r.hasPage);

  // ---------- shared bits ----------
  const wrap = (...kids) => el('div', { class: 'wrap' }, ...kids);
  const band = (cls, ...kids) => el('section', { class: 'band ' + (cls || '') }, wrap(...kids));
  const head = (title, kicker, extra) => el('header', { class: 'section-head' },
    kicker ? el('span', { class: 'kicker' }, kicker) : null, el('h2', {}, title), extra || null);

  // Pick the light-on-dark version of a logo when it sits on a dark background.
  function logoSrc(_key, obj, key, onDark) {
    return R.url((onDark && obj[key + 'Dark']) || obj[key]);
  }
  const heroIsDark = () => state.view.theme !== 'minimal' || state.view.hero === 'image';
  const pageIsDark = () => state.view.theme === 'narrative' || state.view.theme === 'rydberg';

  function logoBadge(src, text) {
    return src ? el('img', { class: 'logo-img', src, alt: text }) : el('span', { class: 'logo-text' }, text);
  }

  // ---------- nav ----------
  function renderNav() {
    const s = state.content.site;
    const nav = document.getElementById('nav');
    nav.innerHTML = '';
    nav.dataset.style = state.view.navStyle;
    const pages = areaPages();
    const research = el('div', { class: 'nav-item has-menu' },
      el('a', { href: '#/research', 'data-route': 'research', 'aria-haspopup': 'true' }, 'Research',
        el('span', { class: 'chev', 'aria-hidden': 'true' }, '▾')),
      el('div', { class: 'menu', role: 'menu' },
        el('a', { href: '#/research', role: 'menuitem' }, el('span', {}, 'All research'), el('small', {}, 'Overview of every thrust')),
        pages.map((r) => el('a', { href: '#/research/' + r.id, role: 'menuitem' },
          el('span', {}, (r.shortTitle || r.title) + ' ', el('span', { class: 'go', 'aria-hidden': 'true' }, '→')),
          el('small', {}, r.summary || '')))));
    const links = [research,
      el('a', { href: '#/people', 'data-route': 'people' }, 'People'),
      el('a', { href: '#/publications', 'data-route': 'publications' }, 'Publications'),
      newsOn() ? el('a', { href: '#/connections', 'data-route': 'connections' }, 'Connections / News') : null,
      el('a', { href: '#/internal', 'data-route': 'internal' }, 'Internal')];
    const toggle = el('button', { class: 'nav-toggle', type: 'button', 'aria-label': 'Menu', 'aria-expanded': 'false',
      onclick: () => { const o = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(o)); } }, '☰');
    nav.append(el('div', { class: 'wrap nav-row' },
      el('a', { class: 'brand', href: '#/' }, el('span', { class: 'dot', 'aria-hidden': 'true' }),
        el('span', { class: 'brand-text' }, el('span', { class: 'brand-name' }, s.labName || 'Lab'),
          s.tagline ? el('small', {}, s.tagline) : null)),
      toggle,
      el('nav', { class: 'nav-links', 'aria-label': 'Main' }, links)));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) nav.classList.remove('open'); });
  }

  function markNav(route) {
    document.querySelectorAll('#nav [data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === route));
  }

  // ---------- home ----------
  function hero() {
    const s = state.content.site;
    const v = state.view;
    const imgSrc = img('hero', s.heroImage);
    const useImage = v.hero === 'image' && imgSrc;
    const canvas = useImage ? null : el('canvas', { class: 'hero-canvas', 'aria-hidden': 'true' });
    const sec = el('section', { class: 'hero', 'data-height': v.heroHeight },
      useImage ? el('div', { class: 'hero-img', style: { backgroundImage: `url("${imgSrc.replace(/"/g, '%22')}")` } }) : canvas,
      el('div', { class: 'hero-shade' }),
      wrap(el('div', { class: 'hero-inner' },
        el('p', { class: 'hero-kicker' }, [s.department, s.university].filter(Boolean).join(' · ')),
        el('h1', {}, s.heroTitle || s.labName),
        s.heroText ? el('p', { class: 'hero-text' }, s.heroText) : null,
        el('div', { class: 'hero-actions' },
          el('a', { class: 'btn btn-primary', href: '#/research' }, 'Explore our research'),
          el('a', { class: 'btn btn-ghost', href: '#join' }, 'Interested? Join us!')))),
      v.logos === 'corner' ? el('div', { class: 'hero-logos' },
        logoBadge(logoSrc('utLogo', s, 'utLogo', heroIsDark()), 'The University of Texas at Austin'),
        el('span', { class: 'logo-sep', 'aria-hidden': 'true' }),
        logoBadge(logoSrc('arlLogo', s, 'arlLogo', heroIsDark()), 'DEVCOM Army Research Laboratory')) : null);
    if (canvas) requestAnimationFrame(() => { state.stopHero = window.LabHero.start(canvas, v.hero); });
    return sec;
  }

  function researchCard(r) {
    const link = r.hasPage ? '#/research/' + r.id : '#/research?a=' + r.id;
    const src = img('research:' + r.id, r.image);
    return el('article', { class: 'rcard' },
      src ? el('a', { class: 'rcard-img', href: link, tabindex: '-1', 'aria-hidden': 'true' }, el('img', { src, alt: '', loading: 'lazy' })) : null,
      el('div', { class: 'rcard-body' },
        el('span', { class: 'kicker' }, r.shortTitle || ''),
        el('h3', {}, el('a', { href: link }, r.title)),
        el('p', {}, r.summary || ''),
        el('a', { class: 'more', href: link }, r.hasPage ? 'Read the full story →' : 'Learn more →')));
  }

  function researchCards() {
    return el('div', { class: 'rcards', 'data-layout': state.view.researchLayout }, (state.content.research || []).map(researchCard));
  }

  function pubItem(p) {
    const link = R.url(p.link);
    const thumb = img('pub:' + p.id, p.thumbnail);
    return el('li', { class: 'pub' + (state.view.pubThumbs ? ' with-thumb' : '') },
      state.view.pubThumbs ? (thumb
        ? el('img', { class: 'pub-thumb', src: thumb, alt: 'Main figure', loading: 'lazy' })
        : el('div', { class: 'pub-thumb empty', 'aria-hidden': 'true' }, 'Figure')) : null,
      el('div', { class: 'pub-text' },
        link ? el('a', { class: 'pub-title', href: link, target: '_blank', rel: 'noopener' }, p.title)
          : el('span', { class: 'pub-title' }, p.title),
        el('span', { class: 'pub-authors' }, p.authors || ''),
        el('span', { class: 'pub-venue' }, [p.venue, p.year].filter(Boolean).join(', '))));
  }

  const sortedPubs = () => [...(state.content.publications || [])].sort((a, b) => String(b.year).localeCompare(String(a.year)));

  function joinBand() {
    const k = state.content.contact || {};
    const map = R.url(k.mapLink);
    const email = R.emailLink(k.email);
    return el('section', { class: 'band dark join', id: 'join' }, wrap(el('div', { class: 'join-grid' },
      el('div', {},
        el('span', { class: 'kicker' }, 'Work with us'),
        el('h2', {}, k.joinTitle || 'Interested? Join us!'),
        R.paras(k.joinText),
        email ? el('p', {}, el('a', { class: 'btn btn-primary', href: '#', onclick: (e) => { e.preventDefault(); email.click(); } }, 'Email Dr. Kunz')) : null),
      el('div', { class: 'contact-card' },
        el('h3', {}, 'Find us'),
        el('dl', {},
          email ? [el('dt', {}, 'Email'), el('dd', {}, email)] : null,
          k.phone ? [el('dt', {}, 'Phone'), el('dd', {}, k.phone)] : null,
          k.building ? [el('dt', {}, 'Office'), el('dd', {}, k.building)] : null,
          k.address ? [el('dt', {}, 'Mail'), el('dd', {}, R.paras(k.address, 'address'))] : null),
        map ? el('a', { class: 'more', href: map, target: '_blank', rel: 'noopener' }, 'Open in Maps →') : null))));
  }

  function pageHome() {
    const s = state.content.site;
    return [
      hero(),
      el('section', { class: 'band about', id: 'about' }, wrap(el('div', { class: 'about-grid' },
        head(s.aboutTitle || 'About the Lab', 'Who we are'),
        R.paras(s.about, 'prose lead-prose')))),
      band('tint', head('Research', 'What we study',
        el('a', { class: 'more', href: '#/research' }, 'All research →')), researchCards()),
      band('', head('Recent publications', 'Selected work', el('a', { class: 'more', href: '#/publications' }, 'All publications →')),
        el('ol', { class: 'pub-list' }, sortedPubs().slice(0, 3).map(pubItem))),
      joinBand(),
    ];
  }

  // ---------- research ----------
  function pageResearch(query) {
    const list = state.content.research || [];
    const nodes = [
      el('section', { class: 'page-head' }, wrap(el('span', { class: 'kicker' }, 'Research'),
        el('h1', {}, 'What we study'),
        el('p', { class: 'page-lead' }, 'Our experiments use atoms as precise, self-calibrated probes of light and electromagnetic fields. We have three main thrusts.'),
        el('div', { class: 'jump' }, list.map((r) => el('a', { href: '#/research?a=' + r.id }, r.shortTitle || r.title))))),
      el('div', { class: 'research-long' }, list.map((r, i) => {
        const src = img('research:' + r.id, r.image);
        return el('section', { class: 'band ' + (i % 2 ? 'tint' : ''), id: 'area-' + r.id }, wrap(
          el('article', { class: 'area' + (i % 2 ? ' flip' : '') },
            src ? el('img', { class: 'area-img', src, alt: '', loading: 'lazy' }) : null,
            el('div', { class: 'area-text' },
              el('span', { class: 'kicker' }, r.shortTitle || ''),
              el('h2', {}, r.title),
              r.summary ? el('p', { class: 'lead' }, r.summary) : null,
              R.paras(r.details),
              r.hasPage ? el('a', { class: 'btn btn-primary', href: '#/research/' + r.id }, 'Read the full story →') : null))));
      })),
    ];
    if (query.a) setTimeout(() => document.getElementById('area-' + query.a)?.scrollIntoView({ behavior: 'smooth' }), 60);
    return nodes;
  }

  function pageTopic(id) {
    const r = (state.content.research || []).find((x) => x.id === id);
    if (!r || !r.hasPage) return pageResearch({ a: id });
    const sections = (state.content.researchSections || []).filter((x) => x.area === id);
    const pubs = sortedPubs().filter((p) => p.area === id);
    const src = img('research:' + r.id, r.image);
    return [
      el('section', { class: 'topic-banner' },
        src ? el('div', { class: 'topic-bg', style: { backgroundImage: `url("${src.replace(/"/g, '%22')}")` } }) : null,
        wrap(el('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, el('a', { href: '#/research' }, 'Research'), ' / ', r.shortTitle || r.title),
          el('h1', {}, r.title), r.summary ? el('p', { class: 'page-lead' }, r.summary) : null)),
      band('', el('div', { class: 'big-picture' },
        el('div', {}, el('span', { class: 'kicker' }, 'The big picture'), el('h2', {}, 'Why ' + (r.shortTitle || r.title).toLowerCase() + '?')),
        R.paras(r.pageIntro || r.details, 'prose lead-prose'))),
      sections.length ? band('tint', head('Our projects', 'How we approach it'),
        el('div', { class: 'projects' }, sections.map((p, i) => {
          const ps = img('section:' + p.id, p.image);
          return el('article', { class: 'project' + (i % 2 ? ' flip' : '') },
            ps ? el('img', { class: 'project-img', src: ps, alt: '', loading: 'lazy' }) : null,
            el('div', {}, el('h3', {}, p.heading), p.lead ? el('p', { class: 'project-lead' }, 'Led by ' + p.lead) : null, R.paras(p.body)));
        }))) : null,
      pubs.length ? band('', head('Related publications', 'Read more'), el('ol', { class: 'pub-list' }, pubs.map(pubItem))) : null,
      band('', el('p', {}, el('a', { class: 'more', href: '#/research' }, '← All research'))),
    ];
  }

  // ---------- people ----------
  // Singular labels for the small group tag on cards in the flowing grid.
  const GROUP_TAG = { 'Principal Investigator': 'Principal Investigator', 'Postdoctoral Researchers': 'Postdoc',
    'Graduate Students': 'Graduate Student', 'Undergraduate Researchers': 'Undergraduate', Staff: 'Staff' };

  function memberCard(m, compact, tag) {
    const web = R.url(m.website);
    const mail = R.emailLink(m.email, 'Email');
    return el('article', { class: 'member' + (compact ? ' compact' : '') },
      R.avatar(m),
      el('div', { class: 'member-body' },
        tag ? el('span', { class: 'group-tag' }, tag) : null,
        el('h3', {}, R.fullName(m)),
        m.role ? el('p', { class: 'role' }, m.role) : null,
        !compact && m.bio ? el('p', { class: 'bio' }, m.bio) : null,
        (mail || web) ? el('p', { class: 'member-links' }, mail, web ? el('a', { href: web, target: '_blank', rel: 'noopener' }, 'Website') : null) : null));
  }

  function groups() {
    const g = new Map(GROUP_ORDER.map((k) => [k, []]));
    (state.content.members || []).forEach((m) => {
      if (!m.name) return;
      const k = m.group === 'Alumni' ? 'Past Members' : (m.group || 'Staff');
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(m);
    });
    return g;
  }

  function pagePeople() {
    const g = groups();
    const layout = state.view.peopleLayout;
    const past = g.get('Past Members') || [];
    let body;
    if (layout === 'tree') {
      const pi = g.get('Principal Investigator') || [];
      const branches = [...g.entries()].filter(([k, l]) => l.length && k !== 'Principal Investigator' && k !== 'Past Members');
      body = el('div', { class: 'tree' },
        el('div', { class: 'tree-root' }, pi.map((m) => memberCard(m))),
        el('div', { class: 'tree-branches', style: { '--n': branches.length } }, branches.map(([k, list]) =>
          el('div', { class: 'tree-branch' }, el('h3', { class: 'branch-label' }, k), list.map((m) => memberCard(m))))));
    } else if (layout === 'grid') {
      // One continuous grid (no per-group rows), so small groups don't leave empty space.
      // Each card carries a small group tag; the PI card is wider.
      body = el('div', { class: 'people-flow' },
        [...g.entries()].filter(([k]) => k !== 'Past Members').flatMap(([k, list]) => list.map((m) => {
          const card = memberCard(m, false, GROUP_TAG[k] || k);
          if (k === 'Principal Investigator') card.classList.add('feature');
          return card;
        })));
    } else {
      body = [...g.entries()].filter(([k, l]) => l.length && k !== 'Past Members').map(([k, list]) =>
        el('div', { class: 'people-group' }, el('h3', { class: 'group-label' }, k),
          el('div', { class: 'people-' + layout }, list.map((m) => memberCard(m)))));
    }
    return [
      el('section', { class: 'page-head' }, wrap(el('span', { class: 'kicker' }, 'People'), el('h1', {}, 'Our team'))),
      el('section', { class: 'band people', 'data-layout': layout }, wrap(body)),
      past.length ? band('tint', head('Past members', 'Where they went'),
        el('div', { class: 'people-past' }, past.map((m) => memberCard(m, true)))) : null,
    ];
  }

  // ---------- publications ----------
  function pagePublications() {
    const byYear = new Map();
    sortedPubs().forEach((p) => { const y = p.year || 'Other'; if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(p); });
    return [
      el('section', { class: 'page-head' }, wrap(el('span', { class: 'kicker' }, 'Publications'), el('h1', {}, 'Papers & talks'))),
      band('', [...byYear.entries()].map(([y, list]) =>
        el('div', { class: 'pub-year' }, el('h2', {}, y), el('ol', { class: 'pub-list' }, list.map(pubItem))))),
    ];
  }

  // ---------- connections / news ----------
  function partnerTile(p, onDark) {
    const logo = logoSrc('partner:' + p.id, p, 'logo', onDark);
    const link = R.url(p.url);
    // A full wordmark already names the partner, so show just the logo.
    const inner = logo ? el('img', { src: logo, alt: p.name, loading: 'lazy' })
      : [el('span', { class: 'partner-mono' }, R.initials(p.name.replace(/\(.*\)/, ''))), el('span', {}, p.name)];
    const cls = 'partner' + (logo ? ' has-logo' : '');
    return link ? el('a', { class: cls, href: link, target: '_blank', rel: 'noopener', title: p.name }, inner) : el('div', { class: cls, title: p.name }, inner);
  }

  function pageConnections() {
    if (!newsOn()) return [el('section', { class: 'page-head' }, wrap(el('h1', {}, 'Coming soon'), el('p', {}, 'This page is not switched on yet.')))];
    const news = [...(state.content.news || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return [
      el('section', { class: 'page-head' }, wrap(el('span', { class: 'kicker' }, 'Connections / News'), el('h1', {}, 'News, partners & tools'))),
      band('', head('Latest news', 'What’s new'), el('div', { class: 'news-list' }, news.map((n) =>
        el('article', { class: 'news-item' }, el('time', { datetime: n.date }, R.fmtDate(n.date)), el('h3', {}, n.title), R.paras(n.body))))),
      band('tint', head('Partners, centers & tools', 'Connections'),
        el('div', { class: 'partners' }, (state.content.partners || []).filter((p) => p.onConnections).map((p) => partnerTile(p, pageIsDark())))),
    ];
  }

  // ---------- internal ----------
  function pageInternal() {
    const links = state.content.internalLinks;
    const byCat = new Map();
    (links || []).forEach((l) => { const c = l.category || 'Other'; if (!byCat.has(c)) byCat.set(c, []); byCat.get(c).push(l); });
    return [
      el('section', { class: 'page-head' }, wrap(el('span', { class: 'kicker' }, 'Internal'), el('h1', {}, 'Lab dashboard'),
        el('p', { class: 'page-lead' }, 'Shortcuts for lab members. Edit these in the admin editor under “Internal links”.'))),
      band('', el('div', { class: 'internal-grid' },
        el('a', { class: 'dash-card primary', href: state.staticMode ? '#/internal' : 'admin/' },
          el('strong', {}, 'Admin editor →'),
          el('span', {}, state.staticMode
            ? 'Not available in the online preview. Run the site locally (start.bat / start.command) to edit.'
            : 'Edit every page, upload photos and images, restore backups.')),
        !links ? el('div', { class: 'dash-card' }, el('strong', {}, 'Log in to see lab links'),
          el('span', {}, state.staticMode ? 'Internal links are never included in the public preview.'
            : 'Internal links are only shown after you log in on the admin page.'),
          state.staticMode ? null : el('a', { class: 'more', href: 'admin/' }, 'Log in →')) : null,
        links ? [...byCat.entries()].map(([cat, list]) => el('div', { class: 'dash-card' },
          el('span', { class: 'kicker' }, cat),
          list.map((l) => {
            const u = R.url(l.url);
            return el('div', { class: 'dash-link' },
              u ? el('a', { href: u, target: '_blank', rel: 'noopener' }, l.label + ' ↗') : el('strong', {}, l.label + ' (link not set)'),
              l.note ? el('small', {}, l.note) : null);
          }))) : null)),
    ];
  }

  // ---------- footer ----------
  function renderFooter() {
    const s = state.content.site;
    const k = state.content.contact || {};
    const f = document.getElementById('footer');
    f.innerHTML = '';
    f.append(wrap(el('div', { class: 'footer-grid' },
      el('div', {}, el('strong', { class: 'footer-name' }, s.labName),
        el('div', {}, [s.department, s.university].filter(Boolean).join(', ')),
        k.building ? el('div', {}, k.building) : null,
        R.emailLink(k.email)),
      el('div', { class: 'footer-partners' }, (state.content.partners || []).filter((p) => p.inFooter).map((p) => partnerTile(p, true))),
      el('div', { class: 'footer-note' }, '© ' + new Date().getFullYear() + ' ' + s.labName,
        s.footerText ? el('div', {}, s.footerText) : null,
        el('div', {}, el('a', { href: '#/internal' }, 'Lab members'))))));
  }

  // ---------- router ----------
  function route() {
    // In-page anchors like #join just scroll (rendering home first if needed).
    const anchor = location.hash && !location.hash.startsWith('#/') ? location.hash.slice(1) : '';
    if (anchor && document.getElementById(anchor)) {
      document.getElementById(anchor).scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (state.stopHero) { state.stopHero(); state.stopHero = null; }
    const raw = anchor ? '' : location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    const parts = path.split('/').filter(Boolean);
    let nodes; let key = parts[0] || 'home';
    switch (key) {
      case 'research': nodes = parts[1] ? pageTopic(parts[1]) : pageResearch(query); break;
      case 'people': nodes = pagePeople(); break;
      case 'publications': nodes = pagePublications(); break;
      case 'connections': nodes = pageConnections(); break;
      case 'internal': nodes = pageInternal(); break;
      default: key = 'home'; nodes = pageHome();
    }
    const main = document.getElementById('main');
    main.innerHTML = '';
    main.append(...[nodes].flat(Infinity).filter(Boolean));
    document.body.dataset.page = key;
    markNav(key);
    if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' }), 60);
    else if (!query.a) window.scrollTo({ top: 0 });
    const t = state.content.site.labName;
    document.title = key === 'home' ? t : (key[0].toUpperCase() + key.slice(1)) + ' · ' + t;
  }

  // ---------- view handling ----------
  function applyView() {
    const v = state.view;
    const h = document.documentElement;
    h.dataset.theme = v.theme; h.dataset.font = v.font; h.dataset.density = v.density;
    h.style.setProperty('--accent', v.accent);
  }

  function rerender() { applyView(); renderNav(); renderFooter(); route(); }

  function viewSwitcher() {
    const go = (k) => (e) => { e.preventDefault(); location.href = '?view=' + k + location.hash; };
    const bar = el('div', { class: 'view-switcher', role: 'navigation', 'aria-label': 'Preview views' },
      el('span', {}, 'Preview view'),
      Object.entries(VIEWS).map(([k, v]) => el('a', { href: '?view=' + k, onclick: go(k), class: k === state.viewKey ? 'on' : null }, v.label)),
      state.staticMode ? null : el('a', { href: 'admin/', class: 'admin' }, 'Admin'),
      el('button', { type: 'button', 'aria-label': 'Hide view switcher', onclick: () => bar.remove() }, '×'));
    document.body.append(bar);
  }

  async function boot() {
    try { state.content = await loadContent(); } catch (e) {
      document.getElementById('main').append(el('div', { class: 'load-error' }, el('h2', {}, 'The site could not load its content'), el('p', {}, e.message)));
      return;
    }
    state.content.site = state.content.site || {};
    const key = new URLSearchParams(location.search).get('view') || state.content.site.defaultView || DEFAULT_VIEW;
    state.viewKey = VIEWS[key] ? key : DEFAULT_VIEW;
    state.view = { ...VIEWS[state.viewKey] };
    window.addEventListener('hashchange', route);
    rerender();
    viewSwitcher();
  }

  window.LabApp = { VIEWS, state, rerender };
  boot();
})();
