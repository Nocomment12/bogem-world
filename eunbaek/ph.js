/* 플레이어 휴대폰: 나만 보는 책자, 선택, 단서, 밀담 */
(function () {
  const EB = window.EB, { $, esc, LS, ico, now, R, P, SEC, ROLE, VOTE, WT, tx, errText, vib } = EB;
  const me = { id: LS.get('eb.pid', null), name: LS.get('eb.name', '') };
  if (typeof me.id !== 'string' || !/^p[a-z0-9]{10}$/.test(me.id)) { me.id = 'p' + EB.rid(10).toLowerCase(); LS.set('eb.pid', me.id); }
  const PL = EB.PL = { code: LS.get('eb.code', null), room: null, sec: null, role: null, book: null, mine: null, tab: 'book', msg: '', busy: false, joined: null, sub: {}, th: {}, un: {}, chat: null, modal: null, burn: false, pick: null, seenLog: 0 };
  const T = () => PL.room;
  const who = id => { const r = T() || {}; return (r.roles || []).find(x => x.id === id) || (id === 'wj' ? r.wj : id === 'jw' ? r.jw : null) || { id, name: '', color: '#888' }; };
  const av = (id, c, mood) => `<span class="av ${c || ''}" style="--c:${esc(who(id).color)}"><img src="${EB.face(id, mood)}" alt=""></span>`;
  const opened = () => LS.get('eb.op.' + PL.code + '.' + ((T() || {}).ep || 0), false);
  const cast = () => (PL.sec && PL.sec.cast) || {};
  const ans = () => { const q = T() && T().q, m = PL.mine; return q && m && m.q === q.id && m.ep === (T().ep || 0) ? m.a : undefined; };
  const q0 = () => { const q = T() && T().q; if (!q) return null; if (q.k !== 'priv') return q; const b = PL.book && PL.book.q; return b && b.id === q.id ? { ...b, k: 'priv' } : { id: q.id, k: 'wait' }; };
  function subRoom() {
    Object.values(PL.sub).forEach(u => { try { u(); } catch (e) {} }); PL.sub = {}; const c = PL.code;
    PL.sub.room = R(c).onSnapshot(s => { if (!s.exists && !(s.metadata && s.metadata.fromCache)) { PL.room = false; return draw(); } const p = PL.room; PL.room = s.data(); if (PL.room && PL.room.v !== 4) { PL.room = false; return draw(); } onRoom(p); }, e => { PL.msg = errText(e); draw(); });
    PL.sub.sec = SEC(c).onSnapshot(s => { PL.sec = s.exists ? s.data() : { cast: {} }; const r = Object.keys(cast()).find(k => cast()[k] === EB.uid) || null; if (r !== PL.role) { PL.role = r; subRole(); } draw(); }, () => {});
    PL.sub.me = P(c, me.id).onSnapshot(s => { if (PL.joined === true && !s.exists) PL.msg = '심판이 입장 목록을 비웠어요. 다시 들어와 주세요.'; PL.joined = s.exists; draw(); }, () => {});
  }
  function subRole() {
    ['book', 'vote'].forEach(k => { if (PL.sub[k]) { try { PL.sub[k](); } catch (e) {} delete PL.sub[k]; } }); PL.book = null; PL.mine = null; if (!PL.role) return;
    PL.sub.book = ROLE(PL.code, PL.role).onSnapshot(s => {
      const o = PL.book; PL.book = s.exists ? s.data() : null; const n = PL.book && (PL.book.log || []).length;
      if (o && PL.book && n > (o.log || []).length) { if (!(T() && T().q)) { PL.tab = 'book'; toast(PL.book.log[0].t, PL.book.log[0].l[0]); window.scrollTo(0, 0); } vib([70, 50, 70]); }
      draw();
    }, () => { PL.msg = '책자를 열 수 없어요. 심판에게 알려 주세요.'; draw(); });
    PL.sub.vote = VOTE(PL.code, PL.role).onSnapshot(s => { let v = null; if (s.exists) { try { v = JSON.parse(s.data().to); } catch (e) {} } PL.mine = v; draw(); }, () => {});
  }
  function onRoom(p) {
    const r = T(); if (r.phase === 'closed') { LS.del('eb.code'); PL.chat = PL.modal = null; return draw(); }
    if (p && (p.ep || 0) !== (r.ep || 0)) { Object.keys(PL.sub).filter(k => k.startsWith('t_')).forEach(k => { try { PL.sub[k](); } catch (e) {} delete PL.sub[k]; }); Object.assign(PL, { th: {}, un: {}, chat: null, modal: null, burn: false, tab: 'book' }); toast('처음부터 다시', '심판이 게임을 처음으로 되돌렸어요'); p = null; }
    Object.entries(r.wh || {}).filter(([, w]) => PL.role && (w.a === PL.role || w.b === PL.role) && w.st !== 'no').forEach(([t, w]) => {
      if (!PL.sub['t_' + t]) PL.sub['t_' + t] = WT(PL.code, t).onSnapshot(s => { const x = s.exists ? s.data() : null, o = PL.th[t]; PL.th[t] = x; if (x && o && (x.msgs || []).length > (o.msgs || []).length && x.msgs[x.msgs.length - 1].r !== PL.role && PL.chat !== t) { PL.un[t] = (PL.un[t] || 0) + 1; vib(40); } draw(); }, () => {});
      const pw = p && p.wh && p.wh[t];
      if (w.st === 'req' && w.b === PL.role && (!pw || pw.st !== 'req')) { PL.modal = { k: 'in', t }; vib([80, 60, 80]); }
      if (w.st === 'on' && (!pw || pw.st !== 'on')) { PL.chat = t; PL.modal = null; PL.un[t] = 0; vib(60); }
    });
    if (p) Object.entries(p.wh || {}).forEach(([t, w]) => { const n = (r.wh || {})[t]; if (!n) return; if (w.st === 'req' && n.st === 'no' && w.a === PL.role) toast('밀담 거절', who(w.b).name + EB.josa(who(w.b).name, '이', '가') + ' 지금은 어렵대요'); if (w.st === 'on' && n.st === 'end' && PL.chat === t) { PL.chat = null; toast('밀담이 끝났어요', '기록은 밀담 탭에 남아 있어요'); } });
    if (PL.modal && PL.modal.k === 'in') { const w = (r.wh || {})[PL.modal.t]; if (!w || w.st !== 'req') PL.modal = null; }
    const a = r.q && r.q.id, b = p && p.q && p.q.id, c = r.s && r.s.k === 'claim' && !(p && p.s && p.s.k === 'claim');
    if ((a && a !== b) || c) { PL.tab = 'act'; PL.chat = null; PL.modal = null; PL.burn = false; PL.pick = null; vib(90); window.scrollTo(0, 0); }
    if (!a && !(r.s && r.s.k === 'claim') && PL.tab === 'act') PL.tab = 'book';
    draw();
  }
  let tT = null;
  function toast(t, s) { clearTimeout(tT); let e = $('#toast'); if (e) e.remove(); e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; e.setAttribute('role', 'status'); e.innerHTML = `<b>${esc(t)}</b><span>${esc(s || '')}</span>`; document.body.appendChild(e); tT = setTimeout(() => e.remove(), 3600); }
  async function join(code, name) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); name = String(name || '').trim().slice(0, 12);
    if (code.length !== 5) { PL.msg = '방 코드 5자리를 넣어 주세요.'; return draw(); } if (!name) { PL.msg = '이름을 넣어 주세요.'; return draw(); }
    PL.busy = true; PL.msg = ''; draw(); if (!EB.db) await PL.ready;
    try {
      const s = await R(code).get(); if (!s.exists || s.data().v !== 4) { PL.busy = false; PL.msg = '그 코드의 방이 없어요.'; return draw(); }
      const ref = P(code, me.id), cur = await ref.get(); await ref.set({ name, joined: (cur.exists && cur.data().joined) || now(), uid: EB.uid, kind: 'player', opened: (cur.exists && cur.data().opened) || false });
      me.name = name; LS.set('eb.name', name); PL.code = code; LS.set('eb.code', code); history.replaceState(null, '', location.pathname + '#' + code); PL.busy = false; subRoom();
    } catch (e) { PL.busy = false; PL.msg = errText(e); draw(); }
  }
  function leave() { Object.values(PL.sub).forEach(u => { try { u(); } catch (e) {} }); Object.assign(PL, { sub: {}, code: null, room: null, sec: null, role: null, book: null, mine: null, joined: null, th: {}, un: {}, chat: null, modal: null, tab: 'book' }); LS.del('eb.code'); history.replaceState(null, '', location.pathname); draw(); }
  async function send(a) {
    const q = T() && T().q; if (!q || !PL.role || PL.sending) return; PL.sending = true; PL.mine = { q: q.id, ep: T().ep || 0, a }; draw(); vib(40);
    try {
      let at = now(); try { at = EB.fb.fs.serverTimestamp(); } catch (e) {}
      await VOTE(PL.code, PL.role).set({ to: JSON.stringify({ q: q.id, ep: T().ep || 0, a }), at });
      await tx(R(PL.code), g => { if (!g.q || g.q.id !== q.id) return '이미 끝난 선택이에요'; g.ans = g.ans || {}; if (g.ans[PL.role] === q.id) return false; g.ans[PL.role] = q.id; return true; });
    } catch (e) { toast('보내지 못했어요', e.msg || errText(e)); }
    PL.sending = false; draw();
  }
  const claim = (n, f) => tx(R(PL.code), g => { if (!g.s || g.s.k !== 'claim') return '시간이 끝났어요'; g.claims = g.claims || {}; return f(g, g.claims, n); }).then(() => draw()).catch(e => { toast('안 됐어요', e.msg || errText(e)); draw(); });
  const take = n => claim(n, (g, c) => { if (g.s.fin) return '시간이 끝났어요'; if (c[n] && c[n].r && c[n].r !== PL.role) return who(c[n].r).name + EB.josa(who(c[n].r).name, '이', '가') + ' 먼저 맡았어요'; Object.keys(c).forEach(k => { if (c[k] && c[k].r === PL.role) delete c[k]; }); c[n] = { r: PL.role, t: '' }; return true; });
  const drop = n => claim(n, (g, c) => { if (g.s.fin) return '이제는 내려놓을 수 없어요'; if (c[n] && c[n].r === PL.role) delete c[n]; return true; });
  const write = (n, t) => claim(n, (g, c) => { if (!c[n] || c[n].r !== PL.role) return '내가 맡은 질문이 아니에요'; c[n].t = String(t).trim().slice(0, 40); c[n].put = 0; return true; }).then(() => toast('적었어요', 'TV에 그대로 떠요'));

  /* ---------- 밀담 ---------- */
  const wh = () => Object.entries((T() || {}).wh || {}), busy = r => wh().find(([, w]) => w.st === 'on' && (w.a === r || w.b === r)), out = () => wh().find(([, w]) => w.st === 'req' && w.a === PL.role);
  async function ask(t) {
    const c = cast(); if (!T().whOpen) return toast('밀담 시간이 아니에요', ''); if (!c[t]) return toast('빈 자리예요', '컴퓨터가 대신 고르는 자리라 밀담은 못 해요'); const id = PL.role + '-' + t + '-' + EB.rid(4).toLowerCase();
    try {
      await WT(PL.code, id).set({ m: [EB.uid, c[t]], r: [PL.role, t], msgs: [], at: now() });
      await tx(R(PL.code), g => { if (!g.whOpen) return '밀담 시간이 끝났어요'; const L = Object.values(g.wh || {}); if (L.some(w => w.st === 'on' && [w.a, w.b].includes(PL.role))) return '이미 밀담 중이에요'; if (L.some(w => w.st === 'on' && [w.a, w.b].includes(t))) return '상대가 다른 사람과 밀담 중이에요'; L.forEach(w => { if (w.st === 'req' && w.a === PL.role) w.st = 'no'; }); g.wh = g.wh || {}; g.wh[id] = { a: PL.role, b: t, st: 'req', at: now() }; return true; });
    } catch (e) { toast('신청하지 못했어요', e.msg || errText(e)); } PL.modal = null; draw();
  }
  const reply = (t, y) => tx(R(PL.code), g => { const w = (g.wh || {})[t]; if (!w || w.st !== 'req') return '이미 끝난 신청이에요'; if (y) { if (!g.whOpen) return '밀담 시간이 끝났어요'; if (Object.values(g.wh).some(x => x !== w && x.st === 'on' && [x.a, x.b].some(r => r === w.a || r === w.b))) return '둘 중 한 명이 다른 밀담 중이에요'; w.st = 'on'; w.on = now(); Object.values(g.wh).forEach(x => { if (x !== w && x.st === 'req' && [x.a, x.b].includes(PL.role)) x.st = 'no'; }); } else w.st = 'no'; return true; }).then(() => { PL.modal = null; draw(); }).catch(e => { PL.modal = null; toast('안 됐어요', e.msg || errText(e)); draw(); });
  const endW = t => tx(R(PL.code), g => { const w = (g.wh || {})[t]; if (w) { if (w.st === 'on') { w.st = 'end'; w.end = now(); } else if (w.st === 'req') w.st = 'no'; } return true; }).catch(() => {});
  async function say(t) { t = String(t || '').trim().slice(0, 400); if (!t || !PL.chat) return; const w = (T().wh || {})[PL.chat]; if (!w || w.st !== 'on') return toast('밀담이 끝났어요', ''); try { await tx(WT(PL.code, PL.chat), x => { x.msgs = (x.msgs || []).concat({ r: PL.role, t, at: now() }).slice(-200); return true; }); } catch (e) { toast('보내지 못했어요', e.msg || errText(e)); } }

  /* ---------- 화면 ---------- */
  const home = () => `<div class="home"><a class="back" href="../">← 보겜 월드</a><div class="hero"><img src="art/bg_out.webp" alt=""><h1>우린 앞으로<br>어떻게 살아가야 하는가</h1></div><form class="card stack" data-form="join"><label for="jc">방 코드</label><input id="jc" name="code" class="up" maxlength="5" value="${esc(EB.hash() || PL.code || '')}" placeholder="TV에 나온 5자리" autocomplete="off"><label for="jn">이름</label><input id="jn" name="name" maxlength="12" value="${esc(me.name)}" placeholder="내 이름" autocomplete="off"><button class="btn pri big" ${PL.busy ? 'disabled' : ''}>${PL.busy ? '들어가는 중…' : '들어가기'}</button>${PL.msg ? `<p class="msg" role="alert">${esc(PL.msg)}</p>` : ''}</form><div class="two"><a class="btn" href="?gm">심판 화면</a><a class="btn" href="?screen">TV 화면</a></div></div>`;
  function header() { const r = PL.role ? who(PL.role) : null; return `<header class="hd">${r ? av(r.id) : ''}<div><b>${r ? esc(r.name) : esc(me.name)}</b><small>${esc(PL.book ? '화면은 나만 봐요' : '방 ' + PL.code)}</small></div><span class="tm" data-tm></span></header>`; }
  function book() {
    const b = PL.book, r = T();
    if (!PL.role) return `<div class="wait"><div class="spin"></div><h2>들어왔어요</h2><p>심판이 역할을 정하면 책자가 열려요.</p></div>`; if (!b) return `<div class="wait"><div class="spin"></div><p>책자를 받는 중…</p></div>`;
    if (!opened()) return `<div class="seal">${av(b.id, 'xl')}<h2>당신은 ${esc(b.name)}${EB.josa(b.name, '이에요', '예요')}</h2><p>${esc(b.L.seal)}</p><button class="btn pri big" data-act="ph-open">책자 열기</button></div>`;
    let h = ''; (b.log || []).forEach((x, i) => { h += `<section class="card log ${i ? '' : 'new'}"><p class="k">${esc(x.t)}</p>${x.l.map(l => `<p>${esc(l)}</p>`).join('')}</section>`; });
    if (b.film) h += `<div class="film"><video ${EB.mAttr(b.film)} muted loop playsinline preload="metadata"></video><button class="snd big" data-act="ph-big" aria-label="크게 보기">${ico('full')}</button><button class="snd" data-act="ph-snd" aria-label="소리 켜기, 끄기">${ico('mute')}</button></div>`;
    h = `<section class="creed"><small>${esc(b.L.hc)}</small><p>${esc(b.creed)}</p></section>` + h;
    h += `<section class="sec all"><h2>${esc(b.all.h)}</h2>${b.all.l.map(l => `<p>${esc(l)}</p>`).join('')}</section><section class="sec"><h2>${esc(b.L.hw)}</h2>${b.why.map(l => `<p>${esc(l)}</p>`).join('')}</section>`;
    if (b.memo) h += `<figure class="memo">${b.memo.map(l => `<p>${esc(l)}</p>`).join('')}<figcaption>${esc(b.L.memo)}</figcaption></figure>`;
    h += `<section class="sec"><h2>${esc(b.L.h[0])}</h2>${b.night.map(l => `<p>${esc(l)}</p>`).join('')}</section>`;
    if (b.photo) h += `<figure class="shot"><img ${EB.mAttr(b.photo.m)} alt=""><figcaption>${esc(EB.fill(b.L.photo, { n: b.photo.n }))}</figcaption></figure>`;
    if (b.voice) h += `<div class="voice"><small>${esc(b.L.voice)}</small><p>${ico('sound')} ${esc(b.voice)}</p></div>`;
    h += `<section class="sec"><h2>${esc(b.L.h[1])}</h2>${b.year.map(l => `<p>${esc(l)}</p>`).join('')}</section><section class="sec"><h2>${esc(b.L.h[2])}</h2><ul>${b.know.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section><section class="goal"><div><small>${esc(b.L.h[3])}</small><p>${esc(b.keep)}</p></div><div><small>${esc(b.L.h[4])}</small><p>${esc(b.find)}</p></div></section>`;
    return h;
  }
  function act() {
    const r = T(), s = r.s || {}; if (!PL.role || !PL.book || !opened()) return book(); if (s.k === 'claim') return vClaim(s);
    const q = q0(), a = ans(); if (!q) return `<div class="wait"><h2>지금은 고를 것이 없어요</h2></div>`; if (q.k === 'wait') return `<div class="wait"><div class="spin"></div></div>`;
    const sent = a !== undefined ? `<p class="ok">골랐어요. 시간이 끝나기 전까지는 바꿀 수 있어요.</p>` : '';
    if (q.k === 'yn') return `<div class="q"><p class="k">원준이 묻는다</p><h2>“${esc(q.t)}”</h2><div class="yn2"><button class="${a === 'y' ? 'on' : ''}" data-act="ph-send" data-v='"y"'>그렇다</button><button class="${a === 'n' ? 'on' : ''}" data-act="ph-send" data-v='"n"'>아니다</button></div><p class="mute">대답은 이름과 함께 TV에 남아요.</p></div>`;
    if (q.k === 'who') { const L = [...EB.SEATS.filter(x => q.self || x !== PL.role), ...(q.c || [])]; return `<div class="q">${(q.lines || []).map(l => `<p class="ln">${esc(l)}</p>`).join('')}<h2>${esc(q.t)}</h2>${grid(L, a)}${q.none ? `<button class="btn big ${a === 'none' ? 'on' : ''}" data-act="ph-send" data-v='"none"'>${esc(q.none)}</button>` : ''}${sent}</div>`; }
    if (q.k === 'say') return vSay(q.t, a);
    let h = `<div class="q">${q.film ? `<div class="film"><video ${EB.mAttr(q.film)} muted playsinline preload="auto"></video></div>` : ''}${(q.lines || []).map(l => `<p class="ln">${esc(l)}</p>`).join('')}`;
    if (q.msg) h += `<div class="sms"><small>원준</small><p>${esc(q.msg)}</p></div>`;
    if (q.ok) return h + `<button class="btn pri big" data-act="ph-send" data-v='"ok"' ${a !== undefined ? 'disabled' : ''}>${a !== undefined ? '기다리는 중…' : esc(q.ok)}</button></div>`;
    if (q.who) { const cur = a && a.w ? a.w : a; return h + `<h3>${esc(q.text)}</h3>${grid(q.who, cur, q.cover ? 'w' : '')}${a !== undefined ? '<p class="ok">골랐어요.</p>' : ''}</div>`; }
    if (q.text) h += `<h3>${esc(q.text)}</h3>`; const v = a && a.a ? a.a : a;
    h += `<div class="opts">${q.opts.map(([k, t, u]) => `<button class="${v === k || (k === 'burn' && PL.burn) ? 'on' : ''}" data-act="${k === 'burn' ? 'ph-burn' : 'ph-send'}" data-v='${JSON.stringify(q.env ? { a: k } : k)}'>${esc(t)}${u ? `<small>${esc(u)}</small>` : ''}</button>`).join('')}</div>`;
    if (q.env && (PL.burn || v === 'burn')) h += `<p class="k">${esc(PL.book.L.burn)}</p><div class="envp">${q.env.map(e => `<button class="${a && a.w === e.r ? 'on' : ''}" data-act="ph-send" data-v='${JSON.stringify({ a: 'burn', w: e.r })}'><em>${e.n}</em>${esc(who(e.r).name)}</button>`).join('')}</div>`;
    return h + sent + '</div>';
  }
  const grid = (L, a, w) => `<div class="who">${L.map(x => `<button class="${a === x ? 'on' : ''}" data-act="ph-send" data-v='${JSON.stringify(w ? { w: x } : x)}'>${av(x)}<b>${esc(who(x).name)}</b></button>`).join('')}</div>`;
  function vClaim(s) {
    const c = T().claims || {}, my = Object.keys(c).find(k => c[k] && c[k].r === PL.role), fin = s.fin;
    return `<div class="q"><h2>${my ? '내가 맡은 질문' : '질문을 하나 맡아요'}</h2><p class="mute">${fin ? '이대로 경찰 앞에서 다시 나와요. 대답은 지금도 고칠 수 있어요.' : '한 사람이 하나씩. 경찰에게 할 대답을 한 줄로 적으면 TV에 그대로 떠요. 거짓말이어도 돼요.'}</p>${my ? `<div class="myq"><p>${my}. ${esc(s.q[my - 1])}</p><form data-form="lie" data-n="${my}"><input id="lie" name="t" maxlength="40" value="${esc(c[my].t || '')}" placeholder="경찰에게 할 대답" autocomplete="off" aria-label="경찰에게 할 대답"><button class="btn pri">적기</button></form>${fin ? '' : `<button class="lnk" data-act="ph-drop" data-v="${my}">이 질문 내려놓기</button>`}</div>` : ''}<div class="qs">${s.q.map((q, i) => { const n = i + 1, x = c[n], w = n === 8 ? 'wj' : x && x.r; if (String(n) === my) return ''; return `<div class="${w ? 'tk' : ''}"><i>${n}</i><div><p>${esc(q)}</p>${PL.book && PL.book.qn === n ? '<small class="kn">나는 이 답을 안다</small>' : ''}${w ? `<small>${esc(who(w).name)}${x && x.t ? ': ' + esc(x.t) : ''}</small>` : ''}</div>${w || fin ? '' : `<button class="btn sm" data-act="ph-take" data-v="${n}">맡기</button>`}</div>`; }).join('')}</div></div>`;
  }
  function vSay(t, a) {
    const s = T(), c = s.claims || {}, n = Object.keys(c).find(k => c[k] && c[k].r === PL.role), L = [...EB.SEATS.filter(x => x !== PL.role), 'wj'], w = a && a.w;
    return `<div class="q">${n ? `<div class="myq"><small>${esc(t.me)}</small><p>${esc((PL.qs || [])[n - 1] || '')}</p><small>${esc(t.lie)}</small><p class="lie">“${esc(c[n].t || '')}”</p></div>` : ''}<div class="opts big"><button class="${w || PL.pick === 'w' ? 'on' : ''}" data-act="ph-pickw"><b>${esc(t.a)}</b><small>${esc(t.as)}</small></button>${w || PL.pick === 'w' ? grid(L, w, 'w') : ''}<button class="${a === 'all' ? 'on' : ''}" data-act="ph-send" data-v='"all"'><b>${esc(t.b)}</b><small>${esc(t.bs)}</small></button></div>${a !== undefined ? '<p class="ok">골랐어요. 시간이 끝나기 전까지는 바꿀 수 있어요.</p>' : ''}</div>`;
  }
  function clue() {
    const r = T(), c = r.claims || {}, i = r.i, S = EB.STEPS, at = id => S.findIndex(x => x.id === id); let h = '';
    const ph = Object.entries(r.photos || {}); if (ph.length) h += `<h2 class="h">열린 사진</h2><div class="phg">${ph.map(([n, m]) => m && m.f ? `<figure><img ${EB.mAttr(m)} alt=""><figcaption>${n}번</figcaption></figure>` : `<figure class="no"><span>없음</span><figcaption>${n}번</figcaption></figure>`).join('')}</div>`;
    if (r.ev) h += `<h2 class="h">${esc(PL.book ? PL.book.L.env : '')}</h2><div class="envp ro">${r.ev.env.map(e => `<span class="${e.b ? 'gone' : e.e ? 'em' : ''}"><em>${e.n}</em>${esc(who(e.r).name)}</span>`).join('')}</div><p class="mute">${esc(PL.book ? EB.fill(PL.book.L.envn, { n: String(r.ev.steps) }) : '')}</p>`;
    if (PL.qs) h += `<h2 class="h">부모님의 질문</h2><div class="qs ro">${PL.qs.map((q, k) => { const x = c[k + 1]; return `<div><i>${k + 1}</i><div><p>${esc(q)}</p>${x && x.r ? `<small>${esc(who(x.r).name)}${x.t ? ': ' + esc(x.t) : ''}</small>` : ''}</div></div>`; }).join('')}</div>`;
    if (PL.al) h += `<h2 class="h">작년에 한 말 (밤 10시 58분)</h2><div class="al">${PL.al.map(([p, t]) => `<div>${p.map(x => av(x, 's')).join('')}<b>${p.map(x => esc(who(x).name)).join(', ')}</b><span>${esc(t)}</span></div>`).join('')}</div>`;
    return h || `<div class="wait"><h2>아직 나온 것이 없어요</h2></div>`;
  }
  function whisper() {
    const r = T(), my = PL.role && busy(PL.role), o = out(); if (!PL.role) return `<div class="wait"><h2>역할을 받은 뒤에 할 수 있어요</h2></div>`; let h = '';
    if (my) { const [t, w] = my, x = w.a === PL.role ? w.b : w.a; h += `<button class="btn pri big" data-act="ph-chat" data-v="${t}">${esc(who(x).name)}${EB.josa(who(x).name, '과', '와')} 밀담 중 · 열기</button>`; } else if (o) h += `<div class="card row"><p>${esc(who(o[1].b).name)}의 대답을 기다리는 중</p><button class="btn sm" data-act="ph-wend" data-v="${o[0]}">취소</button></div>`;
    h += `<p class="mute">${r.whOpen ? '둘만 보는 대화예요. 누구와 이야기하는지는 TV에 떠요.' : '지금은 밀담 시간이 아니에요. 이야기 시간에 열려요.'}</p><div class="who">${EB.SEATS.filter(x => x !== PL.role).map(x => `<button data-act="ph-ask" data-v="${x}" ${!r.whOpen || my || o || busy(x) || !cast()[x] ? 'disabled' : ''}>${av(x)}<b>${esc(who(x).name)}</b>${busy(x) ? '<small>밀담 중</small>' : ''}</button>`).join('')}</div>`;
    const past = wh().filter(([, w]) => w.st === 'end' && (w.a === PL.role || w.b === PL.role)).sort((a, b) => (b[1].end || 0) - (a[1].end || 0)); if (past.length) h += `<h2 class="h">지난 밀담</h2>${past.map(([t, w]) => { const x = w.a === PL.role ? w.b : w.a; return `<button class="pastw" data-act="ph-chat" data-v="${t}">${av(x, 's')}<b>${esc(who(x).name)}</b><small>${((PL.th[t] || {}).msgs || []).length}개</small></button>`; }).join('')}`;
    return h;
  }
  function tabs() { const r = T(), un = Object.values(PL.un).reduce((a, b) => a + b, 0), hasAct = r.q || (r.s && r.s.k === 'claim'); const L = [['book', '책자', 'book', 0], ['clue', '단서', 'search', 0], ['wh', '밀담', 'whisper', un]]; if (hasAct) L.push(['act', '선택', 'hand', r.q && ans() === undefined ? 1 : 0]); return `<nav class="tabs">${L.map(([k, l, i, n]) => `<button class="${PL.tab === k ? 'on' : ''} ${k === 'act' ? 'hot' : ''}" data-act="ph-tab" data-v="${k}">${ico(i)}<span>${l}</span>${n ? `<i class="dot">${n}</i>` : ''}</button>`).join('')}</nav>`; }
  function chat() {
    const t = PL.chat, w = (T().wh || {})[t]; if (!w) return ''; const x = w.a === PL.role ? w.b : w.a, on = w.st === 'on';
    return `<div class="chat"><div class="chat-h"><button class="btn sm" data-act="ph-chatx" aria-label="닫기">${ico('prev')}</button>${av(x, 's')}<b>${esc(who(x).name)}</b>${on ? `<button class="btn sm" data-act="ph-wend" data-v="${t}">끝내기</button>` : ''}</div><div class="chat-b" id="chatb"></div>${on ? `<form class="chat-f" data-form="chat"><input name="t" maxlength="400" placeholder="메시지" autocomplete="off" aria-label="메시지"><button class="btn pri">보내기</button></form>` : ''}</div>`;
  }
  function modal() {
    const m = PL.modal; if (!m) return ''; if (m.k === 'ask') return `<div class="modal"><div>${av(m.v, 'l')}<h2>${esc(who(m.v).name)}에게 밀담 신청</h2><div class="two"><button class="btn" data-act="ph-mx">취소</button><button class="btn pri" data-act="ph-askgo" data-v="${m.v}">신청</button></div></div></div>`;
    const w = (T().wh || {})[m.t]; if (!w) return ''; return `<div class="modal"><div>${av(w.a, 'l')}<h2>${esc(who(w.a).name)}${EB.josa(who(w.a).name, '이', '가')} 밀담을 신청했어요</h2><div class="two"><button class="btn" data-act="ph-no" data-v="${m.t}">거절</button><button class="btn pri" data-act="ph-yes" data-v="${m.t}">받기</button></div></div></div>`;
  }
  const banner = () => { const s = T().s || {}; return ['film', 'letter', 'note', 'card', 'alibi', 'ev', 'dawn', 'photo', 'dev', 'blank', 'nameres', 'reply', 'end', 'rows', 'said', 'last'].includes(s.k) ? `<p class="look">${ico('tv')} TV를 봐 주세요</p>` : ''; };
  let q = false, last = '', lc = '', lm = '', lmsg = '';
  const draw = EB.phDraw = () => { if (q || EB.MODE !== 'ph') return; q = true; requestAnimationFrame(() => { q = false; paint(); }); };
  const layer = id => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; document.body.appendChild(e); } return e; };
  function paint() {
    const app = $('#app'), ae = document.activeElement; if (EB.PTR.down) { EB.PTR.later = draw; return; }
    if (PL.room === false) { PL.msg = '그 방은 더 이상 없어요.'; const m = PL.msg; leave(); PL.msg = m; PL.room = null; }
    if (!PL.code || PL.joined === false) { document.body.className = 'm-home'; layer('chatL').innerHTML = layer('modL').innerHTML = ''; lc = lm = last = ''; const v = ['jc', 'jn'].map(i => [i, (document.getElementById(i) || {}).value]), f = ae && ae.id; app.innerHTML = home(); v.forEach(([i, x]) => { const e = document.getElementById(i); if (e && x) e.value = x; }); if (f && /^j[cn]$/.test(f)) { const e = document.getElementById(f); if (e) e.focus(); } return; }
    document.body.className = 'm-ph'; const r = T(); if (!r) { app.innerHTML = `<div class="ph"><div class="wait"><div class="spin"></div><p>방 ${esc(PL.code)}에 들어가는 중…</p></div></div>`; last = ''; return; }
    if (r.s && r.s.k === 'letter') PL.qs = r.s.q; if (r.s && r.s.q && r.s.k === 'claim') PL.qs = r.s.q; if (r.s && r.s.k === 'alibi') PL.al = r.s.rows;
    const mk = 'eb.mem.' + PL.code; if (PL.qs || PL.al) LS.set(mk, { q: PL.qs, a: PL.al }); else { const m = LS.get(mk, null); if (m) { PL.qs = m.q; PL.al = m.a; } }
    if (r.phase === 'closed') { layer('chatL').innerHTML = layer('modL').innerHTML = ''; const h = `<div class="ph"><div class="wait"><h2>오늘은 여기까지예요</h2><p>함께해 줘서 고마워요.</p>${r.next ? `<button class="btn pri big" data-act="ph-next" data-v="${esc(r.next)}">새 방 ${esc(r.next)}에 들어가기</button>` : ''}<button class="btn" data-act="ph-leave">처음 화면으로</button></div></div>`; if (h !== last) { app.innerHTML = h; last = h; } return; }
    const hasAct = r.q || (r.s && r.s.k === 'claim'); if (PL.tab === 'act' && !hasAct) PL.tab = 'book';
    if (ae && ae.id === 'lie' && PL.tab === 'act') { const h0 = act(); if (h0 !== PL._lh) { PL._lh = h0; setTimeout(draw, 900); } return EB.tick(); }
    const h = `<div class="ph">${header()}<main class="bd">${PL.tab === 'act' ? '' : banner()}${PL.tab === 'book' ? book() : PL.tab === 'clue' ? clue() : PL.tab === 'wh' ? whisper() : act()}</main>${PL.role ? tabs() : ''}</div>`;
    if (h !== last) { const y = window.scrollY, same = app.dataset.t === PL.tab, keep = [...app.querySelectorAll('video.ready')]; app.innerHTML = h; app.dataset.t = PL.tab; last = h; [...app.querySelectorAll('video[data-m]')].forEach(v => { const o = keep.find(k => k.dataset.m === v.dataset.m); if (o) { v.replaceWith(o); if (o.loop || !o.ended) o.play().catch(() => {}); } }); EB.hydrate(app); EB.tick(); if (same) window.scrollTo(0, y); }
    const w = PL.chat && (r.wh || {})[PL.chat], ck = w ? PL.chat + w.st : ''; if (ck !== lc) { layer('chatL').innerHTML = w ? chat() : ''; lc = ck; lmsg = ''; }
    if (w) { const ms = (((PL.th[PL.chat] || {}).msgs) || []).map(m => `<p class="${m.r === PL.role ? 'me' : ''}">${esc(m.t)}</p>`).join(''); if (ms !== lmsg) { const b = $('#chatb'); if (b) { b.innerHTML = ms; b.scrollTop = b.scrollHeight; } lmsg = ms; } }
    const m = modal(); if (m !== lm) { layer('modL').innerHTML = m; lm = m; }
  }
  EB.H = EB.H || {};
  Object.assign(EB.H, {
    'ph-tab': v => { PL.tab = v; draw(); window.scrollTo(0, 0); }, 'ph-open': () => { PL.tab = 'book'; LS.set('eb.op.' + PL.code + '.' + (T().ep || 0), true); vib(40); draw(); window.scrollTo(0, 0); P(PL.code, me.id).update({ opened: true }).catch(() => {}); },
    'ph-send': v => { const a = JSON.parse(v); if (!(a && a.a === 'burn')) PL.burn = false; if (a === 'all') PL.pick = null; send(a); }, 'ph-burn': () => { PL.burn = true; draw(); }, 'ph-pickw': () => { PL.pick = 'w'; draw(); },
    'ph-take': v => take(+v), 'ph-drop': v => drop(+v), 'ph-leave': leave, 'ph-next': v => { leave(); join(v, me.name); },
    'ph-big': (v, e) => { const x = e.parentNode.querySelector('video'), b = e.parentNode.querySelector('[data-act="ph-snd"]'); x.muted = false; if (b) b.innerHTML = ico('sound'); x.play().catch(() => {}); try { const f = x.requestFullscreen || x.webkitRequestFullscreen || x.webkitEnterFullscreen; const p = f && f.call(x); if (p && p.catch) p.catch(() => {}); } catch (_) {} },
    'ph-snd': (v, e) => { const x = e.parentNode.querySelector('video'); x.muted = !x.muted; e.innerHTML = ico(x.muted ? 'mute' : 'sound'); x.play().catch(() => {}); },
    'ph-ask': v => { PL.modal = { k: 'ask', v }; draw(); }, 'ph-askgo': ask, 'ph-mx': () => { PL.modal = null; draw(); }, 'ph-yes': v => reply(v, true), 'ph-no': v => reply(v, false), 'ph-wend': endW, 'ph-chat': v => { PL.chat = v; PL.un[v] = 0; draw(); }, 'ph-chatx': () => { PL.chat = null; draw(); }
  });
  EB.phForm = (k, f) => { if (k === 'join') join(f.code.value, f.name.value); if (k === 'lie') { const t = f.t.value; f.t.blur(); if (t.trim()) write(+f.dataset.n, t); } if (k === 'chat') { const t = f.t.value; f.t.value = ''; say(t); } };
  EB.phBoot = async function () {
    document.body.className = 'm-home'; const h = EB.hash(); if (/^[A-Z0-9]{5}$/.test(h) && h !== PL.code) PL.code = null; draw();
    PL.ready = EB.waitBogem(); const b = await PL.ready; if (!b.db) { PL.msg = '게임 서버에 연결할 수 없어요. 새로고침해 주세요.'; return draw(); }
    EB.db = b.db; EB.fb = b.fb; EB.uid = b.fb && b.fb.user && b.fb.user.uid; if (PL.code) subRoom(); else draw();
  };
})();
