// 노코멘트 보겜 월드 공통 채팅
// 게임 방 안에서 쓰는 떠 있는 채팅창이에요. 게임 화면과 따로 그려져서 게임이 다시 그려져도 입력이 안 끊겨요.
// 메시지는 각자 자기 플레이어 문서(…/players/{내 id})의 chat 목록에 최근 30개까지 저장돼요.
// 사용: BogemChat.mount({ db, base: 'hotel/ABCDE', me: { id, name }, theme: 'light' | 'dark' })
//       BogemChat.unmount()
(function () {
  const KEEP = 30, MAXLEN = 200, QUICK = ['ㅋㅋㅋ', '잠깐만!', '빨리~', '나이스', 'GG'];
  let st = null, root = null, styled = false;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style');
    s.textContent = `
.bc{--bc-bg:#fff;--bc-ink:#15171c;--bc-mute:#6b6f77;--bc-line:#d8d5cc;--bc-me:#1146d6;--bc-meink:#fff;--bc-other:#f1efe9;--bc-btn:#15171c;--bc-btnink:#fff;font:15px/1.45 'Noto Sans KR','IBM Plex Sans KR',system-ui,sans-serif}
.bc.dark{--bc-bg:#1a1416;--bc-ink:#f2ece4;--bc-mute:#a69a9e;--bc-line:#3a2f33;--bc-me:#e3122d;--bc-meink:#fff;--bc-other:#2a2124;--bc-btn:#f2ece4;--bc-btnink:#15171c}
.bc *{box-sizing:border-box}
.bc-fab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:50;display:flex;align-items:center;gap:8px;min-height:52px;padding:0 18px 0 14px;border-radius:999px;border:0;background:var(--bc-btn);color:var(--bc-btnink);font:700 16px 'Noto Sans KR',system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 20px #0005}
.bc-fab svg{width:24px;height:24px}
.bc-badge{min-width:22px;height:22px;border-radius:11px;background:#ff3b30;color:#fff;font-size:13px;display:grid;place-items:center;padding:0 6px}
.bc-peek{position:fixed;right:16px;bottom:calc(78px + env(safe-area-inset-bottom,0px));z-index:50;max-width:min(320px,calc(100vw - 32px));background:var(--bc-bg);color:var(--bc-ink);border:1px solid var(--bc-line);border-radius:14px 14px 4px 14px;padding:10px 14px;box-shadow:0 6px 20px #0004;cursor:pointer;overflow-wrap:anywhere}
.bc-peek b{margin-right:6px}
.bc-panel{position:fixed;right:16px;bottom:calc(80px + env(safe-area-inset-bottom,0px));z-index:51;width:360px;height:min(500px,70vh);display:flex;flex-direction:column;background:var(--bc-bg);color:var(--bc-ink);border:1px solid var(--bc-line);border-radius:16px;box-shadow:0 12px 40px #0006;overflow:hidden}
.bc-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--bc-line)}
.bc-head b{font-size:17px;margin-right:auto}
.bc-head small{color:var(--bc-mute);font-size:13px}
.bc-x{width:40px;height:40px;border-radius:10px;border:1px solid var(--bc-line);background:transparent;color:var(--bc-ink);font-size:20px;cursor:pointer}
.bc-list{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.bc-empty{margin:auto;color:var(--bc-mute);font-size:14px;text-align:center}
.bc-m{max-width:82%;display:grid;gap:2px}
.bc-m .who{font-size:13px;color:var(--bc-mute)}
.bc-m .tx{background:var(--bc-other);border-radius:4px 14px 14px 14px;padding:8px 12px;overflow-wrap:anywhere;white-space:pre-wrap}
.bc-m .tm{font-size:12px;color:var(--bc-mute)}
.bc-m.me{align-self:flex-end;justify-items:end}
.bc-m.me .tx{background:var(--bc-me);color:var(--bc-meink);border-radius:14px 4px 14px 14px}
.bc-quick{display:flex;gap:6px;overflow-x:auto;padding:8px 14px 0}
.bc-quick button{flex:none;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--bc-line);background:transparent;color:var(--bc-ink);font:500 14px 'Noto Sans KR',system-ui,sans-serif;cursor:pointer}
.bc-form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px))}
.bc-form input{font:16px 'Noto Sans KR',system-ui,sans-serif;min-height:44px;border-radius:10px;border:1px solid var(--bc-line);background:transparent;color:var(--bc-ink);padding:0 12px;width:100%}
.bc-form button{min-height:44px;padding:0 16px;border-radius:10px;border:0;background:var(--bc-me);color:var(--bc-meink);font:700 15px 'Noto Sans KR',system-ui,sans-serif;cursor:pointer}
.bc-form button:disabled,.bc-form input:disabled{opacity:.5;cursor:not-allowed}
.bc-note{padding:0 14px;font-size:13px;color:var(--bc-mute)}
body.bc-on{padding-bottom:84px}
@media(max-width:600px){.bc-panel{left:0;right:0;bottom:0;width:auto;height:64vh;border-radius:16px 16px 0 0}}
`;
    document.head.appendChild(s);
  }

  function msgs() {
    const out = [];
    for (const [id, d] of Object.entries(st.players)) {
      const arr = Array.isArray(d && d.chat) ? d.chat : [];
      for (const m of arr) if (m && typeof m.x === 'string' && Number(m.t)) out.push({ id, name: String((d && d.name) || '플레이어').slice(0, 10), t: Number(m.t), x: m.x.slice(0, MAXLEN), k: String(m.i || '') });
    }
    return out.sort((a, b) => a.t - b.t || (a.k < b.k ? -1 : 1));
  }

  function draw() {
    if (!st || !root) return;
    const all = msgs(), joined = !!st.players[st.me.id];
    const unread = st.open ? 0 : all.filter(m => m.id !== st.me.id && m.t > st.seen).length;
    if (st.open && all.length) st.seen = Math.max(st.seen, all[all.length - 1].t);
    const fab = `<button class="bc-fab" data-chat="toggle" aria-label="채팅 ${st.open ? '닫기' : '열기'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>채팅${unread ? `<span class="bc-badge">${unread > 99 ? '99+' : unread}</span>` : ''}</button>`;
    let panel = '';
    if (st.open) {
      const list = document.querySelector('.bc-list');
      const nearBottom = !list || list.scrollHeight - list.scrollTop - list.clientHeight < 60;
      const keep = document.getElementById('bcIn'), val = keep ? keep.value : '', focus = keep && document.activeElement === keep;
      panel = `<section class="bc-panel" role="dialog" aria-label="방 채팅">
  <div class="bc-head"><b>방 채팅</b><small>${Object.keys(st.players).length}명</small><button class="bc-x" data-chat="toggle" aria-label="닫기">×</button></div>
  <div class="bc-list" aria-live="polite">${all.length ? all.map(m => `<div class="bc-m ${m.id === st.me.id ? 'me' : ''}">${m.id === st.me.id ? '' : `<span class="who">${esc(m.name)}</span>`}<span class="tx">${esc(m.x)}</span><span class="tm">${hhmm(m.t)}</span></div>`).join('') : '<p class="bc-empty">이 방 사람들만 보는 채팅이에요.<br>첫 마디를 남겨 보세요.</p>'}</div>
  ${joined ? `<div class="bc-quick">${QUICK.map(q => `<button data-chat="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : '<p class="bc-note">방에 참가한 사람만 채팅할 수 있어요.</p>'}
  <form class="bc-form" data-chat="form"><input id="bcIn" maxlength="${MAXLEN}" placeholder="${joined ? '메시지 입력' : '참가 후 채팅 가능'}" autocomplete="off" ${joined ? '' : 'disabled'} aria-label="채팅 메시지"><button ${joined && !st.busy ? '' : 'disabled'}>보내기</button></form>
</section>`;
      root.innerHTML = panel + fab;
      const nl = root.querySelector('.bc-list');
      if (nl && (nearBottom || st.jump)) nl.scrollTop = nl.scrollHeight;
      st.jump = false;
      const ni = document.getElementById('bcIn');
      if (ni) { ni.value = val; if (focus || st.focusNext) ni.focus(); }
      st.focusNext = false;
      return;
    }
    const last = all[all.length - 1];
    const peek = st.peekUntil > Date.now() && last && last.id !== st.me.id ? `<div class="bc-peek" data-chat="toggle"><b>${esc(last.name)}</b>${esc(last.x.length > 60 ? last.x.slice(0, 60) + '…' : last.x)}</div>` : '';
    root.innerHTML = peek + fab;
  }

  async function send(text) {
    text = String(text || '').trim().slice(0, MAXLEN);
    if (!text || !st || st.busy) return;
    const mine = st.players[st.me.id];
    if (!mine) return;
    const prev = Array.isArray(mine.chat) ? mine.chat.filter(m => m && typeof m.x === 'string') : [];
    const next = prev.concat({ i: Math.random().toString(36).slice(2, 10), t: Date.now(), x: text }).slice(-KEEP);
    st.busy = true; st.jump = true;
    st.players[st.me.id] = Object.assign({}, mine, { chat: next });
    const el = document.getElementById('bcIn'); if (el) el.value = '';
    st.focusNext = true; draw();
    try { await st.db.doc(st.base + '/players/' + st.me.id).update({ chat: next }); }
    catch (e) { console.warn('chat', e); }
    st.busy = false; st.focusNext = true; draw();
  }

  function onClick(e) {
    const b = e.target.closest('[data-chat]'); if (!b || !st) return;
    const a = b.dataset.chat;
    if (a === 'toggle') { st.open = !st.open; st.jump = true; st.focusNext = st.open && matchMedia('(pointer:fine)').matches; st.peekUntil = 0; draw(); }
    else if (a === 'quick') send(b.dataset.v);
  }
  function onSubmit(e) {
    const f = e.target.closest('[data-chat="form"]'); if (!f) return;
    e.preventDefault(); e.stopPropagation();
    send((document.getElementById('bcIn') || {}).value);
  }

  function mount(opt) {
    unmount();
    if (!opt || !opt.db || !opt.base || !opt.me) return;
    style();
    root = document.createElement('div');
    root.className = 'bc' + (opt.theme === 'dark' ? ' dark' : '');
    document.body.appendChild(root); document.body.classList.add('bc-on');
    st = { db: opt.db, base: opt.base, me: opt.me, players: {}, open: false, seen: Date.now(), peekUntil: 0, busy: false, first: true };
    root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit, true);
    st.unsub = opt.db.collection(opt.base + '/players').onSnapshot(q => {
      if (!st) return;
      const before = msgs().length;
      const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); });
      st.players = o;
      const all = msgs();
      if (st.first) { st.first = false; st.seen = all.length ? all[all.length - 1].t : Date.now(); }
      else if (all.length > before && !st.open) { const last = all[all.length - 1]; if (last && last.id !== st.me.id) { st.peekUntil = Date.now() + 4000; setTimeout(draw, 4100); } }
      draw();
    }, e => console.warn('chat', e));
    draw();
  }

  function unmount() {
    if (st && st.unsub) try { st.unsub(); } catch (e) {}
    if (root) root.remove();
    document.body.classList.remove('bc-on');
    st = null; root = null;
  }

  window.BogemChat = { mount, unmount };
})();
