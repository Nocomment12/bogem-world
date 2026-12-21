/* 죽은 자는 말이 없다 — 진행 화면 · 심판 조종 화면 · 플레이어 화면 */
(function () {
  const MM = window.MM, esc = MM.esc, ico = MM.ico;
  const $ = s => document.querySelector(s);
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rid = n => { const a = new Uint32Array(n); crypto.getRandomValues(a); return Array.from(a, x => ALPH[x % ALPH.length]).join(''); };
  const clone = o => JSON.parse(JSON.stringify(o));
  const now = () => Date.now();
  const params = new URLSearchParams(location.search);
  const MODE = params.has('gm') ? 'gm' : params.has('screen') ? 'scr' : 'ph';
  const hashCode = () => decodeURIComponent(location.hash.slice(1)).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pageUrl = () => location.href.split('#')[0].split('?')[0];
  const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  let db = null, fb = null, uid = null, bootErr = null, readyP = Promise.resolve();
  let me = { id: LS.get('mm.pid', null), name: LS.get('mm.name', '') };
  if (typeof me.id !== 'string' || !/^p[a-z0-9]{10}$/.test(me.id)) { me.id = 'p' + rid(10).toLowerCase(); LS.set('mm.pid', me.id); }

  /* ---------- 저장소 ---------- */
  const R = c => db.doc('mm/' + c);
  const P = (c, p) => db.doc('mm/' + c + '/players/' + p);
  const PC = c => db.collection('mm/' + c + '/players');
  const SEC = c => db.doc('mm-secret/' + c);
  const ROLE = (c, r) => db.doc('mm-secret/' + c + '/roles/' + r);
  const VOTE = (c, r) => db.doc('mm-secret/' + c + '/votes/' + r);
  const VOTES = c => db.collection('mm-secret/' + c + '/votes');
  const WT = (c, t) => db.doc('mm-whisper/' + c + '/t/' + t);
  const errText = e => { const c = String((e && e.code) || '').replace('firestore/', ''); return c === 'permission-denied' ? '서버가 막고 있어요. 초대받은 기기인지, Firebase 규칙을 새로 게시했는지 확인해 주세요.' : c === 'unavailable' ? '서버에 연결할 수 없어요. 인터넷을 확인해 주세요.' : c === 'aborted' ? '동시에 눌러서 반영이 안 됐어요. 다시 눌러 주세요.' : c === 'resource-exhausted' ? '오늘 무료 사용량을 다 썼어요.' : '연결이 불안정해요. 잠시 후 다시 해 주세요.'; };
  // 손가락이 화면에 닿아 있는 동안에는 화면을 다시 그리지 않아요 (누르던 버튼이 바뀌어 탭이 씹히지 않게)
  const PTR = { down: false, later: null, t: 0 };
  const ptrUp = () => { if (!PTR.down) return; PTR.down = false; const f = PTR.later; PTR.later = null; if (f) setTimeout(f, 30); };
  document.addEventListener('pointerdown', () => { PTR.down = true; PTR.t = now(); }, true);
  document.addEventListener('pointerup', ptrUp, true); document.addEventListener('pointercancel', ptrUp, true);
  setInterval(() => { if (PTR.down && now() - PTR.t > 4000) ptrUp(); }, 1000);
  let wq = Promise.resolve();
  function txDoc(ref, fn) {
    wq = wq.then(async () => {
      let err = null;
      const step = cur => { err = null; if (!cur) { err = '방을 찾을 수 없어요'; return null; } const g = clone(cur); const out = fn(g); if (out !== true) { err = typeof out === 'string' ? out : null; return null; } g.mv = (g.mv || 0) + 1; return JSON.parse(JSON.stringify(g)); };
      await ref.tx(step);
      if (err) throw { msg: err };
    });
    const p = wq; wq = wq.catch(() => {}); return p;
  }

  /* ---------- 공통 계산 ---------- */
  const tLeft = t => !t ? null : t.run ? Math.max(0, t.end - now()) : Math.max(0, t.left || 0);
  const fmt = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const roleOf = (room, id) => (room && room.roles || []).find(r => r.id === id) || { id, name: id, color: '#888', g: '남' };
  const FULL = { lobby: 1, brief: 1, narr: 1, act: 1, truth: 1, culprit: 1, result: 1, ending: 1, epilogue: 1, goals: 1, credits: 1 };
  const LOOK = { narr: 1, act: 1, info: 1, map: 1, intro: 1, clue: 1, truth: 1, culprit: 1, result: 1, ending: 1, epilogue: 1, goals: 1, credits: 1 };
  function sceneLabel(s) {
    if (!s) return '';
    const a = s.act ? s.act + '막' : '';
    switch (s.type) {
      case 'lobby': return '입장 대기';
      case 'brief': return '책자 읽는 시간';
      case 'act': return a + ' · ' + s.title;
      case 'clue': return (a ? a + ' · ' : '') + '증거 공개';
      case 'discuss': return a + ' · ' + s.title;
      case 'vote': return '범인 지목';
      case 'result': return '투표 결과';
      case 'culprit': return '범인 공개';
      case 'truth': return '그날 밤의 진실';
      case 'ending': return '엔딩';
      case 'epilogue': return '에필로그';
      case 'goals': return '개인 목표';
      case 'credits': return '끝';
      default: return s.title || '';
    }
  }
  const waitBogem = () => new Promise(r => { if (window.bogem) return r(window.bogem); const t = setTimeout(() => { if (!window.bogemGate) r({ db: null, error: 'timeout' }); }, 15000); window.addEventListener('bogem-gate', () => clearTimeout(t), { once: true }); window.addEventListener('bogem-ready', () => { clearTimeout(t); r(window.bogem); }, { once: true }); });

  /* ---------- 시나리오 잠금 해제 (심판 기기에서만) ---------- */
  async function unlockScenario(pass) {
    const res = await fetch('scenario.enc.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('fetch');
    const e = await res.json();
    const b64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(e.salt), iterations: e.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key, b64(e.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }

  /* ---------- 공용 조각 ---------- */
  const md = s => `<div class="md">${MM.md(s)}</div>`;
  function typeLines(box, lines, opt) {
    opt = opt || {};
    const token = {}; box._tok = token;
    box.innerHTML = lines.map(() => '<p></p>').join('');
    const ps = [...box.children];
    let li = 0, ci = 0;
    const speed = opt.speed || 42;
    const step = () => {
      if (box._tok !== token || !box.isConnected) return;
      if (li >= lines.length) { if (opt.done) opt.done(); return; }
      const p = ps[li], s = lines[li];
      p.classList.add('show');
      ci++;
      p.innerHTML = esc(s.slice(0, ci)) + (ci < s.length ? '<span class="cur"></span>' : '');
      if (opt.sound && ci % 2 === 0 && s[ci - 1] !== ' ') MM.Sound.key();
      if (ci >= s.length) { li++; ci = 0; setTimeout(step, opt.pause || 900); }
      else setTimeout(step, speed + (/[,.?!…]/.test(s[ci - 1]) ? 260 : 0));
    };
    setTimeout(step, opt.delay || 300);
  }
  const md2rows = t => String(t || '').split('\n').filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1).map(l => l.split('|').slice(1, -1).map(x => x.trim()));
  const sentences = t => String(t || '').replace(/([.?!"”])\s+/g, '$1\n').split('\n').map(x => x.trim()).filter(Boolean);

  /* =====================================================================
     심판 조종 화면
     ===================================================================== */
  const GM = { admin: null, scen: null, code: LS.get('mm.gmcode', null), room: null, players: {}, sec: { cast: {}, names: {} }, votes: {}, tab: 'run', msg: '', busy: false, draft: null, marks: LS.get('mm.marks', {}), unsub: [], passErr: '', adminErr: '' };
  const gmRoles = () => GM.scen ? GM.scen.roles : [];
  const clueById = id => GM.scen.clues.find(c => c.id === id);
  const clueN = id => GM.scen.clues.findIndex(c => c.id === id) + 1;
  const boardItem = id => { const c = clueById(id); return { id: c.id, n: clueN(id), act: c.act, title: c.title, from: c.from, kind: c.kind, bj: JSON.stringify(c.body || {}) }; };
  function actAt(i) { let a = 0; GM.scen.scenes.slice(0, i + 1).forEach(s => { if (s.type === 'act') a = s.act; }); return a; }
  function caughtOf(room) { return !!(room && room.result && room.result.caught); }
  function scenePayload(i, room) {
    const S = GM.scen, s = S.scenes[i], caught = caughtOf(room);
    const base = { i, type: s.type, title: s.title || '', sub: s.sub || '', act: s.act || actAt(i) };
    if (['result', 'culprit', 'truth', 'ending', 'epilogue', 'goals', 'credits', 'vote'].includes(s.type)) base.act = 0;
    switch (s.type) {
      case 'narr': case 'act': case 'truth': return { ...base, lines: s.lines || [] };
      case 'info': return { ...base, blocks: s.parts.map(h => h === 'lead' ? { h: '', md: S.common.lead } : (S.common.sections.find(x => x.h === h) || { h, md: '' })) };
      case 'map': return { ...base, blocks: ['오늘 밤 일정', '상담 순서'].map(h => S.common.sections.find(x => x.h === h) || { h, md: '' }) };
      case 'clue': return { ...base, clue: s.clue, title: clueById(s.clue).title };
      case 'culprit': return { ...base, role: S.culprit, caught };
      case 'ending': { const e = S.endings[s.role]; return { ...base, role: s.role, title: roleOf({ roles: S.roles }, s.role).name, text: typeof e === 'string' ? e : (caught ? e.caught : e.escaped) }; }
      case 'epilogue': return { ...base, text: caught ? S.epilogue.caught : S.epilogue.escaped };
      case 'goals': return { ...base, texts: Object.fromEntries(S.roles.map(r => [r.id, S.booklets[r.id].goals])) };
      default: return base;
    }
  }
  function tallyVotes() {
    const S = GM.scen, votes = {}, tally = {};
    S.roles.forEach(r => { tally[r.id] = 0; });
    Object.entries(GM.votes).forEach(([r, v]) => { if (v && v.to && tally[v.to] != null && GM.sec.cast[r]) { votes[r] = v.to; tally[v.to]++; } });
    const mx = Math.max(0, ...Object.values(tally));
    const top = mx > 0 ? Object.keys(tally).filter(k => tally[k] === mx) : [];
    return { votes, tally, top, caught: top.length === 1 && top[0] === S.culprit };
  }
  function goalsResult(room) {
    const S = GM.scen, res = room.result || { votes: {}, caught: false }, out = {};
    S.roles.forEach(r => {
      const m = GM.marks[r.id] || {};
      const g1 = r.id === S.culprit ? !res.caught : res.votes[r.id] === S.culprit;
      out[r.id] = [g1, !!m[1], !!m[2]];
    });
    return out;
  }
  function gmGo(target) {
    const S = GM.scen; if (!S) return;
    target = Math.max(0, Math.min(S.scenes.length - 1, target));
    const res = S.scenes[target].type === 'result' || target > S.scenes.findIndex(s => s.type === 'result') ? tallyVotes() : null;
    return txDoc(R(GM.code), g => {
      const from = g.si == null ? -1 : g.si;
      if (res && (S.scenes[target].type === 'result' || !g.result)) g.result = res;
      if (target > from) for (let k = Math.max(0, from + 1); k <= target; k++) { const s = S.scenes[k]; if (s.type === 'clue' && !g.board.some(b => b.id === s.clue)) g.board.push(boardItem(s.clue)); }
      const s = S.scenes[target];
      g.si = target; g.phase = 'play'; g.scene = scenePayload(target, g); g.spot = null;
      g.timer = s.timer ? { total: s.timer * 60000, left: s.timer * 60000, run: true, end: now() + s.timer * 60000 } : null;
      const open = s.type === 'discuss';
      if (g.whOpen && !open) closeWhispers(g);
      g.whOpen = open;
      g.voteOpen = s.type === 'vote';
      if (s.type === 'goals' || target > S.scenes.findIndex(x => x.type === 'goals')) g.goals = goalsResult(g);
      if (s.type === 'credits') g.phase = 'end';
      return true;
    }).catch(e => { GM.msg = e.msg || errText(e); gmRender(); });
  }
  function closeWhispers(g) { Object.values(g.wh || {}).forEach(w => { if (w.st === 'on') { w.st = 'end'; w.end = now(); } else if (w.st === 'req') w.st = 'no'; }); }
  function gmTimer(op, d) {
    return txDoc(R(GM.code), g => {
      const t = g.timer || { total: 300000, left: 300000, run: false, end: 0 };
      if (op === 'toggle') { if (t.run) { t.left = Math.max(0, t.end - now()); t.run = false; } else { t.end = now() + Math.max(0, t.left); t.run = true; } }
      if (op === 'add') { if (t.run) t.end = Math.max(now(), t.end + d); else t.left = Math.max(0, t.left + d); t.total = Math.max(0, t.total + d); }
      if (op === 'reset') { t.left = t.total; t.run = false; }
      if (op === 'set') { t.total = d; t.left = d; t.run = true; t.end = now() + d; }
      g.timer = t; return true;
    }).catch(e => { GM.msg = e.msg || errText(e); gmRender(); });
  }
  async function gmCreateRoom() {
    const S = GM.scen; GM.busy = true; GM.msg = ''; gmRender();
    try {
      let code = null;
      for (let i = 0; i < 5 && !code; i++) { const c = rid(5); if (!(await R(c).get()).exists) code = c; }
      if (!code) throw { code: 'unavailable' };
      await SEC(code).set({ cast: {}, names: {}, at: now() });
      await R(code).set({ host: uid, created: now(), phase: 'lobby', title: S.title, sub: S.sub, date: S.date, victim: S.victim, roles: S.roles.map(r => ({ id: r.id, name: r.name, g: r.g, color: r.color, motif: r.motif, tag: r.tag })), common: S.common, si: -1, scene: { type: 'lobby', title: S.title }, board: [], spot: null, timer: null, whOpen: false, wh: {}, voted: {}, voteOpen: false, result: null, goals: null, mv: 0 });
      GM.code = code; LS.set('mm.gmcode', code); GM.marks = {}; LS.set('mm.marks', {}); GM.note = '';
      const prev = LS.get('mm.gmprev', null);
      if (prev && prev !== code) { LS.del('mm.gmprev'); R(prev).update({ next: code }).catch(() => {}); }
      history.replaceState(null, '', '?gm#' + code);
      GM.busy = false; gmSubscribe();
    } catch (e) { GM.busy = false; GM.msg = errText(e); gmRender(); }
  }
  // 처음부터 다시: full이면 입장한 사람·배역까지 비워요
  async function gmReset(full) {
    const c = GM.code;
    if (!window.confirm(full ? '입장한 사람과 배역까지 모두 비우고 같은 방 코드로 처음부터 다시 시작할까요?\n플레이어는 이름을 다시 넣고 들어와야 해요.' : '장면·증거·밀담·투표를 모두 지우고 처음부터 다시 시작할까요?\n입장한 사람과 배역은 그대로 남아요.')) return;
    GM.busy = true; GM.msg = ''; gmRender();
    try {
      const room = GM.room || {};
      await Promise.all(Object.keys(GM.votes || {}).map(r => VOTE(c, r).delete().catch(() => {})));
      await Promise.all(Object.keys(room.wh || {}).map(t => WT(c, t).delete().catch(() => {})));
      if (full) {
        await Promise.all(Object.keys(GM.sec.cast || {}).map(r => ROLE(c, r).delete().catch(() => {})));
        await SEC(c).set({ cast: {}, names: {}, at: now() });
        await Promise.all(Object.keys(GM.players || {}).map(pid => P(c, pid).delete().catch(() => {})));
      } else {
        await Promise.all(Object.entries(GM.players || {}).filter(([, p]) => p.opened).map(([pid]) => P(c, pid).update({ opened: false }).catch(() => {})));
      }
      await txDoc(R(c), g => {
        Object.assign(g, { phase: 'lobby', si: -1, scene: { type: 'lobby', title: g.title }, board: [], spot: null, timer: null, whOpen: false, wh: {}, voted: {}, voteOpen: false, result: null, goals: null, ep: (g.ep || 0) + 1 });
        return true;
      });
      GM.marks = {}; LS.set('mm.marks', {}); GM.draft = null; GM.votes = {}; GM.openBk = null;
      GM.busy = false; GM.tab = full ? 'cast' : 'run';
      GM.flash = full ? '모두 비웠어요. 플레이어가 다시 들어오면 배역을 나눠 주세요.' : '처음으로 돌아갔어요. 다음 장면을 누르면 다시 시작해요.';
      gmRender(); window.scrollTo(0, 0);
      setTimeout(() => { GM.flash = ''; gmRender(); }, 4000);
    } catch (e) { GM.busy = false; GM.msg = errText(e); gmRender(); }
  }
  // 게임 끝내기: 방을 닫고(모두의 화면이 끝 화면으로), 비밀 문서는 지워요
  async function gmClose() {
    const c = GM.code;
    if (!window.confirm(`방 ${c}의 게임을 끝낼까요?\n진행 화면과 플레이어 휴대폰이 모두 끝 화면으로 바뀌고, 이 방은 다시 열 수 없어요.`)) return;
    GM.busy = true; GM.closing = true; GM.msg = ''; gmRender();
    try {
      await txDoc(R(c), g => { g.phase = 'closed'; g.closed = now(); g.timer = null; g.whOpen = false; g.voteOpen = false; g.spot = null; return true; });
      await Promise.all([
        ...Object.keys(GM.votes || {}).map(r => VOTE(c, r).delete().catch(() => {})),
        ...Object.keys((GM.room || {}).wh || {}).map(t => WT(c, t).delete().catch(() => {})),
        ...Object.keys(GM.sec.cast || {}).map(r => ROLE(c, r).delete().catch(() => {}))
      ]);
      GM.closing = false;
      gmLeave(c, `방 ${c}의 게임을 끝냈어요. 새 방을 만들면 진행 화면이 자동으로 새 방으로 넘어가요.`);
    } catch (e) { GM.busy = false; GM.closing = false; GM.msg = errText(e); gmRender(); }
  }
  function gmLeave(prev, note) {
    GM.unsub.forEach(u => { try { u(); } catch (e) {} }); GM.unsub = [];
    if (prev) LS.set('mm.gmprev', prev);
    GM.code = null; GM.room = null; GM.players = {}; GM.sec = { cast: {}, names: {} }; GM.votes = {}; GM.draft = null;
    GM.marks = {}; LS.set('mm.marks', {}); LS.del('mm.gmcode'); GM.tab = 'run'; GM.busy = false; GM.msg = ''; GM.note = note || '';
    history.replaceState(null, '', '?gm');
    gmRender(); window.scrollTo(0, 0);
  }
  function gmSubscribe() {
    GM.unsub.forEach(u => { try { u(); } catch (e) {} }); GM.unsub = [];
    const c = GM.code; GM.room = null; GM.draft = null;
    GM.unsub.push(R(c).onSnapshot(s => { if (!s.exists && !(s.metadata && s.metadata.fromCache)) { GM.room = false; gmRender(); return; } GM.room = s.exists ? s.data() : null; gmRender(); }, e => { GM.msg = errText(e); gmRender(); }));
    GM.unsub.push(PC(c).onSnapshot(q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); GM.players = o; gmRender(); }, () => {}));
    GM.unsub.push(SEC(c).onSnapshot(s => { GM.sec = s.exists ? s.data() : { cast: {}, names: {} }; GM.sec.cast = GM.sec.cast || {}; gmRender(); }, () => {}));
    GM.unsub.push(VOTES(c).onSnapshot(q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); GM.votes = o; gmRender(); }, () => {}));
  }
  const gmPlayers = () => Object.entries(GM.players).filter(([, p]) => p.kind === 'player').sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
  function gmDraft() {
    if (GM.draft) return GM.draft;
    const d = {}, byUid = {};
    gmPlayers().forEach(([pid, p]) => { byUid[p.uid] = pid; });
    Object.entries(GM.sec.cast || {}).forEach(([r, u]) => { if (byUid[u]) d[byUid[u]] = r; });
    return d;
  }
  async function gmDeploy() {
    const S = GM.scen, d = gmDraft(), cast = {}, names = {};
    const pl = GM.players;
    Object.entries(d).forEach(([pid, r]) => { if (r && pl[pid]) { cast[r] = pl[pid].uid; names[r] = String(pl[pid].name || '').slice(0, 12); } });
    if (!Object.keys(cast).length) { GM.msg = '역할을 한 명 이상 정해 주세요.'; return gmRender(); }
    GM.busy = true; GM.msg = ''; gmRender();
    try {
      for (const r of Object.keys(cast)) {
        const meta = S.roles.find(x => x.id === r), b = S.booklets[r];
        await ROLE(GM.code, r).set({ id: r, name: meta.name, g: meta.g, color: meta.color, motif: meta.motif, tag: meta.tag, lead: b.lead, sections: b.sections, goals: b.goals, culprit: r === S.culprit, at: now() });
      }
      await SEC(GM.code).set({ cast, names, at: now() });
      GM.draft = null; GM.busy = false; GM.msg = ''; GM.flash = '역할을 보냈어요. 각자 휴대폰에서 봉인된 책자를 열면 돼요.'; gmRender();
      setTimeout(() => { GM.flash = ''; gmRender(); }, 4000);
    } catch (e) { GM.busy = false; GM.msg = errText(e); gmRender(); }
  }

  function gmView() {
    if (bootErr) return `<div class="home"><div class="card"><h2>연결할 수 없어요</h2><p class="msg">${esc(bootErr)}</p></div></div>`;
    if (GM.admin === null) return `<div class="wait"><div class="spin"></div><p>관리자 확인 중…</p></div>`;
    if (!GM.admin) return `<div class="home"><a class="back" href="./">← 죽은 자는 말이 없다</a><div class="card"><h2>심판은 보겜 월드 주인만</h2><p style="color:var(--mute);font-size:14px;margin-bottom:12px">관리자 비밀번호를 넣으면 이 기기가 심판 기기가 돼요. 한 번만 하면 돼요.</p><form data-form="admin" style="display:grid;gap:8px"><input type="password" name="pw" placeholder="관리자 비밀번호" autocomplete="current-password" aria-label="관리자 비밀번호"><button class="btn pri big">심판으로 들어가기</button></form>${GM.adminErr ? `<p class="msg">${esc(GM.adminErr)}</p>` : ''}</div></div>`;
    if (!GM.scen) return `<div class="home"><a class="back" href="./">← 죽은 자는 말이 없다</a><div class="card"><h2>시나리오 열기</h2><p style="color:var(--mute);font-size:14px;margin-bottom:12px">시나리오는 암호로 잠겨 있어요. 받은 시나리오 암호를 넣으면 이 기기에서만 열려요.</p><form data-form="pass" style="display:grid;gap:8px"><input name="pass" placeholder="시나리오 암호" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="시나리오 암호"><button class="btn pri big" ${GM.busy ? 'disabled' : ''}>${GM.busy ? '여는 중…' : '열기'}</button></form>${GM.passErr ? `<p class="msg">${esc(GM.passErr)}</p>` : ''}</div></div>`;
    if (GM.code && GM.room && GM.room.phase === 'closed' && !GM.closing) { const c = GM.code; setTimeout(() => gmLeave(c, `방 ${c}은(는) 이미 끝난 게임이에요. 새 방을 만들어 주세요.`), 0); }
    if (!GM.code || GM.room === false || (GM.room && GM.room.phase === 'closed')) return `<div class="home"><a class="back" href="./">← 죽은 자는 말이 없다</a><div class="home-hero"><h1>${esc(GM.scen.title)}</h1><div class="sub">심판 조종 화면</div><p>새 게임 방을 만들면 진행 화면과 플레이어 입장 링크가 생겨요.</p></div>${rulesBadge(true)}${GM.note ? `<p class="msg" style="background:#123222;border-color:#2c6e48;color:#bdf3d1">${esc(GM.note)}</p>` : ''}<button class="btn pri big" data-act="gm-create" ${GM.busy ? 'disabled' : ''}>${GM.busy ? '만드는 중…' : '새 게임 방 만들기'}</button>${GM.room === false ? '<p class="msg">이전 방을 찾을 수 없어요. 새로 만들어 주세요.</p>' : ''}${GM.msg ? `<p class="msg">${esc(GM.msg)}</p>` : ''}</div>`;
    if (!GM.room) return `<div class="wait"><div class="spin"></div><p>방 ${esc(GM.code)} 불러오는 중…</p>${GM.msg ? `<p class="msg">${esc(GM.msg)}</p>` : ''}</div>`;
    const room = GM.room, S = GM.scen, si = room.si == null ? -1 : room.si, sc = room.scene || {};
    const tabs = [['run', '진행'], ['cast', '배역'], ['board', '증거·밀담'], ['ans', '정답']];
    const hd = `<header class="ph-hd"><div><div class="t">${esc(S.title)}</div><div class="s">심판 · 방 ${esc(GM.code)} · ${esc(sceneLabel(sc))}</div></div><span class="tm" data-tm>--:--</span><button class="btn sm hd-menu" data-act="gm-mgmt" aria-label="방 관리 (처음부터 다시 · 게임 끝내기)">방 관리</button></header>`;
    let body = `<div class="segs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${GM.tab === k}" class="${GM.tab === k ? 'on' : ''}" data-act="gm-tab" data-v="${k}">${l}</button>`).join('')}</div>`;
    if (GM.msg) body += `<p class="msg" role="alert">${esc(GM.msg)}</p>`;
    if (GM.flash) body += `<p class="msg" style="background:#123222;border-color:#2c6e48;color:#bdf3d1">${esc(GM.flash)}</p>`;
    body += rulesBadge(GM.tab === 'cast');
    if (GM.tab === 'run') body += gmRun(room, si, sc);
    if (GM.tab === 'cast') body += gmCast(room);
    if (GM.tab === 'board') body += gmBoard(room);
    if (GM.tab === 'ans') body += gmAns();
    return `<div class="ph">${hd}<main class="ph-bd">${body}</main></div>`;
  }
  function sceneName(s, i) {
    if (!s) return '';
    if (s.type === 'clue') { const c = clueById(s.clue); return `증거 #${String(clueN(s.clue)).padStart(2, '0')} ${c.title}`; }
    if (s.type === 'ending') return roleOf({ roles: GM.scen.roles }, s.role).name + ' 엔딩';
    if (s.type === 'act') return `${s.act}막 타이틀 · ${s.title}`;
    if (s.type === 'discuss') return `${s.act}막 ${s.title} (${s.timer}분)`;
    const names = { brief: '책자 읽기', narr: '오프닝 내레이션', info: '사건 개요', map: '현장 안내', intro: '자기소개', vote: '범인 투표', result: '투표 결과', culprit: '범인 공개', truth: '진실 · ' + s.title, epilogue: '에필로그', goals: '개인 목표', credits: '크레딧' };
    return names[s.type] || s.title || s.type;
  }
  function gmRun(room, si, sc) {
    const S = GM.scen, N = S.scenes.length, next = S.scenes[si + 1];
    const castN = Object.keys(GM.sec.cast || {}).length;
    const t = room.timer, tl = tLeft(t);
    let h = `<section class="gm-scene"><div class="k">장면 ${si + 1} / ${N}</div><h2>${si < 0 ? '시작 전' : esc(sceneName(S.scenes[si], si))}</h2><p>${si < 0 ? (castN ? `역할 ${castN}명 배포됨. 준비되면 시작하세요.` : '먼저 배역 탭에서 역할을 나눠 주세요.') : '진행 화면에 지금 이 장면이 떠 있어요.'}</p>
      <div class="gm-next"><button class="btn" data-act="gm-go" data-v="${si - 1}" ${si <= 0 ? 'disabled' : ''} aria-label="이전 장면">${ico('prev')}</button><button class="btn pri" data-act="gm-go" data-v="${si + 1}" ${next ? '' : 'disabled'}><span><small>다음 장면</small>${next ? esc(sceneName(next, si + 1)) : '끝'}</span>${ico('next')}</button></div></section>`;
    h += `<section class="card"><div class="gm-timer"><div><span class="lbl">타이머</span><div class="big" data-tm>--:--</div></div><div class="row"><button class="btn sm" data-act="gm-t" data-v="toggle">${t && t.run ? ico('pause') + ' 멈춤' : ico('play') + ' 시작'}</button><button class="btn sm" data-act="gm-t" data-v="-60000">-1분</button><button class="btn sm" data-act="gm-t" data-v="60000">+1분</button><button class="btn sm ghost" data-act="gm-t" data-v="reset">리셋</button></div></div>
      ${!t ? `<div class="row" style="display:flex;gap:6px;margin-top:8px">${[3, 5, 10].map(m => `<button class="btn sm" data-act="gm-tset" data-v="${m}">${m}분 타이머</button>`).join('')}</div>` : ''}
      <div class="tog"><div><b>밀담 허용</b><small>${room.whOpen ? '플레이어가 서로 밀담을 신청할 수 있어요' : '토론 장면에서 자동으로 켜져요'}</small></div><button class="sw ${room.whOpen ? 'on' : ''}" data-act="gm-wh" aria-label="밀담 허용" aria-pressed="${!!room.whOpen}"></button></div></section>`;
    const S2 = S.scenes[si] || {};
    if (S2.type === 'clue' || S2.type === 'act') {
      const a = actAt(si), di = S.scenes.findIndex((s, i) => i > si && s.type === 'discuss');
      if (di > 0) h += `<button class="btn big" style="margin-top:12px" data-act="gm-go" data-v="${di}">${ico('stack')} ${a}막 증거 한꺼번에 공개하고 토론으로</button>`;
    }
    if (room.voteOpen || S2.type === 'result') {
      const voted = S.roles.filter(r => GM.sec.cast[r.id]).map(r => `<span class="chip ${GM.votes[r.id] ? 'on' : ''}">${esc(r.name)} ${GM.votes[r.id] ? '✓' : '…'}</span>`).join(' ');
      h += `<section class="card"><h2>투표 현황</h2><div style="display:flex;flex-wrap:wrap;gap:6px">${voted}</div><p style="color:var(--mute);font-size:12.5px;margin-top:8px">누가 누구를 찍었는지는 다음 장면(투표 결과)에서 공개돼요.</p></section>`;
    }
    if (si >= S.scenes.findIndex(s => s.type === 'result') && room.result) {
      h += `<section class="card"><h2>개인 목표 체크</h2><p style="color:var(--mute);font-size:12.5px;margin-bottom:6px">1번 목표는 투표 결과로 자동 판정돼요. 2·3번은 진행을 보고 체크해 주세요. 체크는 '개인 목표' 장면에 반영돼요.</p>${S.roles.filter(r => GM.sec.cast[r.id]).map(r => { const g = S.booklets[r.id].goals, m = GM.marks[r.id] || {}; const auto = goalsResult(room)[r.id][0]; return `<div class="gm-goal"><b>${esc(r.name)}</b><div class="auto">1. ${esc(g[0])} — ${auto ? '달성' : '실패'} (자동)</div>${[1, 2].map(k => `<label><input type="checkbox" data-act="gm-mark" data-v="${r.id}:${k}" ${m[k] ? 'checked' : ''}><span>${k + 1}. ${esc(g[k])}</span></label>`).join('')}</div>`; }).join('')}<button class="btn sm" data-act="gm-pushgoals" style="margin-top:8px">체크한 내용 진행 화면에 반영</button></section>`;
    }
    const mgmt = `<section class="card gm-mgmt" id="mgmt"><h2>방 관리</h2>
      <button class="btn" data-act="gm-reset" ${GM.busy ? 'disabled' : ''}>${ico('prev')}<span>처음부터 다시<small>장면·증거·밀담·투표만 지워요. 입장한 사람과 배역은 그대로</small></span></button>
      <button class="btn" data-act="gm-resetall" ${GM.busy ? 'disabled' : ''}>${ico('stack')}<span>모두 초기화<small>입장한 사람과 배역까지 비워요. 방 코드는 그대로</small></span></button>
      <button class="btn danger" data-act="gm-close" ${GM.busy ? 'disabled' : ''}>${ico('key')}<span>게임 끝내기<small>방을 닫고 모든 화면을 끝 화면으로. 그다음 새 방을 만들 수 있어요</small></span></button></section>`;
    if (!next && si >= 0) h = mgmt.replace('class="card gm-mgmt"', 'class="card gm-mgmt hot"') + h;
    h += `<section class="card"><h2>장면 목록</h2><div class="gm-scenes">${S.scenes.map((s, i) => `<button class="${i === si ? 'on' : i < si ? 'past' : ''}" data-act="gm-jump" data-v="${i}"><span>${String(i + 1).padStart(2, '0')}</span><span>${esc(sceneName(s, i))}</span></button>`).join('')}</div></section>`;
    if (next || si < 0) h += mgmt;
    return h;
  }
  function gmCast(room) {
    const S = GM.scen, d = gmDraft(), pl = gmPlayers(), used = new Set(Object.values(d).filter(Boolean));
    const link = pageUrl() + '#' + GM.code, slink = pageUrl() + '?screen#' + GM.code;
    let h = `<section class="card"><h2>입장 링크</h2><div class="links"><div class="lk"><div><b>플레이어 입장 (방 코드 ${esc(GM.code)})</b><span>${esc(link)}</span></div><button class="btn sm" data-act="copy" data-v="${esc(link)}">${ico('copy')} 복사</button></div><div class="lk"><div><b>진행 화면 (노트북·TV)</b><span>${esc(slink)}</span></div><button class="btn sm" data-act="copy" data-v="${esc(slink)}">${ico('copy')} 복사</button></div></div><p style="color:var(--mute);font-size:12.5px;margin-top:8px">진행 화면에는 QR 코드도 떠요. 플레이어는 QR을 찍고 이름만 쓰면 들어와요.</p></section>`;
    h += `<section class="card"><h2>배역 (${pl.length}명 입장)</h2>`;
    if (!pl.length) h += `<p style="color:var(--mute);font-size:14px">아직 들어온 플레이어가 없어요.</p>`;
    pl.forEach(([pid, p]) => {
      const r = d[pid] || '', live = Object.entries(GM.sec.cast || {}).find(([, u]) => u === p.uid);
      h += `<div class="gm-pl"><div><b>${esc(p.name)}</b><small>${live ? `${esc(roleOf({ roles: S.roles }, live[0]).name)} 배포됨${p.opened ? ' · 책자 열람 ✓' : ''}` : '아직 역할 없음'}</small></div><select data-act="gm-assign" data-v="${pid}" aria-label="${esc(p.name)}의 역할"><option value="">역할 없음</option>${S.roles.map(x => `<option value="${x.id}" ${r === x.id ? 'selected' : ''} ${used.has(x.id) && r !== x.id ? 'disabled' : ''}>${esc(x.name)}${x.id === S.culprit ? ' (범인)' : ''}</option>`).join('')}</select><span></span></div>`;
    });
    h += `<div style="display:grid;gap:8px;margin-top:12px"><button class="btn" data-act="gm-auto">${ico('users')} 이름이 같은 사람에게 자동 배정</button><button class="btn pri big" data-act="gm-deploy" ${GM.busy ? 'disabled' : ''}>${ico('lock')} ${GM.busy ? '보내는 중…' : '역할과 비밀 책자 보내기'}</button></div><p style="color:var(--mute);font-size:12.5px;margin-top:8px">책자는 받은 사람의 기기와 심판만 열 수 있어요. 역할을 바꾸고 다시 보내도 돼요.</p></section>`;
    return h;
  }
  function gmBoard(room) {
    const wh = Object.entries(room.wh || {}).filter(([, w]) => w.st === 'on' || w.st === 'req');
    const R2 = id => roleOf(room, id).name;
    let h = `<section class="card"><h2>밀담 ${room.whOpen ? '<span class="chip on">허용 중</span>' : '<span class="chip">닫힘</span>'}</h2><div class="gm-whs">${wh.length ? wh.map(([, w]) => `<div class="wh-r"><b>${esc(R2(w.a))}</b><span class="wh-x">${w.st === 'on' ? '⟷ 밀담 중' : '→ 신청 중'}</span><b>${esc(R2(w.b))}</b><time data-since="${w.on || w.at}"></time></div>`).join('') : '<p class="wh-empty">지금 밀담 중인 사람이 없어요.</p>'}</div><p style="color:var(--mute);font-size:12.5px;margin-top:8px">밀담 내용은 당사자만 볼 수 있어요.</p></section>`;
    h += `<section class="card"><h2>증거 띄우기</h2><p style="color:var(--mute);font-size:12.5px;margin-bottom:10px">토론 중에 하나를 누르면 진행 화면 가운데 크게 떠요.</p><div class="ev-list">${(room.board || []).map(c => MM.clueThumb(c, { act: 'gm-spot', on: room.spot === c.id })).join('') || '<p class="wh-empty">아직 공개된 증거가 없어요.</p>'}</div>${room.spot ? `<button class="btn big" style="margin-top:10px" data-act="gm-spot" data-v="">띄운 증거 내리기</button>` : ''}</section>`;
    return h;
  }
  function gmAns() {
    const S = GM.scen;
    let h = `<section class="card ans"><h2>진상</h2>${md(S.gm.lead)}${S.gm.sections.map(s => `<h3>${esc(s.h)}</h3>${md(s.md)}`).join('')}</section>`;
    h += `<section class="card ans"><h2>증거 순서</h2>${[1, 2, 3].map(a => `<h3>${a}막</h3><ol>${S.clues.filter(c => c.act === a).map(c => `<li>#${String(clueN(c.id)).padStart(2, '0')} ${esc(c.title)} <span style="color:var(--mute)">· ${esc(c.from)}</span></li>`).join('')}</ol>`).join('')}</section>`;
    h += `<section class="card"><h2>비밀 책자 보기</h2>${S.roles.map(r => `<div class="bk-sec${GM.openBk === r.id ? ' open' : ''}"><button data-act="gm-bk" data-v="${r.id}">${esc(r.name)}${r.id === S.culprit ? ' (범인)' : ''}</button><div class="md">${MM.md(S.booklets[r.id].lead)}${S.booklets[r.id].sections.map(s => `<h4 style="color:var(--gold);margin:12px 0 6px">${esc(s.h)}</h4>${MM.md(s.md)}`).join('')}</div></div>`).join('')}</section>`;
    return h;
  }
  let gmRenderQueued = false, lastGm = '';
  function gmTickNow() {
    const t = GM.room && GM.room.timer;
    document.querySelectorAll('[data-tm]').forEach(el => { el.textContent = t ? fmt(tLeft(t)) : '--:--'; });
    document.querySelectorAll('time[data-since]').forEach(x => { x.textContent = fmt(now() - +x.dataset.since); });
  }
  function gmRender() {
    if (gmRenderQueued) return; gmRenderQueued = true;
    requestAnimationFrame(() => {
      gmRenderQueued = false;
      if (document.activeElement && document.activeElement.tagName === 'SELECT') { setTimeout(gmRender, 500); return; }
      if (PTR.down) { PTR.later = gmRender; return; }
      const html = gmView();
      if (html === lastGm) return;
      const ae = document.activeElement, keep = ae && ae.tagName === 'INPUT' && ae.name ? { n: ae.name, v: ae.value } : null;
      const y = window.scrollY;
      $('#app').innerHTML = html; lastGm = html; gmTickNow();
      if (keep) { const el = document.querySelector(`input[name="${keep.n}"]`); if (el) { el.value = keep.v; el.focus(); } }
      window.scrollTo(0, y);
    });
  }
  const GMH = {
    'gm-tab': v => { GM.tab = v; GM.msg = ''; gmRender(); window.scrollTo(0, 0); },
    'gm-create': () => gmCreateRoom(),
    'gm-reset': () => gmReset(false),
    'gm-resetall': () => gmReset(true),
    'gm-close': () => gmClose(),
    'gm-probe': () => gmProbeRules(),
    'gm-mgmt': () => { if (GM.tab !== 'run') { GM.tab = 'run'; GM.msg = ''; gmRender(); } setTimeout(() => { const el = $('#mgmt'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); },
    'gm-go': v => gmGo(+v),
    'gm-jump': v => { if (confirmJump(+v)) gmGo(+v); },
    'gm-t': v => { if (v === 'toggle' || v === 'reset') gmTimer(v); else gmTimer('add', +v); },
    'gm-tset': v => gmTimer('set', +v * 60000),
    'gm-wh': () => txDoc(R(GM.code), g => { g.whOpen = !g.whOpen; if (!g.whOpen) closeWhispers(g); return true; }).catch(e => { GM.msg = e.msg || errText(e); gmRender(); }),
    'gm-auto': () => { const d = gmDraft(), used = new Set(Object.values(d)); gmPlayers().forEach(([pid, p]) => { if (d[pid]) return; const r = GM.scen.roles.find(x => String(p.name || '').replace(/\s/g, '').includes(x.name) && !used.has(x.id)); if (r) { d[pid] = r.id; used.add(r.id); } }); GM.draft = d; gmRender(); },
    'gm-deploy': () => gmDeploy(),
    'gm-spot': v => txDoc(R(GM.code), g => { g.spot = v && g.spot !== v ? v : null; return true; }).catch(() => {}),
    'gm-bk': v => { GM.openBk = GM.openBk === v ? null : v; gmRender(); },
    'gm-pushgoals': () => txDoc(R(GM.code), g => { g.goals = goalsResult(g); return true; }).then(() => { GM.flash = '진행 화면에 반영했어요.'; gmRender(); setTimeout(() => { GM.flash = ''; gmRender(); }, 2500); }).catch(() => {}),
    copy: v => { try { navigator.clipboard.writeText(v).then(() => { GM.flash = '복사했어요.'; gmRender(); setTimeout(() => { GM.flash = ''; gmRender(); }, 1800); }); } catch (e) {} }
  };
  function confirmJump(i) {
    const si = GM.room.si == null ? -1 : GM.room.si;
    if (i === si) return false;
    if (Math.abs(i - si) <= 1) return true;
    return window.confirm(`'${sceneName(GM.scen.scenes[i], i)}' 장면으로 바로 갈까요?${i > si ? ' 그 사이 증거는 모두 공개돼요.' : ''}`);
  }
  async function gmBoot() {
    document.body.className = 'mode-gm';
    gmRender();
    const b = await waitBogem();
    if (!b.db) { bootErr = b.error === 'nocfg' ? '게임 서버 설정 전이에요.' : '게임 서버에 연결할 수 없어요. 새로고침해 주세요.'; return gmRender(); }
    db = b.db; fb = b.fb; uid = fb && fb.user && fb.user.uid;
    try { GM.admin = (await fb.fs.getDoc(fb.fs.doc(fb.store, 'admins/' + uid))).exists(); } catch (e) { GM.admin = false; }
    if (GM.admin) { gmProbeRules(); await gmUnlock(LS.get('mm.pass', '')); }
    gmRender();
  }
  // 서버(Firestore) 규칙이 이 게임용으로 게시됐는지 확인: 새 규칙에서만 심판이 비밀 공간을 읽을 수 있어요
  async function gmProbeRules() {
    GM.rules = 'checking'; gmRender();
    try {
      await ROLE('ZZZZZ', 'probe').get();
      await WT('ZZZZZ', 'probe').get();
      GM.rules = 'ok';
    } catch (e) {
      const m = String(e && (e.code || e.message) || '');
      GM.rules = /permission/i.test(m) ? 'old' : 'err';
    }
    gmRender();
  }
  function rulesBadge(always) {
    if (GM.rules === 'old') return `<div class="rules bad" role="alert"><b>서버 규칙이 아직 예전 버전이에요</b><span>이대로면 친구들 폰에서 비밀 책자가 안 열려요. Firebase 콘솔 → Firestore → 규칙에 새 규칙을 붙여넣고 게시해 주세요. 게시 후 1~2분 뒤 새로고침하면 다시 확인해요.</span><button class="btn sm" data-act="gm-probe">다시 확인</button></div>`;
    if (GM.rules === 'err') return `<div class="rules warn"><b>서버 규칙을 확인하지 못했어요</b><span>인터넷 연결을 확인하고 다시 눌러 주세요.</span><button class="btn sm" data-act="gm-probe">다시 확인</button></div>`;
    if (!always) return '';
    if (GM.rules === 'ok') return `<div class="rules ok"><b>✓ 서버 규칙 확인됨</b><span>책자·투표·밀담 비밀 보호가 켜져 있어요.</span></div>`;
    if (GM.rules === 'checking') return `<div class="rules"><span>서버 규칙 확인 중…</span></div>`;
    return '';
  }
  async function gmUnlock(pass) {
    if (!pass) return;
    GM.busy = true; GM.passErr = ''; gmRender();
    try { GM.scen = await unlockScenario(pass); LS.set('mm.pass', pass); }
    catch (e) { GM.passErr = e && e.message === 'fetch' ? '시나리오 파일을 불러올 수 없어요.' : '암호가 맞지 않아요.'; LS.del('mm.pass'); }
    GM.busy = false;
    if (GM.scen) { const h = hashCode(); if (/^[A-Z0-9]{5}$/.test(h)) GM.code = h; if (GM.code) gmSubscribe(); }
    gmRender();
  }

  /* =====================================================================
     진행 화면 (TV)
     ===================================================================== */
  const SC = { code: null, room: null, sec: { names: {} }, players: {}, keys: {}, started: false, overlay: null };
  function scrShell() {
    $('#app').innerHTML = `<div class="scr" id="scr"><div class="scr-bgimg"></div><canvas class="scr-snow" id="snow"></canvas><div class="grain"></div>
<header class="scr-top"><div class="logo">죽은 자는 말이 없다<small>NOCOMMENT WORLD MYSTERY</small></div><div class="acts" id="acts"></div><div class="tclock" id="tclock"></div></header>
<div class="scr-main"><div class="stage" id="stage"></div><aside class="rail" id="rail"></aside></div>
<div class="scr-board" id="board"></div>
<div class="scr-ctl"><button data-act="scr-mute" aria-label="소리 켜기·끄기" id="muteBtn">${ico(MM.Sound.muted ? 'mute' : 'sound')}</button><button data-act="scr-full" aria-label="전체 화면">${ico('full')}</button></div>
${SC.started ? '' : `<div class="starter" id="starter"><div class="starter-box"><h2>죽은 자는 말이 없다</h2><p>화면을 누르면 소리와 함께 시작해요. 이 창을 TV에 띄워 주세요.</p><button class="btn pri big" style="width:auto;padding:0 2em" data-act="scr-start">${ico('play')} 진행 화면 시작</button></div></div>`}</div>`;
    snow();
  }
  function snow() {
    const cv = $('#snow'); if (!cv) return;
    const cx = cv.getContext('2d'); let W, H, flakes = [];
    const size = () => { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; const n = Math.round(innerWidth / 9); flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.8 + .5) * devicePixelRatio, s: Math.random() * .6 + .25, d: Math.random() * Math.PI * 2, o: Math.random() * .5 + .25 })); };
    size(); addEventListener('resize', size);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t = 0;
    const loop = () => {
      if (!cv.isConnected) return;
      t += .01; cx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        if (!reduce) { f.y += f.s * devicePixelRatio; f.x += Math.sin(t + f.d) * .35 * devicePixelRatio; if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; } }
        cx.globalAlpha = f.o; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fillStyle = '#f4f1ea'; cx.fill();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  const nameOf = r => (SC.sec && SC.sec.names && SC.sec.names[r]) || '';
  // 내용이 화면보다 길면 잘리지 않게 통째로 줄여요
  function fitStage() {
    const run = () => {
      const stage = $('#stage'), st = stage && stage.querySelector('.st'); if (!st) return;
      const kids = [...st.children]; kids.forEach(k => { k.style.zoom = ''; });
      for (let i = 0; i < 3; i++) {
        const H = stage.clientHeight, h = st.scrollHeight, W = stage.clientWidth, w = st.scrollWidth;
        if (h <= H + 2 && w <= W + 2) break;
        const cur = parseFloat(kids[0].style.zoom || 1), r = Math.min(H / h, W / w);
        const z = Math.max(.5, cur * r * .985);
        kids.forEach(k => { k.style.zoom = z.toFixed(3); });
      }
    };
    requestAnimationFrame(run);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(run));
  }
  window.addEventListener('resize', () => { if (MODE === 'scr') fitStage(); });
  function scrStage() {
    const room = SC.room, el = $('#stage');
    if (room.phase === 'closed') {
      $('#scr').classList.add('full');
      el.innerHTML = `<div class="st st-closed"><div class="closed-t">CASE CLOSED</div><h1>오늘의 사건은 여기까지</h1><p>함께해 주셔서 고맙습니다.</p><p class="sm">심판이 새 방을 만들면 이 화면이 자동으로 넘어가요.</p></div>`;
      return;
    }
    const s = room.scene || { type: 'lobby' };
    const scr = $('#scr'); scr.classList.toggle('full', !!FULL[s.type] && !(s.type === 'discuss'));
    const roles = room.roles || [];
    const sp = room.spot ? (room.board || []).find(b => b.id === room.spot) : null;
    if (sp && (s.type === 'discuss' || s.type === 'clue' || s.type === 'info' || s.type === 'map' || s.type === 'intro')) {
      el.innerHTML = `<div class="st st-clue"><div class="spot-k">지금 보고 있는 증거</div>${MM.clueCard(sp)}</div>`; MM.Sound.flip(); return;
    }
    switch (s.type) {
      case 'lobby': {
        const url = pageUrl() + '#' + SC.code;
        const pl = Object.values(SC.players).filter(p => p.kind === 'player').sort((a, b) => (a.joined || 0) - (b.joined || 0));
        const cast = (SC.sec && SC.sec.cast) || {}, byUid = Object.fromEntries(Object.entries(cast).map(([r, u]) => [u, r]));
        let qr = '';
        try { if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } } catch (e) {}
        el.innerHTML = `<div class="st lobby"><div><h1>${esc(room.title || '죽은 자는 말이 없다')}</h1><div class="sub">${esc(room.sub || '')}</div><p class="tag">${esc(room.common && room.common.lead || '')}</p></div><div class="join"><span class="lbl">휴대폰으로 입장하세요</span>${qr ? `<div class="qr">${qr}</div>` : ''}<div class="code">${esc(SC.code)}</div><small>${esc(url.replace(/^https?:\/\//, ''))}</small><div class="joined">${pl.map(p => `<span class="${byUid[p.uid] ? 'as' : ''}">${esc(p.name)}${byUid[p.uid] ? ' · ' + esc(roleOf(room, byUid[p.uid]).name) : ''}</span>`).join('') || '<span>아직 아무도 없어요</span>'}</div></div></div>`;
        return;
      }
      case 'brief':
        el.innerHTML = `<div class="st st-brief"><div class="seal">密</div><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p></div>`; return;
      case 'narr': case 'truth': {
        el.innerHTML = `<div class="st st-${s.type === 'truth' ? 'truth' : 'narr'}"><div><h2>${esc(s.title)}</h2><div class="lines" id="lines"></div></div></div>`;
        typeLines($('#lines'), s.lines || [], { sound: true, speed: s.type === 'truth' ? 48 : 52, pause: 1100 });
        return;
      }
      case 'act': {
        el.innerHTML = `<div class="st st-act"><div><div class="no">${esc(s.sub || s.act + '막')}</div><h1>${esc(s.title)}</h1><div class="rule"></div><div class="lines" id="lines"></div></div></div>`;
        MM.Sound.boom();
        typeLines($('#lines'), s.lines || [], { sound: true, delay: 3000 });
        return;
      }
      case 'info':
        el.innerHTML = `<div class="st st-info"><h1>${esc(s.title)}</h1><div class="info-cols">${(s.blocks || []).map(b => `<section>${b.h ? `<h3>${esc(b.h)}</h3>` : ''}${md(b.md)}</section>`).join('')}</div></div>`; return;
      case 'map':
        {
          const bl = s.blocks || [], rows = md2rows((bl[1] || {}).md);
          el.innerHTML = `<div class="st st-map"><h1>${esc(s.title)}</h1><div class="map-g"><div>${MM.floorPlan()}${rows.length ? `<h3 class="map-h">${esc(bl[1].h)} <small>2층 원준 대기실 · 한 명당 15분</small></h3><ol class="consult">${rows.map(r => { const ro = roles.find(x => x.name === r[1]); return `<li style="--c:${esc(ro ? ro.color : '#888')}"><time>${esc(r[0])}</time><b>${esc(r[1])}</b></li>`; }).join('')}</ol>` : ''}</div><div class="sched">${bl[0] ? `<h3 class="map-h">${esc(bl[0].h)}</h3>${md(bl[0].md)}` : ''}</div></div></div>`;
        } return;
      case 'intro':
        el.innerHTML = `<div class="st st-intro"><div><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p><div class="grid7">${roles.map(r => `<div class="who">${MM.portrait(r)}<b>${esc(r.name)}</b><small>${esc(r.tag)}</small>${nameOf(r.id) && nameOf(r.id) !== r.name ? `<span class="pl">${esc(nameOf(r.id))}</span>` : ''}</div>`).join('')}</div></div></div>`; return;
      case 'clue': {
        const c = (room.board || []).find(b => b.id === s.clue);
        el.innerHTML = c ? `<div class="st st-clue${['guestbook', 'cctv', 'diary', 'chat', 'checklist'].includes(c.kind) ? ' tall' : ''}">${MM.clueCard(c)}</div>` : '';
        MM.Sound.slap(); return;
      }
      case 'discuss':
        el.innerHTML = `<div class="st st-disc"><div><div class="sub">${esc(s.sub)}</div><h1>${esc(s.title)}</h1><div class="bigtime" id="bigtime">--:--</div>${room.whOpen ? `<div class="wh-on">${ico('whisper')} 휴대폰에서 밀담을 신청할 수 있어요</div>` : ''}<p class="hint">공개된 증거는 아래에, 각자 휴대폰의 증거 탭에도 있어요.</p></div></div>`;
        MM.Sound.chime(); return;
      case 'vote':
        el.innerHTML = `<div class="st st-vote"><div><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p><div class="grid7">${roles.map(r => `<div class="who ${room.voted && room.voted[r.id] ? 'voted' : ''}">${MM.portrait(r)}<b>${esc(r.name)}</b></div>`).join('')}</div></div></div>`; return;
      case 'result': {
        const res = room.result || { votes: {}, tally: {}, top: [] };
        const rows = Object.entries(res.votes || {});
        const mx = Math.max(1, ...Object.values(res.tally || {}));
        el.innerHTML = `<div class="st st-result"><div style="width:100%;display:grid;justify-items:center"><h1>${esc(s.title)}</h1><div class="res"><div class="res-votes">${rows.map(([a, b]) => `<div class="rv">${MM.portrait(roleOf(room, a))}<b>${esc(roleOf(room, a).name)}</b><span class="arw">→</span>${MM.portrait(roleOf(room, b))}<b>${esc(roleOf(room, b).name)}</b></div>`).join('') || '<p class="wh-empty">투표가 없어요.</p>'}</div><div class="bars">${roles.map(r => `<div class="bar ${(res.top || []).includes(r.id) ? 'top' : ''}" style="--c:${r.color}"><b>${esc(r.name)}</b><span><i data-w="${((res.tally || {})[r.id] || 0) / mx * 100}"></i></span><em>${(res.tally || {})[r.id] || 0}</em></div>`).join('')}</div></div></div></div>`;
        const rvs = [...el.querySelectorAll('.rv')];
        rvs.forEach((r, i) => setTimeout(() => { r.classList.add('show'); MM.Sound.flip(); }, 600 + i * 700));
        setTimeout(() => el.querySelectorAll('.bar i').forEach(i => { i.style.width = i.dataset.w + '%'; }), 900 + rvs.length * 700);
        return;
      }
      case 'culprit': {
        const r = roleOf(room, s.role);
        el.innerHTML = `<div class="st st-culprit"><div><div class="cu-q">범인은…</div><div class="cu-card" id="cuCard">${MM.portrait(r)}<div class="cu-name">${esc(r.name)}</div><span class="cu-stamp">범인</span></div><p class="cu-line">${s.caught ? '모두의 지목이 그를 가리켰다.' : '아무도 그를 지목하지 못했다.'}</p></div></div>`;
        let k = 0; const hb = setInterval(() => { if (!$('#cuCard') || ++k > 4) return clearInterval(hb); MM.Sound.beat(); }, 900);
        setTimeout(() => { const c = $('#cuCard'); if (c) { c.classList.add('show'); MM.Sound.chord(); } }, 3900);
        return;
      }
      case 'ending': {
        const r = roleOf(room, s.role);
        el.innerHTML = `<div class="st st-ending">${MM.portrait(r)}<div><h2>엔딩</h2><h1>${esc(r.name)}</h1><div class="lines" id="lines"></div></div></div>`;
        typeLines($('#lines'), sentences(s.text), { speed: 40, pause: 700 });
        return;
      }
      case 'epilogue':
        el.innerHTML = `<div class="st st-narr"><div><h2>${esc(s.title)}</h2><div class="lines" id="lines"></div></div></div>`;
        typeLines($('#lines'), sentences(s.text), { sound: true, speed: 46, pause: 1100 }); return;
      case 'goals': {
        const g = room.goals || {};
        el.innerHTML = `<div class="st st-goals"><div style="width:100%"><h1>${esc(s.title)}</h1><div class="goals7">${roles.map((r, i) => { const res = g[r.id] || [], tx = (s.texts || {})[r.id] || []; return `<div class="gl" style="animation-delay:${i * .12}s">${MM.portrait(r)}<b>${esc(r.name)}</b><span class="sc">${res.filter(Boolean).length} / ${tx.length}</span><ul>${tx.map((t, k) => `<li class="${res[k] ? 'y' : ''}">${ico(res[k] ? 'check' : 'x')}<span>${esc(t)}</span></li>`).join('')}</ul></div>`; }).join('')}</div></div></div>`;
        return;
      }
      case 'credits':
        el.innerHTML = `<div class="st credits"><div><h1>${esc(room.title)}</h1><div class="sub">끝 · 노코멘트 보겜 월드</div><div class="cr-list">${roles.map(r => `<span><b>${esc(r.name)}</b>${esc(nameOf(r.id) || '')}</span>`).join('')}<span><b>원준</b>심판</span></div></div></div>`;
        MM.Sound.end(); return;
      default: el.innerHTML = '';
    }
  }
  function scrRail() {
    const room = SC.room, roles = room.roles || [], wh = Object.values(room.wh || {}).filter(w => w.st === 'on');
    const busy = new Set(wh.flatMap(w => [w.a, w.b]));
    $('#rail').innerHTML = `<section><h4>등장인물</h4><div class="cast">${roles.map(r => `<div class="cast-i ${busy.has(r.id) ? 'wh' : ''}">${MM.portrait(r)}<b>${esc(r.name)}</b></div>`).join('')}</div></section>
<section class="whs"><h4>밀담 현황</h4>${!room.whOpen && !wh.length ? `<div class="wh-closed">${ico('lock')} 지금은 밀담 시간이 아니에요</div>` : wh.length ? wh.map(w => `<div class="wh-r"><b>${esc(roleOf(room, w.a).name)}</b><span class="wh-x">⟷</span><b>${esc(roleOf(room, w.b).name)}</b><time data-since="${w.on || w.at}">${fmt(now() - (w.on || w.at))}</time></div>`).join('') : '<div class="wh-empty">밀담 중인 사람이 없어요</div>'}</section>`;
  }
  function scrBoard() {
    const b = SC.room.board || [], el = $('#board'), prev = SC.boardN == null ? b.length : SC.boardN;
    el.innerHTML = b.length ? `<span class="bd-n">증거 ${b.length}</span>` + b.slice(-8).map((c, i, arr) => MM.clueThumb(c).replace('class="thumb', `class="thumb${b.length > prev && i >= arr.length - (b.length - prev) ? ' new' : ''}`)).join('') : '<span class="bd-empty">공개된 증거가 여기에 쌓여요</span>';
    SC.boardN = b.length;
  }
  function scrTop() {
    const s = SC.room.scene || {}, a = s.act || 0, gone = (SC.room.si || 0) >= 0 && ['vote', 'result', 'culprit', 'truth', 'ending', 'epilogue', 'goals', 'credits'].includes(s.type);
    $('#acts').innerHTML = [1, 2, 3].map(n => `<span class="${a === n ? 'on' : (a > n || gone) ? 'done' : ''}">${n}막</span>`).join('');
  }
  function scrUpdate() {
    if (!SC.room || !$('#stage')) return;
    const room = SC.room, s = room.scene || {};
    const kStage = JSON.stringify([room.phase === 'closed', room.ep || 0, s.i, s.type, room.spot, s.type === 'vote' ? room.voted : 0, s.type === 'lobby' ? [SC.players, SC.sec] : 0, s.type === 'goals' ? room.goals : 0, s.type === 'discuss' ? room.whOpen : 0, s.type === 'result' ? room.result : 0, s.type === 'intro' ? SC.sec.names : 0]);
    if (SC.keys.stage !== kStage) { SC.keys.stage = kStage; scrStage(); fitStage(); }
    const kRail = JSON.stringify([room.wh, room.whOpen, room.roles && room.roles.length]);
    if (SC.keys.rail !== kRail) { SC.keys.rail = kRail; scrRail(); }
    const kBoard = (room.board || []).map(b => b.id).join(',');
    if (SC.keys.board !== kBoard) { SC.keys.board = kBoard; scrBoard(); }
    const kTop = JSON.stringify([s.act, s.type, room.si]);
    if (SC.keys.top !== kTop) { SC.keys.top = kTop; scrTop(); }
    scrTick();
  }
  let lastTick = -1;
  function scrTick() {
    if (!SC.room) return;
    const t = SC.room.timer, l = tLeft(t), el = $('#tclock'), big = $('#bigtime');
    const txt = t ? fmt(l) : '';
    if (el) { el.textContent = txt; el.className = 'tclock' + (t && l <= 60000 ? ' low' : '') + (t && !t.run ? ' paused' : ''); }
    if (big) { big.textContent = t ? fmt(l) : '--:--'; big.className = 'bigtime' + (t && l <= 60000 ? ' low' : ''); }
    if (t && t.run && l > 0 && l <= 10000) { const sec = Math.ceil(l / 1000); if (sec !== lastTick) { lastTick = sec; MM.Sound.tick(); } }
    document.querySelectorAll('time[data-since]').forEach(x => { x.textContent = fmt(now() - +x.dataset.since); });
  }
  const SCH = {
    'scr-start': () => { SC.started = true; MM.Sound.init(); const st = $('#starter'); if (st) st.remove(); try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} SC.keys.stage = null; scrUpdate(); },
    'scr-mute': () => { MM.Sound.init(); MM.Sound.toggle(); const b = $('#muteBtn'); if (b) b.innerHTML = ico(MM.Sound.muted ? 'mute' : 'sound'); },
    'scr-full': () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) {} },
    clue: v => { const c = (SC.room.board || []).find(b => b.id === v); if (!c) return; const o = document.createElement('div'); o.className = 'starter'; o.dataset.act = 'scr-close'; o.innerHTML = `<div style="width:min(46em,90vw);font-size:clamp(13px,1.05vw,26px)">${MM.clueCard(c)}</div>`; $('#scr').appendChild(o); },
    'scr-close': (v, el) => el.remove()
  };
  function scrSubscribe() {
    (SC.unsub || []).forEach(u => { try { u(); } catch (e) {} });
    SC.room = null; SC.sec = { names: {} }; SC.players = {}; SC.keys = {};
    const c = SC.code;
    SC.unsub = [
      R(c).onSnapshot(s => {
        if (!s.exists) { $('#stage').innerHTML = `<div class="st st-big"><h1>방을 찾을 수 없어요</h1><p>방 코드 ${esc(c)}를 확인해 주세요.</p></div>`; return; }
        const d = s.data();
        // 심판이 게임을 끝내고 새 방을 만들면 자동으로 따라가요
        if (d.phase === 'closed' && /^[A-Z0-9]{5}$/.test(d.next || '') && d.next !== c) { SC.code = d.next; LS.set('mm.scrcode', SC.code); history.replaceState(null, '', '?screen#' + SC.code); return scrSubscribe(); }
        SC.room = d; scrUpdate();
      }, e => { $('#stage').innerHTML = `<div class="st st-big"><h1>연결 오류</h1><p>${esc(errText(e))}</p></div>`; }),
      SEC(c).onSnapshot(s => { SC.sec = s.exists ? s.data() : { names: {} }; SC.sec.names = SC.sec.names || {}; scrUpdate(); }, () => {}),
      PC(c).onSnapshot(q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); SC.players = o; scrUpdate(); }, () => {})
    ];
  }
  async function scrBoot() {
    document.body.className = 'mode-scr';
    SC.code = hashCode() || LS.get('mm.scrcode', '');
    if (!/^[A-Z0-9]{5}$/.test(SC.code)) {
      document.body.className = 'mode-home';
      $('#app').innerHTML = `<div class="home"><a class="back" href="./">← 죽은 자는 말이 없다</a><div class="home-hero"><h1>진행 화면</h1><div class="sub">노트북 · TV용</div><p>심판 조종 화면에 나온 방 코드를 넣어 주세요.</p></div><form class="card" data-form="scr" style="display:grid;gap:8px"><input name="code" maxlength="5" placeholder="방 코드 5자리" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em" aria-label="방 코드"><button class="btn pri big">진행 화면 열기</button></form></div>`;
      return;
    }
    LS.set('mm.scrcode', SC.code);
    scrShell();
    const b = await waitBogem();
    if (!b.db) { $('#stage').innerHTML = `<div class="st st-big"><h1>연결할 수 없어요</h1><p>새로고침해 주세요.</p></div>`; return; }
    db = b.db; fb = b.fb;
    scrSubscribe();
    setInterval(scrTick, 250);
  }

  /* =====================================================================
     플레이어 화면
     ===================================================================== */
  const PL = { code: LS.get('mm.code', null), room: null, sec: null, role: null, book: null, bookErr: false, tab: 'book', open: new Set(['원준과 나', '나의 목표']), msg: '', busy: false, seen: 0, viewer: null, threads: {}, chat: null, myVote: null, pick: null, modal: null, unread: {}, toastT: null, subs: {}, joined: null };
  const epKey = () => PL.code + (PL.room && PL.room.ep ? '.' + PL.room.ep : '');
  const opened = () => LS.get('mm.opened.' + epKey(), false);
  function plMyRole() { const c = PL.sec && PL.sec.cast || {}; return Object.keys(c).find(r => c[r] === uid) || null; }
  function plSubscribe() {
    Object.values(PL.subs).forEach(u => { try { u(); } catch (e) {} }); PL.subs = {};
    const c = PL.code;
    PL.seen = LS.get('mm.seen.' + c, 0);
    PL.subs.room = R(c).onSnapshot(s => { if (!s.exists && !(s.metadata && s.metadata.fromCache)) { PL.room = false; plRender(); return; } const prev = PL.room; PL.room = s.data(); plOnRoom(prev); }, e => { PL.msg = errText(e); plRender(); });
    PL.subs.sec = SEC(c).onSnapshot(s => { PL.sec = s.exists ? s.data() : { cast: {} }; const r = plMyRole(); if (r !== PL.role) { PL.role = r; plRoleSub(); } plRender(); }, () => {});
    PL.subs.me = P(c, me.id).onSnapshot(s => { if (PL.joined === true && !s.exists) PL.msg = '심판이 입장 목록을 비웠어요. 이름을 확인하고 다시 입장해 주세요.'; PL.joined = s.exists; plRender(); }, () => {});
  }
  function plRoleSub() {
    ['book', 'vote'].forEach(k => { if (PL.subs[k]) { try { PL.subs[k](); } catch (e) {} delete PL.subs[k]; } });
    PL.book = null; PL.bookErr = false; PL.myVote = null;
    if (!PL.role) return;
    PL.subs.book = ROLE(PL.code, PL.role).onSnapshot(s => { PL.book = s.exists ? s.data() : null; plRender(); }, () => { PL.bookErr = true; plRender(); });
    PL.subs.vote = VOTE(PL.code, PL.role).onSnapshot(s => { PL.myVote = s.exists ? s.data().to : null; plRender(); }, () => {});
  }
  function plOnRoom(prev) {
    const room = PL.room;
    if (room.phase === 'closed') { LS.del('mm.code'); PL.chat = null; PL.viewer = null; PL.modal = null; return plRender(); }
    // 심판이 처음부터 다시 시작
    if (prev && (prev.ep || 0) !== (room.ep || 0)) {
      Object.keys(PL.subs).filter(k => k.startsWith('t_')).forEach(k => { try { PL.subs[k](); } catch (e) {} delete PL.subs[k]; });
      PL.threads = {}; PL.unread = {}; PL.chat = null; PL.viewer = null; PL.modal = null; PL.pick = null; PL.tab = 'book';
      PL.seen = 0; LS.set('mm.seen.' + PL.code, 0);
      plToast('처음부터 다시', '심판이 게임을 처음으로 되돌렸어요'); vibrate(80);
      prev = null;
    }
    // 새 증거
    const n = (room.board || []).length, pn = prev ? (prev.board || []).length : n;
    if (prev && n > pn) { const c = room.board[n - 1]; plToast(`새 증거 #${String(c.n).padStart(2, '0')}`, c.title); vibrate(60); }
    // 밀담 스레드 구독
    const mine = Object.entries(room.wh || {}).filter(([, w]) => PL.role && (w.a === PL.role || w.b === PL.role) && w.st !== 'no');
    mine.forEach(([tid, w]) => {
      if (!PL.subs['t_' + tid]) PL.subs['t_' + tid] = WT(PL.code, tid).onSnapshot(s => {
        const d = s.exists ? s.data() : null, old = PL.threads[tid];
        PL.threads[tid] = d;
        if (d && old && (d.msgs || []).length > (old.msgs || []).length) { const last = d.msgs[d.msgs.length - 1]; if (last.r !== PL.role && PL.chat !== tid) { PL.unread[tid] = (PL.unread[tid] || 0) + 1; vibrate(40); } }
        plRender();
      }, () => {});
      const pw = prev && prev.wh && prev.wh[tid];
      if (w.st === 'req' && w.b === PL.role && (!pw || pw.st !== 'req')) { PL.modal = { k: 'incoming', tid }; vibrate([80, 60, 80]); }
      if (w.st === 'on' && (!pw || pw.st !== 'on')) { PL.chat = tid; PL.modal = null; PL.unread[tid] = 0; vibrate(60); }
      if (w.st === 'no' && pw && pw.st === 'req' && w.a === PL.role) plToast('밀담 거절', roleOf(room, w.b).name + '이(가) 지금은 어렵대요');
    });
    if (PL.modal && PL.modal.k === 'incoming') { const w = (room.wh || {})[PL.modal.tid]; if (!w || w.st !== 'req') PL.modal = null; }
    if (PL.chat) { const w = (room.wh || {})[PL.chat]; if (w && w.st === 'end' && prev && prev.wh && prev.wh[PL.chat] && prev.wh[PL.chat].st === 'on') { PL.chat = null; plToast('밀담이 끝났어요', '대화 기록은 밀담 탭에 남아 있어요'); } }
    if (room.voteOpen && prev && !prev.voteOpen) { PL.tab = 'vote'; PL.chat = null; PL.viewer = null; PL.modal = null; vibrate(100); }
    plRender();
  }
  function plToast(t, s) {
    clearTimeout(PL.toastT);
    let el = $('#toast'); if (el) el.remove();
    el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `${ico('search')}<div><b>${esc(t)}</b><br><span>${esc(s)}</span></div>`;
    document.body.appendChild(el);
    PL.toastT = setTimeout(() => el.remove(), 3500);
  }
  async function plJoin(code, name) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); name = String(name || '').trim().slice(0, 12);
    if (code.length !== 5) { PL.msg = '방 코드 5자리를 넣어 주세요.'; return plRender(); }
    if (!name) { PL.msg = '이름을 넣어 주세요.'; return plRender(); }
    PL.busy = true; PL.msg = ''; plRender();
    if (!db) { await readyP; if (!db) { PL.busy = false; PL.msg = '서버에 연결할 수 없어요. 새로고침해 주세요.'; return plRender(); } }
    try {
      const s = await R(code).get();
      if (!s.exists) { PL.busy = false; PL.msg = '그 코드의 방이 없어요.'; return plRender(); }
      const ref = P(code, me.id), cur = await ref.get();
      const data = { name, joined: cur.exists && cur.data().joined || now(), uid, kind: 'player', opened: cur.exists && cur.data().opened || false };
      await ref.set(data);
      me.name = name; LS.set('mm.name', name); PL.code = code; LS.set('mm.code', code);
      history.replaceState(null, '', location.pathname + '#' + code);
      PL.busy = false; plSubscribe();
    } catch (e) { PL.busy = false; PL.msg = errText(e); plRender(); }
  }
  function plLeave() { Object.values(PL.subs).forEach(u => { try { u(); } catch (e) {} }); PL.subs = {}; PL.code = null; LS.del('mm.code'); PL.room = null; PL.sec = null; PL.role = null; PL.book = null; PL.joined = null; PL.threads = {}; PL.unread = {}; PL.chat = PL.viewer = PL.modal = PL.pick = null; PL.myVote = null; PL.tab = 'book'; history.replaceState(null, '', location.pathname); plRender(); }
  // 밀담
  const whOf = room => Object.entries(room.wh || {});
  const busyOf = (room, r) => whOf(room).find(([, w]) => w.st === 'on' && (w.a === r || w.b === r));
  const pendingOut = room => whOf(room).find(([, w]) => w.st === 'req' && w.a === PL.role);
  async function plRequest(target) {
    const room = PL.room, cast = PL.sec.cast || {};
    if (!room.whOpen) return plToast('밀담 시간이 아니에요', '심판이 열어 주면 신청할 수 있어요');
    if (!cast[target]) return plToast('아직 역할이 없는 사람이에요', '');
    const tid = PL.role + '-' + target + '-' + rid(4).toLowerCase();
    try {
      await WT(PL.code, tid).set({ m: [uid, cast[target]], r: [PL.role, target], msgs: [], at: now() });
      await txDoc(R(PL.code), g => {
        if (!g.whOpen) return '밀담 시간이 끝났어요';
        const ws = Object.values(g.wh || {});
        if (ws.some(w => w.st === 'on' && (w.a === PL.role || w.b === PL.role))) return '이미 밀담 중이에요';
        if (ws.some(w => w.st === 'on' && (w.a === target || w.b === target))) return '상대가 다른 사람과 밀담 중이에요';
        Object.values(g.wh || {}).forEach(w => { if (w.st === 'req' && w.a === PL.role) w.st = 'no'; });
        g.wh = g.wh || {}; g.wh[tid] = { a: PL.role, b: target, st: 'req', at: now() };
        return true;
      });
      PL.modal = null; plRender();
    } catch (e) { PL.modal = null; plToast('밀담을 신청하지 못했어요', e.msg || errText(e)); plRender(); }
  }
  function plRespond(tid, yes) {
    return txDoc(R(PL.code), g => {
      const w = (g.wh || {})[tid]; if (!w || w.st !== 'req') return '이미 끝난 신청이에요';
      if (yes) {
        if (!g.whOpen) return '밀담 시간이 끝났어요';
        if (Object.values(g.wh).some(x => x !== w && x.st === 'on' && [x.a, x.b].some(r => r === w.a || r === w.b))) return '둘 중 한 명이 이미 다른 밀담 중이에요';
        w.st = 'on'; w.on = now();
        Object.values(g.wh).forEach(x => { if (x !== w && x.st === 'req' && (x.b === PL.role || x.a === PL.role)) x.st = 'no'; });
      } else w.st = 'no';
      return true;
    }).then(() => { PL.modal = null; plRender(); }).catch(e => { PL.modal = null; plToast('처리하지 못했어요', e.msg || errText(e)); plRender(); });
  }
  function plEnd(tid) { return txDoc(R(PL.code), g => { const w = (g.wh || {})[tid]; if (!w) return true; if (w.st === 'on') { w.st = 'end'; w.end = now(); } else if (w.st === 'req') w.st = 'no'; return true; }).catch(() => {}); }
  async function plSend(text) {
    text = String(text || '').trim().slice(0, 500); if (!text || !PL.chat) return;
    const tid = PL.chat, w = (PL.room.wh || {})[tid];
    if (!w || w.st !== 'on') return plToast('밀담이 끝났어요', '');
    try { await txDoc(WT(PL.code, tid), d => { d.msgs = (d.msgs || []).concat({ r: PL.role, t: text, at: now() }).slice(-300); return true; }); }
    catch (e) { plToast('보내지 못했어요', e.msg || errText(e)); }
  }
  async function plVote(target) {
    try {
      await VOTE(PL.code, PL.role).set({ to: target, at: now() });
      await txDoc(R(PL.code), g => { if (!g.voteOpen) return '투표가 마감됐어요'; g.voted = g.voted || {}; g.voted[PL.role] = true; return true; });
      PL.pick = null; vibrate(80); plRender();
    } catch (e) { plToast('투표하지 못했어요', e.msg || errText(e)); }
  }
  // 화면
  function plHome() {
    const h = hashCode();
    return `<div class="home"><a class="back" href="../">← 보겜 월드</a><div class="home-hero"><h1>죽은 자는 말이 없다</h1><div class="sub">머더 미스터리 · 7인</div><p>눈 내리는 12월의 밤, 런칭 파티의 주인공이 2층에서 숨진 채 발견됐다. 그 자리에 있던 일곱 명, 각자 숨기고 싶은 비밀이 하나씩 있다.</p></div>
<form class="card" data-form="join" style="display:grid;gap:10px"><h2 style="margin:0">플레이어로 입장</h2><label class="lbl" for="jc">방 코드</label><input id="jc" name="code" maxlength="5" value="${esc(h || PL.code || '')}" placeholder="진행 화면에 나온 5자리" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em"><label class="lbl" for="jn">이름</label><input id="jn" name="name" maxlength="12" value="${esc(me.name)}" placeholder="내 이름" autocomplete="off"><button class="btn pri big" ${PL.busy ? 'disabled' : ''}>${PL.busy ? '들어가는 중…' : '입장하기'}</button>${PL.msg ? `<p class="msg" role="alert">${esc(PL.msg)}</p>` : ''}</form>
<div class="home-b"><a class="btn" href="?gm">${ico('key')}<span>심판으로 진행하기<small>보겜 월드 주인 전용 · 조종 화면</small></span></a><a class="btn" href="?screen">${ico('tv')}<span>진행 화면 열기<small>노트북을 TV에 연결해서 띄우는 화면</small></span></a></div></div>`;
  }
  function plHeader() {
    const room = PL.room, s = room.scene || {}, t = room.timer;
    return `<header class="ph-hd"><div><div class="t">죽은 자는 말이 없다</div><div class="s">${esc(sceneLabel(s))}${PL.role ? ' · ' + esc(roleOf(room, PL.role).name) : ''}</div></div><span class="tm" data-tm ${t ? '' : 'hidden'}></span></header>`;
  }
  function plWatch() {
    const s = PL.room.scene || {};
    if (s.type === 'brief') return `<div class="watch">${ico('book')}<div><b>책자를 읽는 시간이에요</b><span>남에게 화면을 보여주지 마세요</span></div></div>`;
    if (LOOK[s.type]) return `<div class="watch">${ico('tv')}<div><b>화면을 봐 주세요</b><span>${esc(sceneLabel(s))}</span></div></div>`;
    return '';
  }
  function plBook() {
    const room = PL.room;
    if (!PL.role) return `<div class="wait"><div class="spin"></div><h2>${esc(me.name)} 님, 입장 완료</h2><p>심판이 역할을 정하는 중이에요.<br>역할을 받으면 봉인된 책자가 이 화면에 도착해요.</p></div>`;
    if (PL.bookErr) return `<div class="card"><h2>책자를 열 수 없어요</h2><p class="msg">서버가 책자 읽기를 막고 있어요. 심판에게 Firebase 규칙을 새로 게시했는지 물어봐 주세요.</p></div>`;
    if (!PL.book) return `<div class="wait"><div class="spin"></div><p>책자를 받는 중…</p></div>`;
    const b = PL.book, r = roleOf(room, PL.role);
    if (!opened()) return `<div class="env" id="env"><div class="env-box"><button class="wax" style="--c:${esc(r.color)}" data-act="pl-open" aria-label="봉인 뜯기">密</button></div><h2>${esc(r.name)}에게 온 봉인 책자</h2><p>봉인을 누르면 열려요. 다른 사람에게 보여주지 마세요.</p></div>`;
    const cul = !!b.culprit;
    const hot = h => /숨기|흔적|버티는/.test(h);
    return `<div class="bk-cover ${cul ? 'culprit' : ''}">${MM.portrait(r)}<div><span class="k">${cul ? 'TOP SECRET · 범인' : 'CONFIDENTIAL'}</span><h1>${esc(b.name)}</h1><div class="tg">${esc(b.tag)}</div>${cul ? '<span class="cul-stamp">당신이 범인입니다</span>' : ''}</div></div>
<div class="bk-lead" style="--c:${esc(r.color)}">${esc(b.lead)}</div>
${(b.sections || []).map(s => `<div class="bk-sec ${PL.open.has(s.h) ? 'open' : ''} ${s.h.startsWith('나의 목표') ? 'goal' : ''} ${hot(s.h) ? 'hot' : ''}"><button data-act="pl-sec" data-v="${esc(s.h)}" aria-expanded="${PL.open.has(s.h)}">${esc(s.h)}</button>${md(s.md)}</div>`).join('')}`;
  }
  function plCase() {
    const room = PL.room, c = room.common || { sections: [] };
    const skip = { '오프닝': 1 };
    return `<div class="card"><h2>사건 개요</h2><div class="md" style="font:400 15.5px/1.75 var(--batang)">${MM.md(c.lead)}</div></div>
<div class="card"><h2>현장 도면</h2>${MM.floorPlan()}</div>
<div class="card"><h2>등장인물</h2><div style="display:grid;gap:10px">${(room.roles || []).map(r => `<div style="display:grid;grid-template-columns:54px 1fr;gap:12px;align-items:center">${MM.portrait(r)}<div><b style="font:900 17px var(--serif)">${esc(r.name)}</b><div style="font-size:13px;color:var(--mute)">${esc(r.tag)}</div></div></div>`).join('')}</div></div>
${c.sections.filter(s => !skip[s.h] && s.h !== '등장인물').map(s => `<div class="bk-sec ${PL.open.has('c:' + s.h) ? 'open' : ''}"><button data-act="pl-sec" data-v="c:${esc(s.h)}">${esc(s.h)}</button>${md(s.md)}</div>`).join('')}`;
  }
  function plEvidence() {
    const b = (PL.room.board || []).slice().reverse();
    if (!b.length) return `<div class="wait">${ico('search')}<h2>아직 공개된 증거가 없어요</h2><p>심판이 증거를 공개하면 여기에 쌓여요.</p></div>`;
    return `<p class="lbl" style="margin-bottom:8px">공개된 증거 ${b.length}개 · 누르면 크게 보여요</p><div class="ev-list">${b.map(c => MM.clueThumb(c, { act: 'pl-ev' })).join('')}</div>`;
  }
  function plWhisper() {
    const room = PL.room;
    if (!PL.role) return `<div class="wait">${ico('whisper')}<h2>역할을 받은 뒤에 밀담할 수 있어요</h2></div>`;
    const cast = PL.sec.cast || {}, my = busyOf(room, PL.role), out = pendingOut(room);
    let h = '';
    if (my) { const [tid, w] = my, o = w.a === PL.role ? w.b : w.a; h += `<button class="watch" style="width:100%;text-align:left" data-act="pl-chat" data-v="${tid}">${ico('whisper')}<div><b>${esc(roleOf(room, o).name)}와(과) 밀담 중</b><span>눌러서 대화 열기${PL.unread[tid] ? ` · 새 메시지 ${PL.unread[tid]}` : ''}</span></div></button>`; }
    else if (out) { const [tid, w] = out; h += `<div class="watch">${ico('clock')}<div><b>${esc(roleOf(room, w.b).name)}의 응답을 기다리는 중</b><span>상대가 수락하면 대화가 열려요</span></div><button class="btn sm" style="margin-left:auto" data-act="pl-cancel" data-v="${tid}">취소</button></div>`; }
    h += `<p class="lbl" style="margin:4px 0 10px">${room.whOpen ? '지금 밀담할 수 있어요. 상대를 누르면 신청해요.' : '지금은 밀담 시간이 아니에요. 토론 시간에 열려요.'}</p><div class="wh-list">`;
    (room.roles || []).filter(r => r.id !== PL.role).forEach(r => {
      const b = busyOf(room, r.id), has = !!cast[r.id];
      const st = !has ? '아직 입장 전' : b ? `${roleOf(room, b[1].a === r.id ? b[1].b : b[1].a).name}와(과) 밀담 중` : '밀담 가능';
      h += `<button class="wh-p" data-act="pl-ask" data-v="${r.id}" ${!room.whOpen || my || out || b || !has ? 'disabled' : ''}>${MM.portrait(r)}<div><b>${esc(r.name)}</b><small>${esc(st)}</small></div>${ico('whisper')}</button>`;
    });
    h += `</div>`;
    const past = whOf(room).filter(([tid, w]) => w.st === 'end' && (w.a === PL.role || w.b === PL.role)).sort((a, b) => (b[1].end || 0) - (a[1].end || 0));
    if (past.length) h += `<p class="lbl" style="margin:18px 0 8px">지난 밀담</p><div class="wh-list">${past.map(([tid, w]) => { const o = w.a === PL.role ? w.b : w.a; return `<button class="wh-p" data-act="pl-chat" data-v="${tid}">${MM.portrait(roleOf(room, o))}<div><b>${esc(roleOf(room, o).name)}</b><small>${((PL.threads[tid] || {}).msgs || []).length}개 메시지 · 끝남</small></div>${ico('book')}</button>`; }).join('')}</div>`;
    return h;
  }
  function plVoteView() {
    const room = PL.room;
    if (!PL.role) return '';
    if (!room.voteOpen) return `<div class="wait">${ico('vote')}<h2>${room.result ? '투표가 마감됐어요' : '투표는 마지막에 열려요'}</h2><p>${PL.myVote ? `내 지목: ${esc(roleOf(room, PL.myVote).name)}` : ''}</p></div>`;
    const pick = PL.pick || PL.myVote;
    return `<div class="card"><h2>범인을 지목하세요</h2><p style="color:var(--mute);font-size:14px;margin-bottom:12px">마감 전까지는 바꿀 수 있어요. 누가 누구를 찍었는지는 결과 화면에서 공개돼요.</p><div class="vote-g">${(room.roles || []).map(r => `<button class="vote-c ${pick === r.id ? 'sel' : ''}" data-act="pl-pick" data-v="${r.id}" ${r.id === PL.role ? 'disabled' : ''} aria-pressed="${pick === r.id}">${MM.portrait(r)}<b>${esc(r.name)}</b></button>`).join('')}</div>
<button class="btn red big" style="margin-top:14px" data-act="pl-vote" ${PL.pick && PL.pick !== PL.myVote ? '' : 'disabled'}>${PL.pick ? esc(roleOf(room, PL.pick).name) + '을(를) 범인으로 지목' : '한 명을 고르세요'}</button>${PL.myVote ? `<p style="color:var(--ok);font-size:14px;margin-top:10px;text-align:center">${ico('check')} ${esc(roleOf(room, PL.myVote).name)}에게 투표했어요</p>` : ''}</div>`;
  }
  function plTabs() {
    const room = PL.room, newEv = Math.max(0, (room.board || []).length - PL.seen), unread = Object.values(PL.unread).reduce((a, b) => a + b, 0);
    const inc = PL.role && whOf(room).some(([, w]) => w.st === 'req' && w.b === PL.role);
    const tabs = [['book', '책자', 'book'], ['case', '사건', 'folder'], ['ev', '증거', 'search', newEv], ['wh', '밀담', 'whisper', unread + (inc ? 1 : 0)]];
    if (room.voteOpen || room.result) tabs.push(['vote', '투표', 'vote', room.voteOpen && !PL.myVote ? 1 : 0]);
    return `<nav class="ph-tabs" style="--n:${tabs.length}" aria-label="메뉴">${tabs.map(([k, l, i, n]) => `<button class="${PL.tab === k ? 'on' : ''}" data-act="pl-tab" data-v="${k}" aria-current="${PL.tab === k}">${ico(i)}<span>${l}</span>${n ? `<span class="dot">${n}</span>` : ''}</button>`).join('')}</nav>`;
  }
  function plChat() {
    const room = PL.room, tid = PL.chat, w = (room.wh || {})[tid]; if (!w) return '';
    const o = w.a === PL.role ? w.b : w.a, r = roleOf(room, o), live = w.st === 'on';
    return `<div class="chat" role="dialog" aria-label="${esc(r.name)}와 밀담"><div class="chat-hd"><button class="btn sm ghost" data-act="pl-chatclose" aria-label="닫기">${ico('prev')}</button>${MM.portrait(r)}<div><b>${esc(r.name)}</b><small>${live ? '밀담 중 · 둘만 볼 수 있어요' : '끝난 밀담'}</small></div>${live ? `<button class="btn sm" data-act="pl-end" data-v="${tid}">끝내기</button>` : ''}</div>
<div class="chat-bd" id="chatbd"><div class="sys">${live ? '속삭이듯 짧게. 이 대화는 두 사람만 볼 수 있어요.' : '이 밀담은 끝났어요.'}</div><div id="chatmsgs" style="display:flex;flex-direction:column;gap:8px"></div></div>
${live ? `<form class="chat-ft" data-form="chat"><textarea name="t" rows="1" maxlength="500" placeholder="메시지" aria-label="메시지"></textarea><button class="btn pri">보내기</button></form>` : ''}</div>`;
  }
  function plChatScroll() { const b = $('#chatbd'); if (b) b.scrollTop = b.scrollHeight; }
  function plModal() {
    const room = PL.room, m = PL.modal; if (!m) return '';
    if (m.k === 'ask') { const r = roleOf(room, m.v); return `<div class="modal"><div class="modal-box">${MM.portrait(r)}<h2>${esc(r.name)}에게 밀담 신청</h2><p>상대가 수락하면 둘만의 대화가 열려요. 누가 누구와 밀담하는지는 진행 화면에 보여요.</p><div class="row"><button class="btn" data-act="pl-modalx">취소</button><button class="btn pri" data-act="pl-askgo" data-v="${m.v}">신청하기</button></div></div></div>`; }
    if (m.k === 'incoming') { const w = (room.wh || {})[m.tid]; if (!w) return ''; const r = roleOf(room, w.a); return `<div class="modal"><div class="modal-box">${MM.portrait(r)}<h2>${esc(r.name)}이(가) 밀담을 신청했어요</h2><p>수락하면 바로 둘만의 대화가 열려요.</p><div class="row"><button class="btn" data-act="pl-reply" data-v="no:${m.tid}">거절</button><button class="btn pri" data-act="pl-reply" data-v="yes:${m.tid}">수락</button></div></div></div>`; }
    return '';
  }
  function plViewer() {
    const b = PL.room.board || [], i = PL.viewer; if (i == null || !b[i]) return '';
    return `<div class="ev-viewer" role="dialog" aria-label="증거 보기"><div class="vh"><button class="btn sm ghost" data-act="pl-vclose">${ico('x')} 닫기</button><span class="lbl" style="margin-left:auto">${i + 1} / ${b.length}</span></div><div class="vb">${MM.clueCard(b[i])}</div><div class="vf"><button class="btn" data-act="pl-vgo" data-v="${i - 1}" ${i <= 0 ? 'disabled' : ''}>${ico('prev')} 이전</button><button class="btn" data-act="pl-vgo" data-v="${i + 1}" ${i >= b.length - 1 ? 'disabled' : ''}>다음 ${ico('next')}</button></div></div>`;
  }
  let plQ = false, lastMain = '', lastChat = '', lastChatMsgs = '', lastModal = '', lastViewer = '';
  function plRender() {
    if (plQ) return; plQ = true;
    requestAnimationFrame(() => { plQ = false; plDraw(); });
  }
  function layer(id) { let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); } return el; }
  function plDraw() {
    const app = $('#app');
    if (MODE !== 'ph') return;
    if (PTR.down) { PTR.later = plRender; return; }
    if (PL.room === false) { PL.msg = '그 방은 더 이상 없어요.'; PL.room = null; PL.code = null; LS.del('mm.code'); Object.values(PL.subs).forEach(u => { try { u(); } catch (e) {} }); PL.subs = {}; }
    if (!PL.code || PL.joined === false) {
      document.body.className = 'mode-home';
      ['chatL', 'modalL', 'viewL'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; }); lastMain = lastChat = lastModal = lastViewer = '';
      const ae = document.activeElement, keep = ae && ae.tagName === 'INPUT' ? ae.id : null;
      const vals = [...document.querySelectorAll('.home input')].map(x => [x.id, x.value]);
      app.innerHTML = plHome();
      vals.forEach(([id, v]) => { const el = document.getElementById(id); if (el && v) el.value = v; });
      if (keep) { const el = document.getElementById(keep); if (el) el.focus(); }
      return;
    }
    document.body.className = 'mode-ph';
    if (!PL.room) { app.innerHTML = `<div class="ph"><div class="wait"><div class="spin"></div><p>방 ${esc(PL.code)}에 들어가는 중…</p>${PL.msg ? `<p class="msg">${esc(PL.msg)}</p>` : ''}</div></div>`; lastMain = ''; return; }
    if (PL.room.phase === 'closed') {
      ['chatL', 'modalL', 'viewL'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; }); lastChat = lastModal = lastViewer = '';
      const nx = PL.room.next;
      const html = `<div class="ph"><div class="closed"><div class="closed-t">CASE CLOSED</div><h1>오늘의 사건은<br>여기까지예요</h1><p>함께해 줘서 고마워요. 책자와 밀담 기록은 지워졌어요.</p>${nx ? `<button class="btn pri big" data-act="pl-next" data-v="${esc(nx)}">새 게임 방 ${esc(nx)}에 입장</button>` : '<p class="sm">심판이 새 방을 만들면 여기에 입장 버튼이 생겨요.</p>'}<button class="btn big" data-act="pl-leave">처음 화면으로</button></div></div>`;
      if (html !== lastMain) { app.innerHTML = html; lastMain = html; }
      return;
    }
    if (PL.tab === 'ev') { PL.seen = (PL.room.board || []).length; LS.set('mm.seen.' + PL.code, PL.seen); }
    if (PL.tab === 'vote' && !(PL.room.voteOpen || PL.room.result)) PL.tab = 'book';
    let body = PL.tab === 'book' ? plBook() : PL.tab === 'case' ? plCase() : PL.tab === 'ev' ? plEvidence() : PL.tab === 'wh' ? plWhisper() : plVoteView();
    const main = `<div class="ph">${plHeader()}<main class="ph-bd">${plWatch()}${body}</main>${plTabs()}</div>`;
    if (main !== lastMain) {
      const y = window.scrollY, sameTab = app.dataset.tab === PL.tab;
      app.innerHTML = main; app.dataset.tab = PL.tab; lastMain = main; plTick();
      if (sameTab) window.scrollTo(0, y);
    }
    // 밀담 대화창: 입력칸은 그대로 두고 메시지만 바꿔서 키보드가 닫히지 않게
    const cl = layer('chatL');
    const w = PL.chat && (PL.room.wh || {})[PL.chat];
    const chatKey = w ? PL.chat + '|' + w.st : '';
    if (chatKey !== lastChat) { cl.innerHTML = w ? plChat() : ''; lastChat = chatKey; lastChatMsgs = ''; }
    if (w) {
      const th = PL.threads[PL.chat] || { msgs: [] }, me2 = roleOf(PL.room, PL.role);
      const msgs = (th.msgs || []).map(m => `<div class="cm ${m.r === PL.role ? 'me' : 'them'}" style="${m.r === PL.role ? `--c:${esc(me2.color)}` : ''}">${esc(m.t)}<i>${new Date(m.at).toTimeString().slice(0, 5)}</i></div>`).join('');
      if (msgs !== lastChatMsgs) {
        const box = $('#chatmsgs'), bd = $('#chatbd');
        const atBottom = bd ? bd.scrollHeight - bd.scrollTop - bd.clientHeight < 60 : true;
        if (box) box.innerHTML = msgs;
        lastChatMsgs = msgs;
        if (bd && atBottom) bd.scrollTop = bd.scrollHeight;
      }
    }
    const modal = plModal(); if (modal !== lastModal) { layer('modalL').innerHTML = modal; lastModal = modal; }
    const viewer = plViewer(); if (viewer !== lastViewer) { layer('viewL').innerHTML = viewer; lastViewer = viewer; }
  }
  function plTick() {
    if (MODE !== 'ph' || !PL.room) return;
    const t = PL.room.timer, el = document.querySelector('.ph-hd [data-tm]');
    if (el && t) { const l = tLeft(t); el.textContent = fmt(l); el.className = 'tm' + (l <= 60000 ? ' low' : '') + (t.run ? '' : ' paused'); }
  }
  const PLH = {
    'pl-tab': v => { PL.tab = v; plRender(); window.scrollTo(0, 0); },
    'pl-leave': () => { PL.msg = ''; plLeave(); },
    'pl-next': v => { plLeave(); plJoin(v, me.name); },
    'pl-open': () => { const e = $('#env'); if (e) e.classList.add('open'); vibrate(30); setTimeout(() => { LS.set('mm.opened.' + epKey(), true); plRender(); P(PL.code, me.id).update({ opened: true }).catch(() => {}); }, 650); },
    'pl-sec': v => { PL.open.has(v) ? PL.open.delete(v) : PL.open.add(v); plRender(); },
    'pl-ev': v => { const i = (PL.room.board || []).findIndex(b => b.id === v); PL.viewer = i; plRender(); },
    'pl-vgo': v => { PL.viewer = +v; plRender(); },
    'pl-vclose': () => { PL.viewer = null; plRender(); },
    'pl-ask': v => { PL.modal = { k: 'ask', v }; plRender(); },
    'pl-askgo': v => plRequest(v),
    'pl-modalx': () => { PL.modal = null; plRender(); },
    'pl-reply': v => { const [a, tid] = v.split(':'); plRespond(tid, a === 'yes'); },
    'pl-cancel': v => plEnd(v),
    'pl-chat': v => { PL.chat = v; PL.unread[v] = 0; plRender(); },
    'pl-chatclose': () => { PL.chat = null; plRender(); },
    'pl-end': v => { if (window.confirm('밀담을 끝낼까요?')) plEnd(v); },
    'pl-pick': v => { PL.pick = v; plRender(); },
    'pl-vote': () => { if (PL.pick) plVote(PL.pick); }
  };
  async function plBoot() {
    document.body.className = 'mode-home';
    const h = hashCode();
    if (/^[A-Z0-9]{5}$/.test(h) && h !== PL.code) PL.code = null;
    plRender();
    const b = await (readyP = waitBogem());
    if (!b.db) { PL.msg = b.error === 'nocfg' ? '게임 서버 설정 전이에요.' : '게임 서버에 연결할 수 없어요. 새로고침해 주세요.'; return plRender(); }
    db = b.db; fb = b.fb; uid = fb && fb.user && fb.user.uid;
    if (PL.code) plSubscribe(); else plRender();
    setInterval(plTick, 500);
  }

  /* ---------- 공통 이벤트 ---------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const a = el.dataset.act, v = el.dataset.v;
    if (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'checkbox')) return;
    const f = GMH[a] || SCH[a] || PLH[a];
    if (f) { if (el.tagName !== 'INPUT') e.preventDefault(); f(v, el); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.act === 'gm-assign') { const d = gmDraft(); d[el.dataset.v] = el.value; GM.draft = d; gmRender(); }
    if (el.dataset.act === 'gm-mark') { const [r, k] = el.dataset.v.split(':'); GM.marks[r] = GM.marks[r] || {}; GM.marks[r][k] = el.checked; LS.set('mm.marks', GM.marks); }
  });
  document.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, k = f.dataset.form;
    if (k === 'join') plJoin(f.code.value, f.name.value);
    if (k === 'chat') { const v = f.t.value; f.t.value = ''; plSend(v); }
    if (k === 'scr') { const c = String(f.code.value).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 5) { location.hash = c; location.reload(); } }
    if (k === 'pass') gmUnlock(String(f.pass.value).trim());
    if (k === 'admin') {
      const pw = String(f.pw.value || '').trim(); if (!pw) return;
      GM.adminErr = '';
      try { await fb.fs.setDoc(fb.fs.doc(fb.store, 'admins/' + uid), { key: pw, at: now() }); GM.admin = true; gmProbeRules(); await gmUnlock(LS.get('mm.pass', '')); }
      catch (err) { GM.adminErr = '비밀번호가 맞지 않아요.'; }
      gmRender();
    }
  });
  document.addEventListener('keydown', e => {
    if (MODE === 'ph' && e.key === 'Enter' && !e.shiftKey && e.target.matches('.chat-ft textarea')) { e.preventDefault(); e.target.form.requestSubmit(); }
    if (MODE === 'gm' && GM.room && e.target === document.body && (e.key === 'ArrowRight' || e.key === ' ')) { e.preventDefault(); gmGo((GM.room.si == null ? -1 : GM.room.si) + 1); }
  });
  setInterval(() => {
    if (MODE !== 'gm' || !GM.room) return;
    gmTickNow();
  }, 500);
  window.addEventListener('hashchange', () => { if (MODE === 'ph' && !PL.code) plRender(); });

  if (MODE === 'gm') gmBoot(); else if (MODE === 'scr') scrBoot(); else plBoot();
})();
