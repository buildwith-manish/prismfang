/* Prismfang add-ons (v1.8). Hooks the engine through window.__pf, set in its constructor.
   Plain script, loaded before the game bundle. ?playtest=1 records a local session log. */
(() => {
  const q = new URLSearchParams(location.search);
  const PLAYTEST = q.get('playtest') === '1';
  const PORTAL = window.PF_PORTAL; // 'poki' or 'web', set only in portal builds
  const PUBLIC_URL = 'https://payranked.me/prismfang/';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  /* ---- native haptics (Capacitor); iOS Safari has no vibrate API ---- */
  const cap = window.Capacitor;
  const haptics = cap?.isNativePlatform?.() && cap.Plugins?.Haptics;
  if (haptics) Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => {
    const ms = Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p;
    (ms > 30 ? haptics.vibrate({ duration: ms }) : haptics.impact({ style: ms > 14 ? 'MEDIUM' : 'LIGHT' })).catch(() => {});
    return true;
  } });

  if ('serviceWorker' in navigator && location.protocol === 'https:' && !haptics && !PORTAL)
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

  let pf;
  Object.defineProperty(window, '__pf', { configurable: true, get: () => pf, set: (e) => { pf = e; hook(e); } });

  /* ---- boss rule built on the signature move ---- */
  function hook(e) {
    window.PF_feel?.(e); // game feel: hit freeze, shake, flashes, shards, sound ladder
    lesson(e);
    if (PORTAL === 'poki') poki(e);
    const detonate = e.detonate;
    e.detonate = function (p) {
      const live = p.marked && p.hp > 0;
      detonate.call(this, p);
      if (!live) return;
      log('recall', { kind: p.kind });
      if (p.kind !== 'weak') return;
      const boss = this.prisms.find((b) => b.id === p.bossId && b.hp > 1);
      if (!boss) return;
      boss.hp = Math.max(1, boss.hp - Math.ceil(boss.max * 0.08)); // never the killing blow
      boss.flash = 1;
      this.rings.push({ x: boss.x, y: boss.y, life: 0.5, max: 0.5, r: 90, color: '255,214,100' });
      this.float(boss.x, boss.y - 40, 'RECALL BREACH', '#ffe28a', 16);
    };
  }

  /* ---- first run: one guided throw that shows the recall, one tap from load ----
     Kill the front prism: the nearest survivor gets marked and the returning blade blows it up. */
  function lesson(e) {
    const taught = () => store.get('pf-taught') || (store.get('echoblade-levels') || []).length > 0;
    const due = (mode) => mode === 'level' && e.level === 1 && !taught();
    e.lessonDue = due;
    let on = false, thrown = false, finale = 0, last = null, prompt;
    const show = (text, big) => {
      prompt ||= el('div', 'position:fixed;left:50%;transform:translateX(-50%);z-index:55;pointer-events:none;font:900 22px system-ui;color:#fff;text-align:center;width:max-content;max-width:86vw;text-shadow:0 2px 10px #000,0 0 4px #000', document.body);
      prompt.textContent = text; prompt.style.display = text ? 'block' : 'none';
      prompt.style.top = big ? '52%' : '66%'; prompt.style.color = big ? '#ffe28a' : '#fff';
    };
    const stop = () => { on = false; window.__pfLesson = false; delete e.pickTx; show(''); };

    let quiet = e.quietHints; // the app sets this for touch screens
    Object.defineProperty(e, 'quietHints', { configurable: true, get: () => on || quiet, set: (v) => { quiet = v; } });
    const say = e.say, start = e.startRun, toMenu = e.toMenu, ghost = e.drawGhostHint, aim = e.aimAngle,
      toss = e.throwBlades, detonate = e.detonate, update = e.update;
    e.say = function (...a) { if (!on) say.apply(this, a); };
    e.drawGhostHint = function (c) { if (!on) ghost.call(this, c); };
    e.aimAngle = function () { return on && !thrown ? 0 : aim.call(this); };

    e.startRun = function (mode) {
      stop(); // clear any earlier lesson
      const teach = due(mode);
      on = window.__pfLesson = teach; thrown = false; finale = 0; last = null;
      start.call(this, mode);
      if (!teach) return;
      const tile = (x, y, hp) => ({ id: this.idc++, x, y, ty: y, hp, max: hp, flash: 0, kind: 'normal', hitThisRound: false, untouched: 0 });
      this.gates = []; this.shields = [];
      this.prisms = [tile(240, 340, 1), tile(240, 248, 3),
        ...[[112, 248], [176, 190], [240, 150], [304, 190], [368, 248], [112, 150], [368, 150]].map(([x, y]) => tile(x, y, 1))];
      this.pickTx = function () { return this.px; }; // the blade comes back to the player
      show('Tap to throw');
    };
    e.throwBlades = function () {
      toss.call(this);
      if (on && this.phase === 'flying') { thrown = true; this.safetyAvailable = 1; show(''); }
    };
    e.detonate = function (p) {
      const first = on && !finale && p.marked && p.hp > 0;
      detonate.call(this, p);
      if (!first) return;
      finale = 0.18; last = { x: p.x, y: p.y };
      this.victoryPulse = 0.9; this.shake = 0.6; this.flashW = 0.35;
      store.set('pf-taught', 1);
      show('RECALL! Returning blades blow up marked prisms', true);
    };
    e.update = function (dt) {
      if (on && !thrown) this.px = this.target = 240;
      update.call(this, dt);
      if (!on) return;
      if (finale > 0 && (finale -= dt) <= 0) { // chain the rest of the board: one bolt at a time, damage only on contact
        const live = this.prisms.filter((t) => t.hp > 0), from = last || live[0];
        const p = from && live.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
        if (p) {
          finale = 1e9; // hold until this bolt lands (or expires)
          this.chainBolt(from.x, from.y, p, p.hp, null, (hit, t, x, y) => {
            if (hit) {
              this.rings.push({ x, y, life: 0.45, max: 0.45, r: 80, color: '255,214,100' });
              this.burst(x, y, '#c79bff', 14, 240, 3);
              this.boomSnd(1.2);
              this.prisms = this.prisms.filter((q) => q.hp > 0);
              this.shake = Math.max(this.shake, 0.3);
              last = { x, y };
            }
            finale = 0.11;
          });
        }
      }
      // end the lesson once the next throw is ready
      if (thrown && this.phase === 'ready' && !(finale > 0 && this.prisms.length)) stop();
    };
    e.toMenu = function () { stop(); toMenu.call(this); };
    addEventListener('pointerdown', () => e.audio?.resume(), true); // canvas is not set yet here

    // new player: skip the menu, the first tap is the first throw
    if (!taught() && !q.has('challenge')) setTimeout(() => { e.level = 1; e.startLevel(1); }, 0);
  }

  /* ---- Poki: loading event, ad break before each run, stop/start around pause ---- */
  function poki(e) {
    const sdk = window.PokiSDK; // missing when an ad blocker stops the script
    if (!sdk) return;
    const ready = Promise.resolve(sdk.init()).catch(() => {});
    const loaded = () => ready.then(() => sdk.gameLoadingFinished());
    // the game starts after the page's load event has already fired, so don't wait for it
    document.readyState === 'complete' ? loaded() : addEventListener('load', loaded);
    const start = e.startRun, pause = e.setPaused;
    let busy = false;
    e.startRun = function (mode) {
      if (busy) return;
      if (this.lessonDue?.(mode)) return start.call(this, mode); // no ad before the first throw
      busy = true;
      const go = () => { busy = false; this.audio?.resume(); start.call(this, mode); };
      ready.then(() => sdk.commercialBreak(() => this.audio?.suspend())).then(go, go);
    };
    // one "watch an ad to revive" offer per level run
    const finish = e.finishLevel;
    e.finishLevel = function (won) {
      if (won || this.revivedThisRun || this.lives > 0 || !sdk.rewardedBreak) return finish.call(this, won);
      if (this.phase === 'offer') return;
      this.phase = 'offer';
      sdk.gameplayStop();
      const box = el('div', 'position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;background:#05030fe6;font:800 22px system-ui;color:#fff', document.body);
      box.textContent = 'Out of lives';
      const choice = (label, bg, fn) => {
        const b = el('button', 'border:0;border-radius:999px;padding:14px 26px;font:800 17px system-ui;color:#160b33;background:' + bg, box, label);
        b.onclick = fn;
        return b;
      };
      const end = () => { box.remove(); finish.call(this, false); };
      const watch = choice('Watch an ad: 1 more life', '#ffe28a', () => {
        watch.disabled = true;
        box.style.display = 'none';
        sdk.rewardedBreak(() => this.audio?.suspend()).then((ok) => {
          this.audio?.resume();
          if (!ok) return end();
          box.remove();
          this.revivedThisRun = true;
          this.lives = 1;
          this.hand = Math.max(this.hand, this.startHand);
          this.phase = 'flying';
          this.applyBonusBlades(); this.round++; this.advance();
          if (this.phase === 'flying') { this.phase = 'ready'; sdk.gameplayStart(); this.emit(); }
        }, end);
      });
      choice('No thanks', '#cfc8ff', end);
    };
    e.setPaused = function (v) {
      const was = this.paused;
      pause.call(this, v);
      if (was !== this.paused) this.paused ? sdk.gameplayStop() : sdk.gameplayStart();
    };
  }

  /* ---- playtest log (stays on the device) ---- */
  const session = { started: new Date().toISOString(), ua: navigator.userAgent, events: [] };
  function log(type, data) {
    if (!PLAYTEST || session.events.length > 3000) return;
    session.events.push({ t: +(performance.now() / 1000).toFixed(1), type, ...data });
    store.set('pf-playtest', session);
  }

  /* ---- small overlay UI ---- */
  const el = (tag, css, parent, text) => {
    const n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; parent?.appendChild(n); return n;
  };
  let bar, ghostChip, banner;
  function ui() {
    ghostChip = el('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(6px + env(safe-area-inset-bottom,0px));z-index:50;font:700 12px system-ui;color:#cfe9ff;background:#0b0a1ecc;padding:4px 10px;border-radius:12px;pointer-events:none;display:none', document.body);
    bar = el('div', 'position:fixed;left:0;right:0;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:60;display:none;gap:8px;justify-content:center;flex-wrap:wrap', document.body);
    banner = el('div', 'position:fixed;left:50%;transform:translateX(-50%);top:calc(8px + env(safe-area-inset-top,0px));z-index:60;font:700 13px system-ui;color:#111;background:#ffe28a;padding:6px 12px;border-radius:12px;display:none;white-space:nowrap', document.body);
  }
  const button = (label, fn) => {
    const b = el('button', 'font:700 14px system-ui;color:#fff;background:#3b2f7a;border:1px solid #8f7cff;border-radius:999px;padding:9px 16px', bar, label);
    b.onclick = () => fn(b); return b;
  };
  async function share(data, fallback) {
    try { if (navigator.share && (!data.files || navigator.canShare?.(data))) return await navigator.share(data); }
    catch (err) { if (err.name === 'AbortError') return; }
    fallback();
  }
  function download(blob, name) {
    const a = el('a', '', document.body); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  /* ---- best-throw clip (video only). Skipped on very low-memory phones or with ?noclip=1 ---- */
  const canClip = !PORTAL && !!window.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream && !(navigator.deviceMemory <= 2) && !q.has('noclip');
  let rec = null, best = null, stream = null;
  function startClip() {
    if (!canClip) return;
    try {
      const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      stream ||= pf.canvas.captureStream(30);
      const chunks = [], from = pf.score;
      const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2500000 });
      r.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
      r.onstop = () => { if (r.gain > 0 && (!best || r.gain > best.gain)) best = { gain: r.gain, blob: new Blob(chunks, { type: r.mimeType }) }; };
      r.from = from; r.start(); rec = r;
    } catch { rec = null; }
  }
  function stopClip() {
    if (!rec) return;
    const r = rec; rec = null; r.gain = pf.score - r.from;
    setTimeout(() => r.state !== 'inactive' && r.stop(), 400); // keep the last impact
  }

  /* ---- run tracking: ghost, challenge, end-of-run buttons ---- */
  let phase = 'menu', lives = 0, run = null, idle = 0;
  const ended = (p) => p === 'over' || p === 'levelend';
  const challenge = q.get('challenge'), target = Math.max(0, parseInt(q.get('score'), 10) || 0);

  function newRun() {
    const seed = pf.mode === 'daily' ? pf._seedStr : null;
    best = null;
    run = { seed, t0: pf.time, path: [], ghost: seed ? store.get('pf-ghost-' + seed) : null };
    log('start', { mode: pf.mode, level: pf.level });
  }
  function endRun() {
    stopClip();
    const { seed, path, ghost } = run, score = pf.score;
    log('end', { phase: pf.phase, score, level: pf.level, won: pf.levelResult?.won });
    if (seed && score > (ghost?.score ?? 0)) store.set('pf-ghost-' + seed, { score, path });
    setTimeout(showEnd, 700);
  }
  function showEnd() {
    if (!run || !ended(pf.phase)) return;
    bar.textContent = ''; const { seed } = run, score = pf.score;
    if (seed && !PORTAL) button(challenge === seed && target ? (score > target ? `You beat ${target}! Share` : `${target - score} short. Share`) : 'Challenge a friend', (b) => {
      const url = `${location.protocol === 'https:' && !haptics ? location.origin + location.pathname : PUBLIC_URL}?challenge=${seed}&score=${score}`;
      share({ text: `I scored ${score} on today’s Prismfang seed. Beat it:`, url },
        () => navigator.clipboard?.writeText(url).then(() => (b.textContent = 'Link copied'), () => prompt('Copy this link', url)));
    });
    if (best) button('Share best throw', () => {
      const ext = best.blob.type.includes('mp4') ? 'mp4' : 'webm';
      const file = new File([best.blob], `prismfang-best.${ext}`, { type: best.blob.type });
      share({ files: [file] }, () => download(best.blob, file.name));
    });
    if (PLAYTEST) button('Export playtest log', () => download(new Blob([JSON.stringify(session, null, 1)], { type: 'application/json' }), 'playtest.json'));
    bar.style.display = bar.childElementCount ? 'flex' : 'none';
  }

  function tick() {
    if (!pf || !bar) return;
    const p = pf.phase;
    if (p !== phase) {
      if ((p === 'ready' || p === 'flying') && (!run || ended(phase) || phase === 'menu')) newRun();
      if (p === 'flying' && !rec) startClip();
      if (p !== 'flying') stopClip();
      if (ended(p) && run) endRun();
      if (p === 'menu') { if (run && !ended(phase)) log('quit', { score: pf.score }); run = null; }
      if (!ended(p)) bar.style.display = 'none';
      phase = p; idle = 0;
    }
    if (pf.lives < lives && run) log('lifeLost', { level: pf.level, round: pf.round });
    lives = pf.lives;
    if (p === 'ready' && !pf.paused && ++idle === 40) log('idle8s', { level: pf.level, round: pf.round });

    let text = '';
    if (run?.seed && (p === 'ready' || p === 'flying')) {
      const t = pf.time - run.t0, last = run.path[run.path.length - 1];
      if (!last || last[1] !== pf.score) run.path.push([+t.toFixed(1), pf.score]);
      if (run.ghost) {
        let g = 0; for (const [at, s] of run.ghost.path) { if (at > t) break; g = s; }
        const d = pf.score - g; text = `Your best run: ${d >= 0 ? '+' : ''}${d}`;
      }
      if (challenge === run.seed && target) text = pf.score > target ? `Challenge beaten (${target})` : `To beat: ${target - pf.score}`;
    }
    ghostChip.textContent = text; ghostChip.style.display = text ? 'block' : 'none';

    // only while the main menu (not the map, shop or settings) is on screen
    let onMenu = false;
    if (p === 'menu') {
      const play = [...document.querySelectorAll('button')].find((b) => b.nextElementSibling && /^Level \d+/.test(b.nextElementSibling.textContent));
      if (play) { const r = play.getBoundingClientRect(); onMenu = play.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }
    }

    if (challenge && target && onMenu) {
      const d = new Date(), pad = (n) => String(n).padStart(2, '0');
      const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const utc = d.toISOString().slice(0, 10);
      banner.textContent = challenge === local || challenge === utc ? `Challenge: beat ${target} in the Daily` : 'That challenge has expired';
      banner.style.display = 'block';
    } else banner.style.display = 'none';
  }
  addEventListener('DOMContentLoaded', () => { ui(); setInterval(tick, 200); });
  addEventListener('visibilitychange', () => document.hidden && log('hidden', { phase: pf?.phase }));
})();
