/*
 * hero.js: animated, artistic hero backgrounds drawn on a <canvas>.
 *   beam   - a collimated atomic beam crossing a laser; excited atoms spiral off
 *   swirl  - atoms carried along swirling flow lines
 *   orbits - an abstract atom: tilted orbits with drifting atoms around it
 * Still versions (drawn once, no motion):
 *   exposure - a "long exposure" photo of the beam and the spiralling excited atoms
 *   field    - electric field lines between a few charges
 *   levels   - cesium three-photon Rydberg excitation (852 / 1470 / 782 nm) to 41P3/2,
 *              with the Rydberg series crowding toward the ionization limit
 * Colours come from the page's CSS variables, so every theme "UT-ifies" the image.
 *
 * Trails: every frame the canvas is fully repainted and each atom's recent path is
 * redrawn from a short position history. (Fading the previous frame with a
 * translucent fill would leave faint "burned-in" ghosts, because 8-bit colour
 * rounding stops the fade just short of the background.)
 * Honors prefers-reduced-motion by drawing one settled frame and stopping.
 */
(function () {
  const BUCKETS = 5; // trail segments are batched into this many opacity steps

  // ---------- Still (non-animated) graphics ----------
  // Drawn once with a fixed random seed, so the picture is the same on every visit,
  // and redrawn only when the hero changes size.
  function seeded(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const STILLS = {
    // Long exposure of the atomic beam: straight streaks, and spirals where atoms cross the laser.
    exposure(ctx, W, H, c, rand) {
      const g = () => (rand() + rand() + rand() - 1.5) / 1.5;
      const lx = W * 0.6, by = H * 0.66;
      const band = ctx.createLinearGradient(lx - 60, 0, lx + 60, 0);
      band.addColorStop(0, 'transparent'); band.addColorStop(0.5, c.accent); band.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.16; ctx.fillStyle = band; ctx.fillRect(lx - 60, 0, 120, H);
      ctx.lineCap = 'round';
      for (let i = 0; i < 260; i++) {
        const y = by + g() * H * 0.06, x0 = rand() * W * 0.3 - 40, x1 = x0 + W * (0.4 + rand() * 0.8);
        ctx.globalAlpha = 0.05 + rand() * 0.12; ctx.strokeStyle = c.ink; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y + g() * 4); ctx.stroke();
      }
      for (let i = 0; i < 70; i++) {
        let cx = lx, cy = by + g() * H * 0.05, a = rand() * 6.28, r = 2;
        const vx = 0.8 + rand() * 1.2, steps = 160 + rand() * 260;
        ctx.strokeStyle = c.accent; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, cy);
        for (let k = 0; k < steps; k++) {
          cx += vx; cy -= 0.45 + g() * 0.2; r += 0.32; a += 0.06 - Math.min(0.04, r / 5000);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6);
        }
        ctx.globalAlpha = 0.18 + rand() * 0.3; ctx.stroke();
      }
    },

    // Electric field lines between charges: the thing a Rydberg sensor measures.
    field(ctx, W, H, c, rand) {
      const q = [
        { x: W * 0.62, y: H * 0.42, s: 1 }, { x: W * 0.86, y: H * 0.62, s: -1 },
        { x: W * 0.78, y: H * 0.22, s: -0.6 }, { x: W * 0.7, y: H * 0.85, s: 0.5 },
      ];
      const E = (x, y) => {
        let ex = 0, ey = 0;
        for (const p of q) {
          const dx = x - p.x, dy = y - p.y, r2 = dx * dx + dy * dy + 40, r3 = r2 * Math.sqrt(r2);
          ex += p.s * dx / r3; ey += p.s * dy / r3;
        }
        return [ex, ey];
      };
      ctx.lineWidth = 1; ctx.lineCap = 'round';
      q.filter((p) => p.s > 0).forEach((p) => {
        const n = Math.round(36 * p.s);
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + rand() * 0.05;
          let x = p.x + Math.cos(ang) * 6, y = p.y + Math.sin(ang) * 6;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let k = 0; k < 900; k++) {
            const [ex, ey] = E(x, y), m = Math.hypot(ex, ey) || 1;
            x += (ex / m) * 3; y += (ey / m) * 3;
            ctx.lineTo(x, y);
            if (x < -50 || x > W + 50 || y < -50 || y > H + 50) break;
            if (q.some((o) => o.s < 0 && Math.hypot(x - o.x, y - o.y) < 6)) break;
          }
          const hot = i % 6 === 0;
          ctx.strokeStyle = hot ? c.accent : c.ink; ctx.globalAlpha = hot ? 0.55 : 0.16; ctx.stroke();
        }
      });
      for (const p of q) {
        ctx.fillStyle = p.s > 0 ? c.accent : c.ink;
        ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.arc(p.x, p.y, 16 * Math.abs(p.s) + 6, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.28); ctx.fill();
      }
    },

    // Cesium three-photon Rydberg excitation, drawn from real level energies:
    //   6S1/2 -(852 nm)-> 6P3/2 -(1470 nm)-> 7S1/2 -(782 nm)-> 41P3/2
    // Energies in cm^-1; Rydberg levels from the quantum-defect formula
    //   E(nP3/2) = IE - Ry_Cs / (n - delta)^2.
    // The energy axis is compressed (sqrt of distance below the ionization limit) so the
    // Rydberg series has room to crowd visibly toward the limit; order and ratios are kept.
    // A "lens" magnifies the levels around n = 41, where the third photon lands.
    levels(ctx, W, H, c, rand) {
      const IE = 31406.468, RY = 109736.86, DELTA_P = 3.5590587, N = 41;
      const E6P = 11732.307, E7S = 18535.529;
      const En = (n) => IE - RY / (n - DELTA_P) ** 2;
      const lam = (dE) => Math.round(1e7 / dE); // nm

      const L = W * 0.55, R = W * 0.95, w = R - L;
      const yB = H * 0.8, yT = H * 0.13;
      const yOf = (E) => yT + (yB - yT) * Math.sqrt(Math.max(0, (IE - E) / IE));
      const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
      const label = (txt, x, y, color, alpha, size, align) => {
        ctx.font = `600 ${size || 12}px ${font}`; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.fillText(txt, x, y);
      };
      const line = (x0, x1, y, color, alpha, width) => {
        ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      };
      // A photon: a glowing wavy line whose wiggle period scales with its wavelength.
      const photon = (x, y0, y1, nm, labelLeft) => {
        const period = nm / 48, amp = 5, len = y0 - y1;
        const path = new Path2D();
        path.moveTo(x, y0);
        for (let d = 0; d <= len - 14; d += 1) path.lineTo(x + Math.sin((d / period) * Math.PI * 2) * amp, y0 - d);
        ctx.strokeStyle = c.accent; ctx.lineCap = 'round';
        ctx.globalAlpha = 0.16; ctx.lineWidth = 9; ctx.stroke(path);
        ctx.globalAlpha = 0.95; ctx.lineWidth = 1.8; ctx.stroke(path);
        ctx.fillStyle = c.accent; ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x - 6, y1 + 13); ctx.lineTo(x + 6, y1 + 13); ctx.fill();
        label(nm + ' nm', labelLeft ? x - 14 : x + 14, (y0 + y1) / 2, c.accent, 0.95, 12, labelLeft ? 'right' : 'left');
      };

      // Faint concentric shells behind everything: the swollen Rydberg orbit (size ~ n^2).
      const yN = yOf(En(N));
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        ctx.globalAlpha = 0.035 + rand() * 0.03;
        ctx.beginPath(); ctx.ellipse(L + w * 0.62, yN, w * (0.18 + k * 0.13), H * (0.06 + k * 0.05), -0.12, 0, Math.PI * 2); ctx.stroke();
      }

      // Ionization limit
      ctx.setLineDash([5, 6]);
      line(L + w * 0.45, R, yT, c.accent, 0.6, 1);
      ctx.setLineDash([]);
      label('ionization limit', R, yT - 12, c.ink, 0.45, 11, 'right');

      // Rydberg nP series crowding toward the limit
      for (let n = 12; n <= 120; n++) {
        const y = yOf(En(n));
        const a = n === N ? 0 : Math.max(0.05, 0.42 - (n - 12) / 160);
        if (a) line(L + w * 0.5, R, y, c.ink, a, 1);
      }

      // Low-lying levels, staggered like a level diagram
      const lv = [
        { E: 0, x0: 0.0, x1: 0.42, name: '6S₁/₂' },
        { E: E6P, x0: 0.2, x1: 0.56, name: '6P₃/₂' },
        { E: E7S, x0: 0.36, x1: 0.72, name: '7S₁/₂' },
      ];
      for (const l of lv) {
        const y = yOf(l.E);
        line(L + w * l.x0, L + w * l.x1, y, c.ink, 0.75, 2);
        label(l.name, L + w * l.x0, y + 15, c.ink, 0.7, 12);
      }

      // The three photons
      photon(L + w * 0.3, yOf(0), yOf(E6P), lam(E6P));
      photon(L + w * 0.46, yOf(E6P), yOf(E7S), lam(E7S - E6P));
      photon(L + w * 0.64, yOf(E7S), yN, lam(En(N) - E7S), true);

      // The target level, with a glow
      const gx = L + w * 0.64;
      const glow = ctx.createRadialGradient(gx, yN, 0, gx, yN, 60);
      glow.addColorStop(0, c.accent); glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.35; ctx.fillStyle = glow; ctx.fillRect(gx - 60, yN - 60, 120, 120);
      line(L + w * 0.5, R, yN, c.accent, 1, 2);

      // Lens: magnify n = 37..45 so n = 41 is resolved from its neighbours
      // In the empty pocket right of the 782 nm photon, below the Rydberg series: never under the hero text.
      const lr = Math.min(w * 0.14, H * 0.13), lx = L + w * 0.84, ly = yT + (yB - yT) * 0.43;
      ctx.globalAlpha = 0.5; ctx.strokeStyle = c.ink; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
      for (const th of [-2.5, -1.2]) {
        ctx.beginPath(); ctx.moveTo(lx + lr * Math.cos(th), ly + lr * Math.sin(th)); ctx.lineTo(gx + 4, yN + 1); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.save();
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.clip();
      ctx.globalAlpha = 0.92; ctx.fillStyle = c.bg; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      const eLo = En(37), eHi = En(45);
      const yL = (E) => ly + lr * 0.8 - ((E - eLo) / (eHi - eLo)) * lr * 1.6;
      for (let n = 37; n <= 45; n++) {
        const y = yL(En(n)), hit = n === N;
        line(lx - lr, lx + lr, y, hit ? c.accent : c.ink, hit ? 1 : 0.35, hit ? 2.2 : 1);
        label(String(n), lx - lr * 0.62, y - 8, hit ? c.accent : c.ink, hit ? 1 : 0.4, 10, 'right');
      }
      // the third photon arriving inside the lens
      const pth = new Path2D(); const yHit = yL(En(N));
      pth.moveTo(lx + lr * 0.15, ly + lr);
      for (let d = 0; d <= ly + lr - yHit - 12; d++) pth.lineTo(lx + lr * 0.15 + Math.sin((d / (782 / 48)) * Math.PI * 2) * 5, ly + lr - d);
      ctx.strokeStyle = c.accent; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.8; ctx.stroke(pth);
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(lx + lr * 0.15, yHit); ctx.lineTo(lx + lr * 0.15 - 6, yHit + 13); ctx.lineTo(lx + lr * 0.15 + 6, yHit + 13); ctx.fill();
      label(N + 'P₃/₂', lx + lr * 0.32, yHit - 10, c.accent, 1, 13);
      ctx.restore();
      ctx.globalAlpha = 0.7; ctx.strokeStyle = c.ink; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.15; ctx.lineWidth = 6; ctx.stroke();
      label('Cs', lx - lr * 0.7, ly - lr * 1.12, c.ink, 0.5, 11);
      ctx.globalAlpha = 1;
    },
  };

  function drawStill(canvas, mode) {
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const colors = {
      bg: css.getPropertyValue('--hero-bg').trim() || '#1b2228',
      accent: css.getPropertyValue('--accent').trim() || '#bf5700',
      ink: css.getPropertyValue('--hero-particle').trim() || '#ffffff',
    };
    function draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, W, H);
      STILLS[mode](ctx, W, H, colors, seeded(7));
      ctx.globalAlpha = 1;
    }
    draw();
    // Web fonts may finish loading after the first paint; redraw so labels use them.
    if (document.fonts) document.fonts.ready.then(draw);
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }

  function start(canvas, mode) {
    if (STILLS[mode]) return drawStill(canvas, mode);
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const bg = css.getPropertyValue('--hero-bg').trim() || '#1b2228';
    const accent = css.getPropertyValue('--accent').trim() || '#bf5700';
    const ink = css.getPropertyValue('--hero-particle').trim() || '#ffffff';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, raf = 0, t = 0, parts = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const TRAIL = { beam: 9, swirl: 75, orbits: 16 }[mode] || 12;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      init();
    }

    function init() {
      const n = Math.round(Math.min(mode === 'swirl' ? 340 : 420, (W * H) / (mode === 'swirl' ? 4500 : 4500)));
      parts = [];
      for (let i = 0; i < n; i++) parts.push(spawn(true));
    }

    function spawn(anywhere) {
      const p = { trail: [] };
      if (mode === 'beam') {
        return Object.assign(p, { x: anywhere ? rnd(-W * 0.1, W) : rnd(-60, 0), y: H * 0.66 + gauss() * H * 0.06,
          vx: rnd(1.4, 3.2), vy: gauss() * 0.05, ex: false, a: 0, r: 0, cx: 0, cy: 0, life: 0 });
      }
      if (mode === 'swirl') return Object.assign(p, { x: rnd(0, W), y: rnd(0, H), life: rnd(400, 900), hot: Math.random() < 0.25 });
      return Object.assign(p, { a: rnd(0, Math.PI * 2), r: rnd(0.15, 0.75), s: rnd(0.0008, 0.003) * (Math.random() < 0.5 ? -1 : 1),
        tilt: rnd(0, Math.PI), hot: Math.random() < 0.3 });
    }

    function remember(p, x, y, max) {
      p.trail.push(x, y);
      if (p.trail.length > max * 2) p.trail.splice(0, 2);
    }

    // Draw many trails at once: one path per (colour, opacity step).
    function drawTrails(list, color, width, alpha, ramp = 1.6) {
      const paths = Array.from({ length: BUCKETS }, () => new Path2D());
      for (const p of list) {
        const tr = p.trail, n = tr.length / 2;
        for (let i = 1; i < n; i++) {
          const b = Math.min(BUCKETS - 1, Math.floor((i / n) * BUCKETS));
          paths[b].moveTo(tr[(i - 1) * 2], tr[(i - 1) * 2 + 1]);
          paths[b].lineTo(tr[i * 2], tr[i * 2 + 1]);
        }
      }
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
      paths.forEach((path, b) => { ctx.globalAlpha = alpha * ((b + 1) / BUCKETS) ** ramp; ctx.stroke(path); });
      ctx.globalAlpha = 1;
    }

    function dots(list, color, r, alpha, halo) {
      const core = new Path2D(), glow = new Path2D();
      for (const p of list) {
        const n = p.trail.length;
        if (!n) continue;
        const x = p.trail[n - 2], y = p.trail[n - 1];
        core.moveTo(x + r, y); core.arc(x, y, r, 0, Math.PI * 2);
        if (halo) { glow.moveTo(x + r * 3, y); glow.arc(x, y, r * 3, 0, Math.PI * 2); }
      }
      ctx.fillStyle = color;
      if (halo) { ctx.globalAlpha = alpha * 0.22; ctx.fill(glow); }
      ctx.globalAlpha = alpha; ctx.fill(core); ctx.globalAlpha = 1;
    }

    function clear() { ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }

    function frameBeam() {
      clear();
      const lx = W * 0.6;
      const g = ctx.createLinearGradient(lx - 40, 0, lx + 40, 0);
      g.addColorStop(0, 'transparent'); g.addColorStop(0.5, accent); g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.12 + 0.04 * Math.sin(t / 30); ctx.fillStyle = g; ctx.fillRect(lx - 40, 0, 80, H); ctx.globalAlpha = 1;
      const cold = [], hot = [];
      for (let i = 0; i < parts.length; i++) {
        let p = parts[i];
        if (!p.ex) {
          p.x += p.vx; p.y += p.vy;
          if (Math.abs(p.x - lx) < p.vx && Math.random() < 0.5) {
            p.ex = true; p.cx = p.x; p.cy = p.y; p.a = rnd(0, 6.28); p.r = 2; p.trail = [];
          }
          remember(p, p.x, p.y, TRAIL);
        } else {
          p.life++; p.cx += p.vx * 0.55; p.cy += -0.45 + gauss() * 0.25;
          p.r += 0.32; p.a += 0.06 - Math.min(0.04, p.r / 5000);
          p.x = p.cx + Math.cos(p.a) * p.r; p.y = p.cy + Math.sin(p.a) * p.r * 0.6;
          remember(p, p.x, p.y, 34);
        }
        if (p.x > W + 40 || p.y < -60 || p.y > H + 60 || p.life > 420) p = parts[i] = spawn(false);
        (p.ex ? hot : cold).push(p);
      }
      drawTrails(cold, ink, 1.1, 0.55);
      dots(cold, ink, 1.2, 0.8);
      // Excited atoms fade out over their life: draw in a few age groups.
      for (let k = 0; k < 4; k++) {
        const group = hot.filter((p) => Math.min(3, Math.floor(p.life / 105)) === k);
        const fadeOut = 1 - k / 4;
        drawTrails(group, accent, 1.7, 0.9 * fadeOut);
        dots(group, accent, 2.1, fadeOut, true);
      }
    }

    function frameSwirl() {
      clear();
      const s = 0.0028;
      const cold = [], hot = [];
      for (let i = 0; i < parts.length; i++) {
        let p = parts[i];
        // Gentle, slowly evolving waves (large curl amplitudes and fast motion read as dizzying).
        const ang = Math.sin(p.x * s + t * 0.0012) * 1.3 + Math.cos(p.y * s * 1.3 - t * 0.0009) * 1.3 + Math.sin((p.x + p.y) * s * 0.5) * 0.6;
        p.x += Math.cos(ang) * 0.55 + 0.35; p.y += Math.sin(ang) * 0.55; p.life--;
        remember(p, p.x, p.y, TRAIL);
        if (p.life < 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) p = parts[i] = spawn(true);
        (p.hot ? hot : cold).push(p);
      }
      // Linear fade so the slow, curving path reads as a soft swirl.
      drawTrails(cold, ink, 1, 0.4, 1);
      drawTrails(hot, accent, 1.3, 0.8, 1);
      dots(cold, ink, 1, 0.5);
      dots(hot, accent, 1.5, 0.95, true);
    }

    function frameOrbits() {
      clear();
      const cx = W * 0.7, cy = H * 0.5, R = Math.min(W, H) * 0.55;
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.strokeStyle = k === 1 ? accent : ink; ctx.globalAlpha = 0.12;
        ctx.ellipse(cx, cy, R * (0.5 + k * 0.2), R * 0.16, t * 0.0015 + k * 1.05, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.15; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(cx, cy, 18 + Math.sin(t / 25) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 5 + Math.sin(t / 25), 0, Math.PI * 2); ctx.fill();
      const cold = [], hot = [];
      for (const p of parts) {
        p.a += p.s;
        const rx = Math.cos(p.a) * R * p.r, ry = Math.sin(p.a) * R * p.r * 0.32;
        remember(p, cx + rx * Math.cos(p.tilt) - ry * Math.sin(p.tilt), cy + rx * Math.sin(p.tilt) + ry * Math.cos(p.tilt), TRAIL);
        (p.hot ? hot : cold).push(p);
      }
      drawTrails(cold, ink, 1, 0.35);
      drawTrails(hot, accent, 1.3, 0.8);
      dots(cold, ink, 1.1, 0.55);
      dots(hot, accent, 1.7, 0.95, true);
    }

    const frame = { beam: frameBeam, swirl: frameSwirl, orbits: frameOrbits }[mode] || frameBeam;
    function loop() { t++; frame(); raf = requestAnimationFrame(loop); }

    size();
    if (reduce) { for (let i = 0; i < 160; i++) { t++; frame(); } }
    else loop();
    const ro = new ResizeObserver(() => { size(); if (reduce) for (let i = 0; i < 160; i++) { t++; frame(); } });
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

  window.LabHero = { start, MODES: ['beam', 'swirl', 'orbits'], STILLS: Object.keys(STILLS) };
})();
