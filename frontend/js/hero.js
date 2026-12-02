/*
 * hero.js: animated, artistic hero backgrounds drawn on a <canvas>.
 *   beam   - a collimated atomic beam crossing a laser; excited atoms spiral off
 *   swirl  - atoms carried along swirling flow lines
 *   orbits - an abstract atom: tilted orbits with drifting atoms around it
 * Colours come from the page's CSS variables, so every theme "UT-ifies" the image.
 * Honors prefers-reduced-motion by drawing one settled frame and stopping.
 */
(function () {
  function start(canvas, mode) {
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const bg = css.getPropertyValue('--hero-bg').trim() || '#1b2228';
    const accent = css.getPropertyValue('--accent').trim() || '#bf5700';
    const ink = css.getPropertyValue('--hero-particle').trim() || '#ffffff';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, raf = 0, t = 0, parts = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      init();
    }

    function init() {
      const n = Math.round(Math.min(mode === 'swirl' ? 700 : 420, (W * H) / (mode === 'swirl' ? 2500 : 4500)));
      parts = [];
      for (let i = 0; i < n; i++) parts.push(spawn(true));
    }

    function spawn(anywhere) {
      if (mode === 'beam') {
        return { x: anywhere ? rnd(-W * 0.1, W) : rnd(-60, 0), y: H * 0.66 + gauss() * H * 0.06,
          vx: rnd(1.4, 3.2), vy: gauss() * 0.05, ex: false, a: 0, r: 0, cx: 0, cy: 0, life: 0 };
      }
      if (mode === 'swirl') return { x: rnd(0, W), y: rnd(0, H), life: rnd(0, 400), hot: Math.random() < 0.25 };
      return { a: rnd(0, Math.PI * 2), r: rnd(0.15, 0.75), s: rnd(0.0008, 0.003) * (Math.random() < 0.5 ? -1 : 1), tilt: rnd(0, Math.PI), hot: Math.random() < 0.3 };
    }

    function dot(x, y, r, color, glow) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = glow || 0; ctx.fill(); ctx.shadowBlur = 0;
    }

    function fade(alpha) { ctx.globalAlpha = alpha; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }

    function frameBeam() {
      fade(0.09);
      const lx = W * 0.6;
      const g = ctx.createLinearGradient(lx - 40, 0, lx + 40, 0);
      g.addColorStop(0, 'transparent'); g.addColorStop(0.5, accent); g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.05 + 0.02 * Math.sin(t / 30); ctx.fillStyle = g; ctx.fillRect(lx - 40, 0, 80, H); ctx.globalAlpha = 1;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!p.ex) {
          p.x += p.vx; p.y += p.vy;
          if (Math.abs(p.x - lx) < p.vx && Math.random() < 0.5) { p.ex = true; p.cx = p.x; p.cy = p.y; p.a = rnd(0, 6.28); p.r = 2; }
          ctx.globalAlpha = 0.75; dot(p.x, p.y, 1.3, ink); ctx.globalAlpha = 1;
        } else {
          p.life++; p.cx += p.vx * 0.55; p.cy += -0.45 + gauss() * 0.25;
          p.r += 0.32; p.a += 0.06 - Math.min(0.04, p.r / 5000);
          p.x = p.cx + Math.cos(p.a) * p.r; p.y = p.cy + Math.sin(p.a) * p.r * 0.6;
          ctx.globalAlpha = Math.max(0, 1 - p.life / 420); dot(p.x, p.y, 1.9, accent, 10); ctx.globalAlpha = 1;
        }
        if (p.x > W + 40 || p.y < -60 || p.y > H + 60 || p.life > 420) parts[i] = spawn(false);
      }
    }

    function frameSwirl() {
      fade(0.035);
      const s = 0.0028;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const ang = Math.sin(p.x * s + t * 0.004) * 2.4 + Math.cos(p.y * s * 1.3 - t * 0.003) * 2.4 + Math.sin((p.x + p.y) * s * 0.5) * 1.2;
        p.x += Math.cos(ang) * 1.5 + 0.6; p.y += Math.sin(ang) * 1.5; p.life--;
        ctx.globalAlpha = p.hot ? 0.9 : 0.45;
        dot(p.x, p.y, p.hot ? 1.5 : 1, p.hot ? accent : ink, p.hot ? 6 : 0);
        if (p.life < 0 || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) { parts[i] = spawn(true); parts[i].life = rnd(150, 400); }
      }
      ctx.globalAlpha = 1;
    }

    function frameOrbits() {
      fade(0.14);
      const cx = W * 0.7, cy = H * 0.5, R = Math.min(W, H) * 0.55;
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.strokeStyle = k === 1 ? accent : ink; ctx.globalAlpha = 0.06;
        ctx.ellipse(cx, cy, R * (0.5 + k * 0.2), R * 0.16, t * 0.0015 + k * 1.05, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      dot(cx, cy, 5 + Math.sin(t / 25), accent, 30);
      for (const p of parts) {
        p.a += p.s;
        const rx = Math.cos(p.a) * R * p.r, ry = Math.sin(p.a) * R * p.r * 0.32;
        const x = cx + rx * Math.cos(p.tilt) - ry * Math.sin(p.tilt);
        const y = cy + rx * Math.sin(p.tilt) + ry * Math.cos(p.tilt);
        ctx.globalAlpha = p.hot ? 0.9 : 0.5; dot(x, y, p.hot ? 1.8 : 1.1, p.hot ? accent : ink, p.hot ? 8 : 0);
      }
      ctx.globalAlpha = 1;
    }

    const frame = { beam: frameBeam, swirl: frameSwirl, orbits: frameOrbits }[mode] || frameBeam;
    function loop() { t++; frame(); raf = requestAnimationFrame(loop); }

    size();
    if (reduce) { for (let i = 0; i < 160; i++) { t++; frame(); } }
    else loop();
    const ro = new ResizeObserver(() => size());
    ro.observe(canvas);
    // Pause when the hero scrolls out of view.
    const io = new IntersectionObserver(([e]) => {
      if (reduce) return;
      if (e.isIntersecting && !raf) loop();
      else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(canvas);
    return () => { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); };
  }

  window.LabHero = { start, MODES: ['beam', 'swirl', 'orbits'] };
})();
