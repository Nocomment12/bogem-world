/* 우린 앞으로 어떻게 살아가야 하는가: 공통 조각 (저장소, 암호 풀기, 영상, 아이콘, 소리) */
(function () {
  const EB = (window.EB = window.EB || {});
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  EB.esc = esc; EB.$ = s => document.querySelector(s);
  EB.LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  EB.rid = n => { const a = new Uint32Array(n); crypto.getRandomValues(a); return Array.from(a, x => ALPH[x % ALPH.length]).join(''); };
  EB.now = () => Date.now();
  EB.clone = o => JSON.parse(JSON.stringify(o));
  EB.hash = () => decodeURIComponent(location.hash.slice(1)).toUpperCase().replace(/[^A-Z0-9]/g, '');
  EB.pageUrl = () => location.href.split('#')[0].split('?')[0];
  EB.vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  EB.josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? a : b; };
  // {n}을, {n}이, {n}은, {n}야 처럼 이름 뒤 조사를 받침에 맞춰 넣기
  EB.fill = (t, o) => String(t || '').replace(/\{(\w+)\}(이었|이다|으로|을|이|은|과|야|의)?/g, (_, k, j) => {
    const w = o[k]; if (w == null) return ''; if (!j) return w;
    const h = EB.josa(w, 1, 0) === 1;
    return w + ({ '이었': h ? '이었' : '였', '이다': h ? '이다' : '다', '으로': h && (String(w).charCodeAt(String(w).length - 1) - 0xac00) % 28 !== 8 ? '으로' : '로', '을': h ? '을' : '를', '이': h ? '이' : '가', '은': h ? '은' : '는', '과': h ? '과' : '와', '야': h ? '아' : '야', '의': '의' }[j]);
  });
  EB.list = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + EB.josa(a[a.length - 2], '과 ', '와 ') + a[a.length - 1];
  EB.fmt = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  EB.tLeft = t => !t ? null : t.run ? Math.max(0, t.end - Date.now()) : Math.max(0, t.left || 0);
  EB.errText = e => { const c = String((e && e.code) || '').replace('firestore/', ''); return c === 'permission-denied' ? '서버가 막고 있어요. 초대받은 기기인지 확인해 주세요.' : c === 'unavailable' ? '서버에 연결할 수 없어요. 인터넷을 확인해 주세요.' : c === 'aborted' ? '동시에 눌러서 반영이 안 됐어요. 다시 눌러 주세요.' : c === 'resource-exhausted' ? '오늘 서버 사용량을 다 썼어요.' : '잠시 연결이 끊겼어요. 다시 해 주세요.'; };
  EB.waitBogem = () => new Promise(r => { if (window.bogem) return r(window.bogem); const t = setTimeout(() => { if (!window.bogemGate) r({ db: null, error: 'timeout' }); }, 15000); window.addEventListener('bogem-gate', () => clearTimeout(t), { once: true }); window.addEventListener('bogem-ready', () => { clearTimeout(t); r(window.bogem); }, { once: true }); });

  /* ---------- 저장소: 공개 방은 eb/, 비밀 공간은 mm-secret · mm-whisper 규칙을 그대로 써요 ---------- */
  EB.db = null;
  EB.R = c => EB.db.doc('eb/' + c);
  EB.P = (c, p) => EB.db.doc('eb/' + c + '/players/' + p);
  EB.PC = c => EB.db.collection('eb/' + c + '/players');
  EB.SEC = c => EB.db.doc('mm-secret/' + c);
  EB.ROLE = (c, r) => EB.db.doc('mm-secret/' + c + '/roles/' + r);
  EB.VOTE = (c, r) => EB.db.doc('mm-secret/' + c + '/votes/' + r);
  EB.VOTES = c => EB.db.collection('mm-secret/' + c + '/votes');
  EB.WT = (c, t) => EB.db.doc('mm-whisper/' + c + '/t/' + t);
  let wq = Promise.resolve();
  EB.tx = function (ref, fn) {
    const p = wq.then(async () => {
      let err = null;
      await ref.tx(cur => { err = null; if (!cur) { err = '방을 찾을 수 없어요'; return null; } const g = EB.clone(cur), out = fn(g); if (out !== true) { err = typeof out === 'string' ? out : null; return null; } g.mv = (g.mv || 0) + 1; return JSON.parse(JSON.stringify(g)); });
      if (err) throw { msg: err };
    });
    wq = p.catch(() => {}); return p;
  };

  // 손가락이 화면에 닿아 있는 동안에는 다시 그리지 않아요
  const PTR = EB.PTR = { down: false, later: null, t: 0 };
  const up = () => { if (!PTR.down) return; PTR.down = false; const f = PTR.later; PTR.later = null; if (f) setTimeout(f, 30); };
  document.addEventListener('pointerdown', () => { PTR.down = true; PTR.t = Date.now(); }, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
  setInterval(() => { if (PTR.down && Date.now() - PTR.t > 4000) up(); }, 1000);

  /* ---------- 암호 풀기 ---------- */
  const b64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  EB.unlock = async function (pass) {
    const res = await fetch('scenario.enc.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('fetch');
    const e = await res.json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(e.salt), iterations: e.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key, b64(e.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  };
  // 영상·사진: 잠긴 파일을 미리 받아 두고, 열쇠가 오면 풀어요 (앞 12바이트가 iv)
  const raw = {}, urls = {};
  EB.prefetch = f => raw[f] || (raw[f] = fetch('media/' + f).then(r => { if (!r.ok) throw new Error('media ' + r.status); return r.arrayBuffer(); }).catch(e => { delete raw[f]; throw e; }));
  EB.media = m => {
    if (!m || !m.f) return Promise.reject(new Error('no media'));
    return urls[m.f] || (urls[m.f] = (async () => {
      const buf = await EB.prefetch(m.f), key = await crypto.subtle.importKey('raw', b64(m.k), 'AES-GCM', false, ['decrypt']);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
      delete raw[m.f];
      return URL.createObjectURL(new Blob([pt], { type: m.t || 'video/mp4' }));
    })().catch(e => { delete urls[m.f]; throw e; }));
  };
  // 화면에 새로 그려진 <video data-m>, <img data-m>에 실제 주소를 넣기
  EB.hydrate = function (root) {
    (root || document).querySelectorAll('[data-m]').forEach(el => {
      if (el._m === el.dataset.m) return; el._m = el.dataset.m;
      let m; try { m = JSON.parse(el.dataset.m); } catch (e) { return; }
      EB.media(m).then(u => { if (el.isConnected || el._keep) { el.src = u; el.classList.add('ready'); if (el.tagName === 'VIDEO' && el.dataset.play !== '0') el.play().catch(() => {}); } }).catch(() => { el.classList.add('fail'); });
    });
  };
  EB.mAttr = m => m ? `data-m="${esc(JSON.stringify(m))}"` : '';
  EB.face = (id, mood) => `art/${id}${mood ? '_' + mood : ''}.webp`;

  /* ---------- 아이콘 ---------- */
  const ICON = {
    book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8 7h7M8 10h5"/>',
    house: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
    whisper: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V5.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6.5 7S5 18.5 4.5 16l-1.5-4a1.5 1.5 0 0 1 2.7-1.2L8 14"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4"/>',
    mask: '<path d="M4 6c5-2 11-2 16 0 0 7-3 13-8 13S4 13 4 6z"/><path d="M8 10.5c1-.8 2-.8 3 0M13 10.5c1-.8 2-.8 3 0M10 15c1.3.7 2.7.7 4 0"/>',
    sound: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="8" r="4.2"/><path d="M11 11l9.5 9.5M16 16l2.2-2.2M18.6 18.6l1.6-1.6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8.5 20.5h7M12 17v3.5"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    next: '<path d="M6 5l10 7-10 7z"/><path d="M19 5v14"/>',
    prev: '<path d="M18 5L8 12l10 7z"/><path d="M5 5v14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.6 3-5.5 6-5.5s5.5 1.9 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.5.2 4.2 1.9 4.5 4.9"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    stack: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    vote: '<path d="M4 13l3-8h10l3 8v6H4z"/><path d="M4 13h16M9.5 9.5l2 2 3.5-4"/>',
    door: '<path d="M6 21V4h12v17M3 21h18"/><circle cx="15" cy="12.5" r=".9" fill="currentColor"/>',
    stairs: '<path d="M3 20h5v-4h4v-4h4V8h5"/>'
  };
  EB.ico = (k, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`;

  /* ---------- 소리 (TV에서만, 코드로 합성) ---------- */
  EB.Sound = (function () {
    let ctx = null, master = null, amb = null, muted = false;
    try { muted = localStorage.getItem('eb.mute') === '1'; } catch (e) {}
    const ok = () => ctx && ctx.state === 'running' && !muted;
    function init() {
      if (!ctx) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
        master = ctx.createGain(); master.gain.value = muted ? 0 : .9; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
    const brown = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } return b; };
    let WB = null;
    const white = () => { const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    function startAmbient() {
      if (!ctx || amb) return;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
      const n = ctx.createBufferSource(); n.buffer = brown(); n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = .6;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .06; lg.gain.value = 240; lfo.connect(lg).connect(bp.frequency);
      const wg = ctx.createGain(); wg.gain.value = .2; n.connect(bp).connect(wg).connect(g);
      const hum = ctx.createOscillator(), hg = ctx.createGain(); hum.frequency.value = 60; hum.type = 'sine'; hg.gain.value = .025; hum.connect(hg).connect(g);
      [n, lfo, hum].forEach(o => o.start());
      g.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
      amb = { g };
    }
    function tone(f, v, dur, type, delay) {
      const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
    }
    function noise(dur, v, freq, type) {
      if (!WB) WB = white();
      const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = WB; f.type = type || 'highpass'; f.frequency.value = freq || 2000; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + .02);
    }
    return {
      init() { init(); startAmbient(); },
      get muted() { return muted; },
      toggle() { muted = !muted; try { localStorage.setItem('eb.mute', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : .9; },
      key() { if (ok()) noise(.03, .04 + Math.random() * .03, 3000 + Math.random() * 1500); },
      chime() { if (ok()) { [523.3, 659.3, 784].forEach((f, i) => tone(f, .11, 1.6, 'sine', i * .18)); } },
      morning() { if (ok()) { [392, 523.3, 659.3, 784].forEach((f, i) => tone(f, .1, 2.4, 'triangle', i * .32)); } },
      night() { if (!ok()) return; tone(55, .35, 4.5, 'sine'); tone(82.4, .12, 4, 'triangle', .4); noise(3, .12, 260, 'lowpass'); },
      stamp() { if (!ok()) return; noise(.16, .55, 500, 'lowpass'); tone(80, .5, .3, 'sine'); },
      boom() { if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 2.4); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.75, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2); o.connect(g).connect(master); o.start(t); o.stop(t + 3.3); noise(1.6, .25, 300, 'lowpass'); },
      flip() { if (ok()) { noise(.06, .2, 1500); tone(520, .05, .12); } },
      tick() { if (ok()) tone(1400, .07, .05, 'square'); },
      beat() { if (!ok()) return; tone(58, .8, .18); setTimeout(() => ok() && tone(52, .6, .22), 220); },
      chord() { if (!ok()) return; [146.8, 174.6, 220, 293.7].forEach((f, i) => tone(f, .15, 4.5, 'triangle', i * .09)); noise(2.5, .2, 200, 'lowpass'); },
      end() { if (ok()) [392, 349.2, 293.7, 196].forEach((f, i) => tone(f, .13, 2.4, 'triangle', i * .4)); }
    };
  })();
})();
