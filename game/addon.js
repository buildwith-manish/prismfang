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

  /* ---- Poki: loading event, ad break before each run, stop/start around pause ---- */
  function poki(e) {
    const sdk = window.PokiSDK; // missing when an ad blocker stops the script
    if (!sdk) return;
    const ready = Promise.resolve(sdk.init()).catch(() => {});
    addEventListener('load', () => ready.then(() => sdk.gameLoadingFinished()));
    const start = e.startRun, pause = e.setPaused;
    let busy = false;
    e.startRun = function (mode) {
      if (busy) return;
      busy = true;
      const go = () => { busy = false; this.audio?.resume(); start.call(this, mode); };
      ready.then(() => sdk.commercialBreak(() => this.audio?.suspend())).then(go, go);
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
  let bar, ghostChip, banner, dailyBtn;
  function ui() {
    ghostChip = el('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(6px + env(safe-area-inset-bottom,0px));z-index:50;font:700 12px system-ui;color:#cfe9ff;background:#0b0a1ecc;padding:4px 10px;border-radius:12px;pointer-events:none;display:none', document.body);
    bar = el('div', 'position:fixed;left:0;right:0;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:60;display:none;gap:8px;justify-content:center;flex-wrap:wrap', document.body);
    dailyBtn = el('button', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:60;display:none;font:800 15px system-ui;color:#111;background:#ffe28a;border:0;border-radius:999px;padding:11px 22px;white-space:nowrap', document.body, 'Daily challenge');
    dailyBtn.onclick = () => { dailyBtn.style.display = 'none'; pf.startRun('daily'); };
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
      const play = [...document.querySelectorAll('button')].find((b) => b !== dailyBtn && b.nextElementSibling && /^Level \d+/.test(b.nextElementSibling.textContent));
      if (play) { const r = play.getBoundingClientRect(); onMenu = play.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }
    }
    dailyBtn.style.display = onMenu ? 'block' : 'none';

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
