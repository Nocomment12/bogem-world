/* 우린 앞으로 어떻게 살아가야 하는가 — 화면 조각: 마크다운, 아이콘, 트레이닝복 번호, 강당 좌석, 증거 카드, 소리 */
(function () {
  const EB = (window.EB = window.EB || {});
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  EB.esc = esc;

  /* ---------- 작은 마크다운 (굵게 · 표 · 목록 · 문단) ---------- */
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  EB.inline = inline;
  EB.md = function (src) {
    const L = String(src || '').split('\n');
    let out = '', i = 0;
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      if (/^\|/.test(l)) {
        const rows = [];
        while (i < L.length && /^\|/.test(L[i])) rows.push(L[i++]);
        const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const head = cells(rows[0]), body = rows.slice(2).map(cells);
        out += `<div class="mdt"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        continue;
      }
      if (/^- /.test(l)) {
        const it = [];
        while (i < L.length && /^- /.test(L[i])) it.push(L[i++].slice(2));
        out += `<ul>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`;
        continue;
      }
      if (/^\d+\. /.test(l)) {
        const it = [];
        while (i < L.length && /^\d+\. /.test(L[i])) it.push(L[i++].replace(/^\d+\. /, ''));
        out += `<ol>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`;
        continue;
      }
      const p = [l]; i++;
      while (i < L.length && L[i].trim() && !/^(\||- |\d+\. )/.test(L[i])) p.push(L[i++]);
      out += `<p>${inline(p.join(' '))}</p>`;
    }
    return out;
  };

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

  /* ---------- 회색 트레이닝복 뒷모습 + 등번호 ---------- */
  let seq = 0;
  EB.suit = function (r, opt) {
    opt = opt || {};
    const id = 'su' + (++seq), c = r.color || '#999', dark = r.npc;
    return `<svg class="suit${opt.cls ? ' ' + opt.cls : ''}" viewBox="0 0 120 132" role="img" aria-label="${esc(r.no)}번 ${esc(r.name)}">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark ? '#4a4d55' : '#73767f'}"/><stop offset="1" stop-color="${dark ? '#2c2e33' : '#4b4e56'}"/></linearGradient></defs>
<path d="M33 18c8-6 16-8 27-8s19 2 27 8l23 15-9 36-11-3-2 60H32l-2-60-11 3-9-36z" fill="url(#${id})" stroke="rgba(255,255,255,.14)" stroke-width="1.2"/>
<path d="M46 12c4 6 9 8 14 8s10-2 14-8" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
<path d="M30 66l-1-8M90 66l1-8" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
<text x="60" y="${r.no === 1 ? 98 : 99}" text-anchor="middle" font-family="'Black Han Sans','Noto Sans KR',sans-serif" font-size="58" fill="#f2f1ec">${esc(r.no)}</text>
</svg>`;
  };

  /* ---------- 강당: 의자 여덟 개 ---------- */
  // seats: [{r, marks, cls}] — 8번부터 시계 방향이 아니라 1번이 맨 위, 시계 방향
  EB.hall = function (seats, opt) {
    opt = opt || {};
    return `<div class="hall${opt.cls ? ' ' + opt.cls : ''}"><div class="hall-c"></div>${seats.map((s, i) => {
      const a = (i / seats.length) * Math.PI * 2 - Math.PI / 2, x = 50 + Math.cos(a) * 38, y = 50 + Math.sin(a) * 38;
      const dots = s.marks > 0 ? `<span class="mk" aria-label="표식 ${s.marks}개">${'<i></i>'.repeat(Math.min(s.marks, 6))}${s.marks > 6 ? `<em>${s.marks}</em>` : ''}</span>` : '';
      return `<div class="seat ${s.cls || ''}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--c:${esc(s.r.color)}"><span class="no">${esc(s.r.no)}</span><b>${esc(s.r.npc ? '8번' : s.r.name)}</b>${dots}</div>`;
    }).join('')}</div>`;
  };

  /* ---------- 증거 카드 ---------- */
  const R = {};
  R.report = b => `<div class="ev-report"><div class="ev-report-h">${esc(b.head)}</div><dl>${b.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>${b.stamp ? `<span class="stamp">${esc(b.stamp)}</span>` : ''}</div>`;
  const slip = (t, l, blue, i) => `<div class="slip${blue ? ' blue' : ''}" style="--r:${[-1.6, 1.1, -.7, 1.8, -1.2, .6, -1.9, 1.4][i % 8]}deg">${t ? `<time>${esc(t)}</time>` : '<time class="blank" aria-label="비어 있는 시각"></time>'}<span>, 동쪽 계단참.</span><q>${esc(l)}</q><i>— 8</i></div>`;
  R.drafts = b => `<div class="ev-drafts"><p class="ev-cap">책상 위, 쪽지 초안 ${b.rows.length}장. 받는 사람도, 시각도 비어 있다. 그 옆에 검은 펜과 파란 펜이 굴러다닌다.</p><div class="slips">${b.rows.map((r, i) => slip(r[0], r[1], false, i)).join('')}</div><div class="sealed"><span>${'<i></i>'.repeat(b.sealed || 7)}</span><p>봉인된 참가 신청서 ${b.sealed || 7}통. 모두 뜯지 않은 채.</p></div></div>`;
  R.blue = b => `<div class="ev-drafts"><p class="ev-cap">책상 서랍 안쪽에서 한 장이 더 나왔다.</p><div class="slips one">${slip(b.time, b.line, true, 3)}</div></div>`;
  R.landing = b => `<div class="ev-felt"><svg class="ev-art" viewBox="0 0 320 180" aria-hidden="true">
<path d="M0 150h320" stroke="#3b4252" stroke-width="3"/><path d="M20 150V112h280v38" fill="rgba(255,255,255,.04)" stroke="#59627a" stroke-width="2"/>
<path d="M40 112V70M100 112V70M160 112V70M220 112V70M280 112V70" stroke="#8b94a8" stroke-width="4"/><path d="M28 70h264" stroke="#c4cad6" stroke-width="7" stroke-linecap="round"/>
<g transform="translate(138 52)"><circle cx="10" cy="10" r="9" fill="rgba(180,210,255,.12)" stroke="#e8edf5" stroke-width="2.4"/><circle cx="34" cy="10" r="9" fill="rgba(180,210,255,.12)" stroke="#e8edf5" stroke-width="2.4"/><path d="M19 9c3-2 6-2 6 0M1 8l-9-3M43 8l9-3" stroke="#e8edf5" stroke-width="2.4" fill="none"/></g>
${b.torn ? `<g transform="translate(214 63) rotate(14)"><path d="M0 0h20l-3 6 4 5-5 4 3 6H0z" fill="#f3ecd9" stroke="#c9bfa5"/><path d="M3 7h10M3 12h7" stroke="#8a8170" stroke-width="1.4"/></g><circle cx="220" cy="70" r="3.4" fill="#2b2f38" stroke="#aab2c2" stroke-width="1.4"/>` : ''}
<path d="M300 150v28" stroke="#3b4252" stroke-width="2" stroke-dasharray="4 4"/>
</svg><ul class="ev-notes"><li>난간 위에 8번의 안경이 반듯하게 놓여 있다.</li>${b.torn ? '<li>난간 볼트에 <b>찢긴 종이 귀퉁이</b>가 하나 걸려 있다.</li>' : '<li>종이 조각 같은 건 보이지 않는다.</li>'}<li>난간 높이는 허리보다 낮다.</li></ul></div>`;
  R.notebook = b => `<div class="ev-nb"><div class="nb-pages">${b.times.map(t => (b.torn || []).includes(t) ? `<div class="nb-p torn"><time>${esc(t)}</time><span>이 페이지는 찢겨 나갔다</span></div>` : `<div class="nb-p"><time>${esc(t)}</time><span class="hid">${'<i></i>'.repeat(3)}</span></div>`).join('')}${b.memo ? `<div class="nb-p memo"><time>마지막 장</time><span class="pen">${esc(b.memo)}</span></div>` : ''}</div><p class="ev-cap">페이지마다 시각만 제목으로 적혀 있다. 본문은 주최자가 가려 두었다. ${(b.torn || []).length > 1 ? '<b>이어진 두 장이 한 번에 뜯겼다.</b>' : (b.torn || []).length ? '' : '찢긴 페이지는 없다.'}</p></div>`;
  const SHAPES = {
    line: '<path d="M112 90l14 46" stroke="#f2f1ec" stroke-width="13" stroke-linecap="butt" opacity=".9"/>',
    round: '<path d="M96 96c0 26 44 26 44 0" fill="none" stroke="#f2f1ec" stroke-width="12"/>'
  };
  R.cctv = b => `<div class="ev-cam"><svg viewBox="0 0 240 150" aria-hidden="true"><rect width="240" height="150" fill="#0b0f0c"/><path d="M0 120L240 104V150H0z" fill="#121914"/><path d="M60 0v104M180 0v108" stroke="#1d2a21" stroke-width="2"/><rect x="196" y="40" width="34" height="66" fill="#0f1712" stroke="#2c3d31"/>
${b.walk ? `<g transform="translate(140 22)"><circle cx="20" cy="12" r="9" fill="#5c6b61"/><path d="M6 30c4-8 24-8 28 0l2 40H4z" fill="#5c6b61"/><path d="M9 70l-2 26M31 70l2 26" stroke="#5c6b61" stroke-width="7"/></g><path d="M200 106l12-14 12-14" stroke="#2c3d31" stroke-width="2"/>`
    : `<g><path d="M86 24c14-12 50-12 64 0l8 40v46H78V64z" fill="#55625a"/><path d="M92 26c10-8 42-8 52 0l-4 24H96z" fill="#3d4842"/><rect x="78" y="78" width="80" height="58" fill="#4a5650"/><rect x="78" y="56" width="80" height="34" fill="#3a4440"/><g clip-path="url(#cl${b.shape || 'w'})">${SHAPES[b.shape] || ''}</g><clipPath id="cl${b.shape || 'w'}"><rect x="78" y="90" width="80" height="50"/></clipPath><path d="M78 90h80" stroke="#28302c" stroke-width="2"/></g>`}
<text x="10" y="18" font-family="'Nanum Gothic Coding',monospace" font-size="11" fill="#9ef0b4">2F EAST · ${esc(b.stamp)}</text><text x="196" y="18" font-family="monospace" font-size="11" fill="#ff6b5e">● REC</text></svg>
<p class="ev-cap">${b.walk ? '후드를 깊게 쓴 사람 하나가 계단에서 3층 쪽으로 올라간다. 등번호는 보이지 않는다.' : `8번이 떨어지기 직전에 찍힌 마지막 뒷모습. 계단 쪽으로 가고 있다. 후드에 가려 등번호는 아랫부분만 보인다. <b>${esc(b.txt)}.</b> 시각 표시는 깨져 있다.</p><p class="ev-key"><span class="${b.shape === 'line' ? 'on' : ''}">곧은 획 1 · 2 · 4 · 7</span><span class="${b.shape === 'round' ? 'on' : ''}">둥근 곡선 3 · 5 · 6</span>`}</p></div>`;
  // Firestore는 배열 안의 배열을 못 담아서 본문은 JSON 문자열(bj)로 보내요
  EB.bodyOf = c => { if (c.body) return c.body; if (c._b) return c._b; try { c._b = c.bj ? JSON.parse(c.bj) : {}; } catch (e) { c._b = {}; } return c._b; };
  EB.clueCard = (c, opt) => {
    opt = opt || {};
    return `<article class="ev ev-k-${esc(c.kind)}${opt.cls ? ' ' + opt.cls : ''}"><header class="ev-h"><span class="ev-no">${esc(c.id)}</span><h3>${esc(c.title)}</h3><span class="ev-from">${esc(c.from)}</span></header><div class="ev-b">${R[c.kind] ? R[c.kind](EB.bodyOf(c)) : ''}</div></article>`;
  };
  const KIND_ICON = { report: 'note', drafts: 'note', blue: 'note', landing: 'stairs', notebook: 'book', cctv: 'tv' };
  EB.clueThumb = (c, opt) => `<button class="thumb${opt && opt.on ? ' on' : ''}" data-act="${opt && opt.act ? opt.act : 'clue'}" data-v="${esc(c.id)}" aria-label="증거 ${esc(c.id)} ${esc(c.title)}"><span class="thumb-n">${esc(c.id)}</span>${EB.ico(KIND_ICON[c.kind] || 'search')}<span class="thumb-t">${esc(c.title)}</span></button>`;

  /* ---------- 소리 (진행 화면 전용, 코드로 합성) ---------- */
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
