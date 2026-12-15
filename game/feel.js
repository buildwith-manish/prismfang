/* Prismfang game feel (v2.3). Plain script, loaded before the game bundle; addon.js calls
   window.PF_feel(engine) from the same __pf hook. Everything here wraps engine methods, so
   gameplay, physics and scoring are untouched: this only adds freeze, shake, flashes, particles
   and sound. Honours the engine's reduce-motion setting. */
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const MAX_FX = 40;            // hard cap on live effects (cheap phones)

  window.PF_feel = function feel(e) {
    const S = { chain: 0, lastHit: 0, lastFreeze: 0 };
    const fx = [];              // { k:'flash', x, y, r, life, max, hue, a }
    const calm = () => !!e.reduceMotion;
    const lite = () => e.particleCap < 420; // the engine lowers this when frames drop
    const hueRgb = (h) => {     // hsl(h,95%,70%) -> "r,g,b" for glows and the engine's rings
      const f = (n) => { const k = (n + h / 30) % 12; return 0.7 - 0.285 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
      return [f(0), f(8), f(4)].map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',');
    };

    /* ---- glow sprites, cached per hue bucket ---- */
    const glows = new Map();
    const glow = (hue) => {
      const key = hue == null ? -1 : Math.round(hue / 12);
      let c = glows.get(key);
      if (c) return c;
      c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      const col = hue == null ? '255,255,255' : hueRgb(key * 12);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.25, `rgba(${col},0.75)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      glows.set(key, c);
      return c;
    };

    const add = (o) => { if (fx.length < MAX_FX) fx.push({ ...o, max: o.life }); };

    /* ---- impact: runs once for every tile that really lost HP ---- */
    const impact = (t, x, y, broke) => {
      const t0 = performance.now();
      if (t0 - S.lastHit > 1800) S.chain = 0;       // a quiet moment ends the chain
      S.lastHit = t0;
      const n = S.chain;                            // hits so far in this chain
      const k = clamp(n / 10, 0, 1);
      const big = t.kind === 'boss' || t.kind === 'devourer';

      if (!calm()) {
        // freeze: 30-42 ms for a hit, 46-60 ms for a break; never back to back
        const ms = broke ? 46 + 14 * k : 30 + 12 * k;
        if (t0 - S.lastFreeze > (broke ? 70 : 110)) {
          e.hitstop = Math.max(e.hitstop || 0, ms / 1000);
          S.lastFreeze = t0;
        }
        // shake grows with the chain (the engine multiplies it by 8 px)
        const sh = broke ? 0.2 + 0.03 * Math.min(e.combo || 0, 10) : 0.09 + 0.022 * Math.min(n, 10);
        e.shake = Math.max(e.shake || 0, Math.min(0.55, sh));
      }

      // flash on the tile, brighter deeper into a chain
      add({ k: 'flash', x: t.x, y: t.y, r: (big ? 56 : 30) * (1 + 0.5 * k), life: 0.16, hue: null, a: 0.75 + 0.25 * k });

      // shards fly away from the hit point, along the face the blade struck
      const shy = lite() ? 0.5 : 1;
      const cnt = Math.round((3 + Math.min(n, 5)) * shy * (big ? 1.5 : 1));
      const dir = Math.atan2(y - t.y, x - t.x);
      const hue = e.hueOf ? e.hueOf(t) : 200;
      for (let i = 0; i < cnt && e.shards.length < 240; i++) {
        const a = dir + rnd(-0.85, 0.85), v = rnd(150, 320 + 20 * n), life = rnd(0.35, 0.7);
        e.shards.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, rot: rnd(0, 6.3), vr: rnd(-12, 12),
          size: rnd(3, 5.4), life, max: life, hue });
      }
      e.burst(x, y, '#ffffff', Math.round(4 * shy), 170 + 12 * n, 2);

      if (broke) breakFx(t, x, y, n, hue, big);

      S.chain++;
    };

    /* ---- a break is bigger than a hit: pop, rings, punchy score ---- */
    let pending = null;         // the engine's "+N" float, held back until we know it was a break
    const breakFx = (t, x, y, n, hue, big) => {
      const combo = Math.min(e.combo || 0, 12), k = clamp(combo / 10, 0, 1);
      add({ k: 'pop', x: t.x, y: t.y, r: (big ? 120 : 58) * (1 + 0.35 * k), life: 0.26, hue, a: 0.9 });
      add({ k: 'flash', x: t.x, y: t.y, r: (big ? 90 : 46), life: 0.12, hue: null, a: 1 });
      if (e.rings.length < 24) {
        e.rings.push({ x: t.x, y: t.y, life: 0.4, max: 0.4, r: (big ? 150 : 74) + 7 * combo, color: hueRgb(hue) });
        if (combo >= 4) e.rings.push({ x: t.x, y: t.y, life: 0.55, max: 0.55, r: (big ? 190 : 108) + 8 * combo, color: '255,226,138' });
      }
      if (pending) {
        add({ k: 'score', x: pending.x, y: pending.y - 4, text: pending.text, color: pending.color,
          size: Math.round(clamp(pending.size + 4 + 1.6 * combo, 20, 38)), life: 0.95, a: 1 });
        pending = null;
      }
    };

    const float = e.float;
    e.float = function (x, y, text, color, size) {
      if (typeof text === 'string' && /^\+\d+$/.test(text) && !pending) { pending = { x, y, text, color, size: size || 16 }; return; }
      return float.call(this, x, y, text, color, size);
    };

    const hitPrism = e.hitPrism;
    e.hitPrism = function (t, x, y, dmg) {
      const hp0 = t.hp;
      pending = null;
      const r = hitPrism.call(this, t, x, y, dmg);
      if (hp0 > 0 && t.hp < hp0) impact(t, x, y, t.hp <= 0);
      if (pending) { const q = pending; pending = null; float.call(this, q.x, q.y, q.text, q.color, q.size); } // not a break: keep the engine's float
      return r;
    };


    /* ---- sound: every hit in a chain is one step up a pentatonic ladder ---- */
    // semitones above A4 (440 Hz); two octaves of pentatonic, then it rocks between the top notes
    const LADDER = [-3, -1, 2, 4, 7, 9, 12, 14, 16];
    const step = () => (performance.now() - S.lastHit > 1800 ? 0 : S.chain);
    const semis = (n) => (n < LADDER.length ? LADDER[n] : LADDER[LADDER.length - 1 - (n & 1) * 2]);
    e.ladderRate = function () { return 2 ** (semis(step()) / 12); };   // recorded layers use this

    let lastPing = 0;
    const ping = (n, vol, dur) => {                                      // synth voice for the ladder note
      const a = e.audio;
      if (!e.sfxOn || !a || a.state === 'closed') return;                // never creates audio: sound starts after the first tap
      const t0 = performance.now();
      if (t0 - lastPing < 30) return;
      lastPing = t0;
      try {
        const f = 440 * 2 ** (semis(n) / 12), t = a.currentTime;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        g.connect(a.destination);
        for (const [m, type, amp] of [[1, 'sine', 1], [2, 'triangle', 0.35], [2.76, 'sine', 0.12]]) {
          const o = a.createOscillator(), h = a.createGain();
          o.type = type; o.frequency.value = f * m; h.gain.value = amp;
          o.connect(h).connect(g); o.start(t); o.stop(t + dur + 0.02);
        }
      } catch {}
    };

    const tone = e.tone;
    e.tone = function (name, ...rest) {
      if (name !== 'hit' && name !== 'break') return tone.call(this, name, ...rest);
      const n = step(), layered = !!(this.sfxLayers && this.sfxLayers[name] && this.sfxLayers[name].length);
      let r;
      if (name === 'break') {                       // keep the low crunch at a fixed pitch, the bell carries the melody
        const c = this.combo; this.combo = 0;
        try { r = tone.call(this, name, ...rest); } finally { this.combo = c; }
      } else r = tone.call(this, name, ...rest);
      if (!layered) ping(n, name === 'break' ? 0.1 : 0.06, name === 'break' ? 0.32 : 0.16);
      return r;
    };

    /* walls answer too: a soft tick on the note the chain is about to play */
    const stepBlade = e.stepBlade;
    e.stepBlade = function (b, dt, spawn) {
      const w0 = b.wallBounces;
      const r = stepBlade.call(this, b, dt, spawn);
      if (b.wallBounces > w0 && !b.chain && !b.ret) {
        const wx = b.x < 240 ? 8 : 472;
        if (!calm()) add({ k: 'flash', x: wx, y: b.y, r: 20, life: 0.1, hue: null, a: 0.6 });
        e.burst(wx, b.y, '#9ff6ff', lite() ? 1 : 3, 100, 1.8);
        ping(step(), 0.035, 0.1);
      }
      return r;
    };

    /* a new throw or a lost combo starts a fresh chain */
    const throwBlades = e.throwBlades;
    e.throwBlades = function (...a) { S.chain = 0; return throwBlades.apply(this, a); };
    const breakCombo = e.breakCombo;
    e.breakCombo = function (...a) { S.chain = 0; return breakCombo.apply(this, a); };
    const startRun = e.startRun;
    e.startRun = function (...a) { fx.length = 0; S.chain = 0; return startRun.apply(this, a); };

    /* ---- step and draw the effects (inside the engine's shaken canvas) ---- */
    const update = e.update;
    e.update = function (dt) {
      const r = update.call(this, dt);
      for (let i = fx.length - 1; i >= 0; i--) { fx[i].life -= dt; if (fx[i].life <= 0) fx.splice(i, 1); }
      return r;
    };

    const drawRings = e.drawRings;
    e.drawRings = function (c) {
      drawRings.call(this, c);
      if (!fx.length) return;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const f of fx) {
        const p = 1 - f.life / f.max;               // 0 -> 1
        if (f.k === 'flash') {
          const r = f.r * (0.7 + 0.5 * p);
          c.globalAlpha = f.a * (1 - p) * (1 - p);
          c.drawImage(glow(f.hue), f.x - r, f.y - r, r * 2, r * 2);
        } else if (f.k === 'pop') {
          const r = f.r * (0.45 + 0.95 * (1 - (1 - p) * (1 - p) * (1 - p)));   // fast ease-out burst
          c.globalAlpha = f.a * (1 - p) * (1 - p);
          c.drawImage(glow(f.hue), f.x - r, f.y - r, r * 2, r * 2);
        }
      }
      c.restore();
    };

    const drawShards = e.drawShards;
    e.drawShards = function (c) {
      drawShards.call(this, c);
      if (!fx.length) return;
      for (const f of fx) {
        if (f.k !== 'score') continue;
        const p = 1 - f.life / f.max;                                           // 0 -> 1
        const pop = calm() ? 1 : 1 + 0.75 * Math.max(0, 1 - p / 0.14) ** 2;     // punch in, then settle
        const rise = 38 * (1 - (1 - p) * (1 - p));
        c.save();
        c.translate(f.x, f.y - rise); c.scale(pop, pop);
        c.globalAlpha = clamp((1 - p) / 0.3, 0, 1);
        c.font = `900 ${f.size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineJoin = 'round'; c.lineWidth = Math.max(3, f.size / 5); c.strokeStyle = 'rgba(8,6,28,0.85)';
        c.strokeText(f.text, 0, 0);
        c.fillStyle = f.color; c.fillText(f.text, 0, 0);
        c.restore();
      }
    };

    e.PF_feel = { state: S, fx, add, glow, hueRgb, clamp, rnd, calm, lite }; // for later steps, #debug and tests
  };
})();
