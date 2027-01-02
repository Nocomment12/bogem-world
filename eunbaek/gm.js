/* 심판 휴대폰: 방 만들기, 배역, 진행. 모든 계산은 이 기기에서만 하고 결과만 각자에게 나눠 줘요 */
(function () {
  const EB = window.EB, { $, esc, LS, ico, now, fill, list, R, P, PC, SEC, ROLE, VOTE, VOTES, WT, tx, errText } = EB;
  const SEATS = EB.SEATS = ['ys', 'sh', 'mj', 'hy', 'ej', 'gs', 'dh'];
  const PH = [1, 3, 4, 5, 6, 7, 8];
  // id, 제한 시간(초), q: 답을 받는 단계, auto: 자동 넘김, wh: 밀담 허용
  const STEPS = EB.STEPS = [
    ['op'], ['letter'], ['note'], ['book', 600], ['d1'], ['alibi', 300], ['claim', 1200, { wh: 1 }], ['claimed'], ['din1', 0, { q: 1 }], ['din2', 0, { q: 1 }], ['din3', 0, { q: 1 }], ['calls', 0, { wh: 1 }],
    ['n1'], ['n1a', 45, { q: 1, auto: 1 }], ['n1b', 60, { q: 1, auto: 1 }], ['n1c', 40, { q: 1, auto: 1 }], ['m2'], ['ev2'], ['talk2', 1200, { wh: 1 }], ['lock', 300, { q: 1 }], ['lockres'],
    ['n2a', 45, { q: 1, auto: 1 }], ['n2b', 60, { q: 1, auto: 1 }], ['n2c', 35, { q: 1, auto: 1 }], ['m3'], ...PH.map(n => ['ph' + n, 60]), ['dev', 180], ['blank', 900, { wh: 1 }], ['name', 120, { q: 1 }], ['nameres'],
    ['pol'], ['say', 180, { q: 1 }], ['reply'], ['end'], ['truth'], ['y1'], ['y2'], ...SEATS.map((r, i) => ['said' + i]), ['wj'], ['last']
  ].map(([id, sec, o]) => ({ id, sec: sec || 0, ...(o || {}) }));
  const IX = Object.fromEntries(STEPS.map((s, i) => [s.id, i]));
  const GM = EB.GM = { admin: null, scen: null, code: LS.get('eb.gmcode', null), room: null, players: {}, sec: { cast: {}, names: {} }, votes: {}, st: null, tab: 'run', msg: '', flash: '', note: '', busy: false, draft: null, unsub: [], passErr: '', adminErr: '', sig: {}, peek: false, entered: 0 };
  const blank = () => ({ v: 4, i: -1, ans: {}, at: {}, called: [], log: {}, auto: true, done: false, t: 0 });
  const M = k => (GM.scen.media || {})[k] || null;
  const nm = id => { const S = GM.scen; return (S.roles.find(r => r.id === id) || (id === 'wj' ? S.wj : id === 'jw' ? S.jw : { name: id })).name; };
  const sn = s => (GM.scen && s && GM.scen.names[s.id]) || '';
  const X = () => GM.scen.x;
  const cast = () => GM.sec.cast || {};
  const here = () => SEATS.filter(r => cast()[r]);
  const sid = () => GM.st && GM.st.i >= 0 ? STEPS[GM.st.i].id : 'lobby';
  let stT = null;
  function save() {
    if (!GM.code || !GM.st) return; GM.st.t = now(); LS.set('eb.st.' + GM.code, GM.st);
    clearTimeout(stT); const c = GM.code, b = JSON.stringify(GM.st); stT = setTimeout(() => ROLE(c, 'gm').set({ st: b, at: now() }).catch(() => {}), 400);
  }

  /* ---------- 규칙 (저장된 답에서 매번 다시 계산) ---------- */
  const RU = EB.RULES = {
    visitors: pk => SEATS.filter(p => pk[p].a !== 'stay').sort((x, y) => pk[x].t - pk[y].t),
    again(pk) { const v = RU.visitors(pk), i = v.findIndex(p => pk[p].a === 'stop'); return i < 0 ? [] : v.slice(i); },
    night1(pk, ag, room) {
      const v = RU.visitors(pk), r = { v, first: null, caller: null, gone: [], passed: [], late: [], saw: {}, away: {} }; let st = 'fine';
      v.forEach((p, i) => {
        if (i) r.saw[p] = v[i - 1];
        if (st === 'coma') { r.late.push(p); return; }
        if (st === 'fine') { if (pk[p].a === 'steal') { r.gone.push(p); return; } r.first = p; st = 'down'; }
        const c = ag[p]; if (c === '119') { st = 'coma'; r.caller = p; } else { r.passed.push(p); if (c === 'take') r.gone.push(p); }
      });
      r.state = st === 'down' ? 'dead' : st;
      SEATS.forEach(p => { const m = room[p]; if (m && v.includes(m)) r.away[p] = m; }); return r;
    },
    lock(v) { const c = {}; Object.values(v).forEach(x => { if (x) c[x] = (c[x] || 0) + 1; }); const n = Object.values(c); if (!n.length) return null; const m = Math.max(...n), t = Object.keys(c).filter(k => c[k] === m); return t.length === 1 && t[0] !== 'none' ? t[0] : null; },
    night2(ac, left, locked) {
      const burned = [], open = [];
      for (const p of SEATS) { const a = ac[p]; if (!a || p === locked) continue; if (a.a === 'burn' && left.includes(a.w) && !burned.includes(a.w)) burned.push(a.w); if (a.a === 'open' && locked) open.push(p); }
      return { burned, open, left: left.filter(x => !burned.includes(x)) };
    },
    ending(say, state, left, ans, qof) {
      const tell = SEATS.filter(p => say[p] === 'all'), t = tell.length; let type, blamed = [];
      if (t === 7) type = 'all'; else if (t) type = 'some';
      else { const c = {}; SEATS.forEach(p => { c[say[p].w] = (c[say[p].w] || 0) + 1; }); const m = Math.max(...Object.values(c)); let x = Object.keys(c).filter(k => c[k] === m); if (x.length > 1) x = x.filter(k => k !== 'wj'); if (x[0] === 'wj') type = 'wonjun'; else { type = 'one'; blamed = x; } }
      const S2 = new Set(), full = () => { for (let q = 1; q <= 8; q++) S2.add(q); };
      if (state === 'fine') { if (type !== 'one') full(); } else if (type === 'all') full();
      else if (type === 'some') { for (const p of SEATS) if (tell.includes(p) || left.includes(p)) S2.add(qof[p]); if (tell.some(p => ans[p] === 'wj')) S2.add(8); }
      else if (type === 'wonjun') S2.add(8);
      return { type, blamed, tell, shown: [...S2].sort((a, b) => a - b) };
    }
  };
  function derive(st, claims) {
    const S = GM.scen, A = st.ans, mp = S.map, D = {}, phOf = {}; Object.entries(mp.ph).forEach(([n, r]) => { phOf[r] = +n; });
    D.phOf = phOf; D.qof = {}; Object.entries(mp.q).forEach(([q, r]) => { D.qof[r] = +q; });
    D.pk = Object.fromEntries(SEATS.map(p => { const a = (A.n1a || {})[p]; return [p, { a: ['stop', 'steal', 'stay'].includes(a) ? a : 'stay', t: st.at[p] || 9e15 }]; }));
    D.ag = {}; RU.again(D.pk).forEach(p => { const a = (A.n1b || {})[p]; D.ag[p] = ['119', 'take', 'leave'].includes(a) ? a : 'leave'; });
    D.n1 = RU.night1(D.pk, D.ag, mp.room); D.state = D.n1.state;
    D.rep = {}; SEATS.filter(p => D.pk[p].a === 'stay').forEach(p => { D.rep[p] = (A.n1b || {})[p] === 'yes' ? 'yes' : 'no'; }); D.yes = SEATS.filter(p => D.rep[p] === 'yes');
    D.left1 = Object.values(mp.ph).filter(p => !D.n1.gone.includes(p));
    const lv = {}; [...SEATS, ...(D.state === 'fine' ? ['wj'] : [])].forEach(p => { const v = (A.lock || {})[p]; if (v && (v !== 'wj' || D.state === 'fine')) lv[p] = v; });
    D.locked = RU.lock(lv); D.call = D.locked ? (A.n2a || {})[D.locked] || null : null;
    const ac = {}; SEATS.forEach(p => { const v = (A.n2b || {})[p]; ac[p] = v && typeof v === 'object' ? v : { a: 'stay' }; }); D.ac = ac;
    D.n2 = RU.night2(ac, D.left1, D.locked); D.left = D.n2.left;
    D.nameV = {}; SEATS.forEach(p => { const v = (A.name || {})[p]; if (v) D.nameV[p] = v; });
    D.say = {}; SEATS.forEach(p => { const v = (A.say || {})[p]; D.say[p] = v === 'all' ? 'all' : { w: (v && v.w) || D.nameV[p] || 'wj' }; });
    D.end = RU.ending(D.say, D.state, D.left, D.nameV, D.qof);
    D.asg = {}; Object.entries(claims || {}).forEach(([q, c]) => { if (c && c.r) D.asg[q] = c.r; });
    D.per = Object.fromEntries(SEATS.map(p => { const told = D.end.tell.includes(p), rev = D.end.shown.includes(D.qof[p]), mine = Object.keys(D.asg).find(q => D.asg[q] === p); return [p, { told, exposed: !told && rev, hidden: !told && !rev, framed: D.end.blamed.includes(p), proxy: !told && mine && mp.q[mine] !== p && D.end.shown.includes(+mine) ? mp.q[mine] : null }]; }));
    return D;
  }
  const D = () => derive(GM.st, (GM.room || {}).claims);

  /* ---------- 빈 자리는 컴퓨터가 대신 골라요 ---------- */
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  function botAns(id, r, d) {
    const other = SEATS.filter(x => x !== r);
    switch (id) {
      case 'din1': case 'din2': case 'din3': return Math.random() < .85 ? 'y' : 'n';
      case 'n1a': return rnd(['stop', 'steal', 'stay', 'stay', 'steal']);
      case 'n1b': return RU.again(d.pk).includes(r) ? rnd(['119', 'take', 'leave']) : d.pk[r].a === 'stay' ? rnd(['yes', 'no']) : { w: rnd(other) };
      case 'lock': return rnd([...other, 'none']);
      case 'n2a': return d.locked === r ? rnd(other) : { w: rnd(other) };
      case 'n2b': { const o = ['stay']; if (d.left1.length) o.push('burn'); if (d.locked) o.push('open'); const a = rnd(o); return d.locked === r ? 'ok' : a === 'burn' ? { a, w: d.left1.includes(r) ? r : rnd(d.left1) } : { a }; }
      case 'name': return rnd(['wj', 'wj', 'wj', ...other]);
      case 'say': return Math.random() < .35 ? 'all' : { w: Math.random() < .7 ? 'wj' : rnd(other) };
      default: return 'ok';
    }
  }
  function capture() {
    const st = GM.st; if (!st) return false; const id = sid(); let ch = false;
    Object.entries(GM.votes || {}).forEach(([r, v]) => {
      if (!v || !v.to || !cast()[r]) return; let x; try { x = JSON.parse(v.to); } catch (e) { return; }
      if (!x || x.q !== id || x.ep !== ((GM.room || {}).ep || 0)) return;
      const cur = (st.ans[id] || {})[r];
      if (JSON.stringify(cur) !== JSON.stringify(x.a)) {
        (st.ans[id] = st.ans[id] || {})[r] = x.a; ch = true;
        if (id === 'n1a') { const t = v.at && v.at.toMillis ? v.at.toMillis() : typeof v.at === 'number' ? v.at : now(); st.at[r] = t; }
      }
    });
    if (ch) { save(); if (/^din/.test(id)) pushDin(); }
    return ch;
  }
  let dinT = null;
  function pushDin() { clearTimeout(dinT); const id = sid(); dinT = setTimeout(() => { tx(R(GM.code), g => { g.din = g.din || {}; const v = GM.st.ans[id] || {}; if (JSON.stringify(g.din[id]) === JSON.stringify(v)) return false; g.din[id] = v; return true; }).catch(() => {}); }, 200); }

  /* ---------- 각자에게만 보내는 것 ---------- */
  function privQ(id, r, d) {
    const S = GM.scen, N = S.n1, T = S.n2, who = SEATS.filter(x => x !== r), cov = (film, lines, text) => ({ id, film: M(film), lines, text, who, cover: 1 });
    if (id === 'n1a') return { id, film: M('p_stay'), lines: [N.head], opts: N.opt };
    if (id === 'n1b') {
      const ag = RU.again(d.pk);
      if (d.pk[r].a === 'stay') { const o = { n: nm(S.map.pair[r]) }; return { id, film: M('p_stay'), lines: [N.rep.l], msg: fill(N.rep.m, o), opts: N.rep.opt.map(x => x.map((y, k) => k ? fill(y, o) : y)) }; }
      if (!ag.includes(r)) return cov('p_steal', N.steal, N.cover);
      return { id, film: M(ag[0] === r ? 'p_push' : 'p_found'), lines: [...(ag[0] === r ? N.push : N.found), ...N.two], opts: N.opt2 };
    }
    if (id === 'n1c') return { id, lines: n1Lines(r, d), ok: X().ok };
    if (id === 'n2a') return d.locked === r ? { id, film: M('p_shed'), lines: T.in, text: T.call, who, call: 1 } : cov('p_stay', T.wait, T.waitq);
    if (id === 'n2b') {
      if (d.locked === r) return { id, film: M('p_shed'), lines: d.call ? T.locked.map(l => fill(l, { n: nm(d.call) })) : T.locked.slice(1), ok: X().hold };
      const o = []; if (d.left1.length) o.push(['burn', T.burn, T.subs.burn]); if (d.locked) o.push(['open', T.open, T.subs.open]); o.push(['stay', T.stay, d.locked ? T.subs.stay : '']);
      return { id, film: M(d.locked && d.call === r ? 'p_voice' : 'p_stay') || M('p_stay'), lines: [d.locked ? (d.call === r ? fill(T.heard, { me: nm(r) }) : T.heard0) : T.wait[0]], text: T.one, opts: o, env: d.left1.map(x => ({ n: d.phOf[x], r: x })).sort((a, b) => a.n - b.n) };
    }
    if (id === 'n2c') {
      const a = d.ac[r];
      if (d.locked === r) return { id, film: M(d.n2.open.length ? 'p_open' : 'p_shed'), lines: [d.n2.open.length ? fill(T.ropened, { n: list(d.n2.open.map(nm)) }) : d.call ? fill(T.rclosedcall, { n: nm(d.call) }) : T.rclosed], ok: X().ok };
      if (a.a === 'burn') { const first = SEATS.find(p => p !== d.locked && d.ac[p].a === 'burn' && d.ac[p].w === a.w); return { id, film: M('p_burn'), lines: [fill(first === r ? T.rburn : T.rburn0, { n: a.w === r ? '내' : nm(a.w) }).replace('내의', '내')], ok: X().ok }; }
      if (a.a === 'open' && d.locked) return { id, film: M('p_open'), lines: [fill(T.ropen, { n: nm(d.locked) })], ok: X().ok };
      return { id, film: M('p_stay'), lines: [T.rstay], ok: X().ok };
    }
    return null;
  }
  function n1Lines(r, d) {
    const N = GM.scen.n1, n = d.n1, o = [];
    if (n.v.includes(r)) {
      if (n.late.includes(r)) o.push(N.late);
      else if (n.caller === r) o.push(X().r119);
      else if (n.first === r || n.passed.includes(r)) o.push(d.ag[r] === 'take' ? X().rtake : X().rleave);
      else o.push(X().rsteal);
      o.push(n.saw[r] ? fill(N.saw, { n: nm(n.saw[r]) }) : N.saw0);
    }
    if (d.rep[r]) o.push(fill(d.rep[r] === 'yes' ? X().ryes : X().rno, { n: nm(GM.scen.map.pair[r]) }));
    if (n.away[r]) o.push(fill(N.away, { n: nm(n.away[r]) }));
    return o.length ? o : [N.none];
  }
  function logOf(r, i, d) {
    const S = GM.scen, o = [];
    if (GM.st.called.includes(r) && i >= IX.calls) o.push({ t: X().t1, l: (S.after[r] || S.after.etc).map(l => fill(l, { n: nm(S.map.pair[r]) })) });
    if (i >= IX.n1c) o.push({ t: X().t2, l: [...(d.pk[r].a === 'steal' && d.n1.gone.includes(r) && !(r in d.ag) ? S.n1.steal : []), ...(d.n1.first === r ? [X().ipush] : []), ...n1Lines(r, d)] });
    if (i >= IX.n2c) { const q = privQ('n2c', r, d); o.push({ t: X().t3, l: [...(d.locked && d.call === r ? [fill(S.n2.heard, { me: nm(r) })] : []), ...q.lines] }); }
    if (i >= IX.end) { const p = d.per[r], m = S.mine; o.push({ t: X().t4, l: [p.told ? m.told : p.exposed ? m.exposed : m.hidden, ...(p.framed ? [m.framed] : []), ...(p.proxy ? [fill(m.proxy, { n: nm(p.proxy) })] : [])] }); }
    return o.reverse();
  }
  async function pushPriv(i, d, force) {
    const id = STEPS[i] ? STEPS[i].id : '', priv = /^n[12][abc]$/.test(id);
    await Promise.all(here().map(r => {
      const x = { q: priv ? privQ(id, r, d) : null, log: logOf(r, i, d) }, sg = JSON.stringify(x);
      if (!force && GM.sig[r] === sg) return null; GM.sig[r] = sg;
      return ROLE(GM.code, r).update(x).catch(() => { delete GM.sig[r]; });
    }));
  }

  /* ---------- TV로 보내는 장면 ---------- */
  const envs = (d, burned) => Object.entries(GM.scen.map.ph).map(([n, r]) => ({ n: +n, r, e: d.n1.gone.includes(r) ? 1 : 0, b: burned && d.n2.burned.includes(r) ? 1 : 0 }));
  const hhmm = k => { const t = 23 * 60 + 30 * (k + 1); return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  function scene(i, d) {
    const S = GM.scen, id = STEPS[i].id, room = GM.room || {}, b = { id, n: i };
    switch (id) {
      case 'op': return { ...b, k: 'film', film: M('op'), cues: S.op };
      case 'letter': return { ...b, k: 'letter', ...S.letter };
      case 'note': return { ...b, k: 'note', ...S.note };
      case 'book': return { ...b, k: 'book' };
      case 'd1': return { ...b, k: 'card', t: X().c1, s: X().c1s };
      case 'alibi': return { ...b, k: 'alibi', ...S.alibi };
      case 'claim': case 'claimed': return { ...b, k: 'claim', L: S.tv.claim, q: S.letter.q, fin: id === 'claimed' };
      case 'din1': case 'din2': case 'din3': return { ...b, k: 'din', d: id, t: S.dinner[+id[3] - 1] };
      case 'calls': return { ...b, k: 'calls', L: S.tv.calls, who: null, done: GM.st.called };
      case 'n1': return { ...b, k: 'film', film: M('n1'), cues: S.n1.lines, t: X().t2 };
      case 'n1a': case 'n1b': case 'n1c': return { ...b, k: 'night', film: M('n1loop') || M('n1'), t: S.n1.head, c: id };
      case 'm2': return { ...b, k: 'film', film: M('m_' + d.state), cues: S.m2[d.state].map(l => fill(l, { n: d.n1.caller ? nm(d.n1.caller) : '' })), t: X().c2, ev: d.state };
      case 'ev2': return { ...b, k: 'ev', L: S.tv.ev, env: envs(d), steps: d.n1.v.length, state: d.state, rep: repLine(d) };
      case 'talk2': return { ...b, k: 'talk', L: S.tv.ev, env: envs(d), steps: d.n1.v.length, topics: (t => d.yes.length ? [t[0], S.talk2.rep, ...t.slice(1)] : t)(S.talk2[d.state === 'fine' ? 'fine' : 'hurt']) };
      case 'lock': return { ...b, k: 'lock', lines: S.lock.lines, t: S.lock.q };
      case 'lockres': return { ...b, k: 'film', film: d.locked ? M('n2') : null, who: d.locked, cues: [d.locked ? fill(S.lock.res, { n: nm(d.locked) }) : S.lock.res0], t: X().t3 };
      case 'n2a': case 'n2b': case 'n2c': return { ...b, k: 'night', film: M(d.locked ? 'n2loop' : 'n1loop') || M(d.locked ? 'n2' : 'n1'), t: d.locked ? X().n2t : X().n2t0, c: id };
      case 'm3': return { ...b, k: 'dawn', L: S.tv.dawn, env: envs(d, 1), gone: d.n2.burned, door: d.locked ? (d.n2.open.length ? 'open' : 'shut') : 'none', lines: S.m3.lines };
      case 'dev': return { ...b, k: 'dev', L: S.tv.dev, lines: S.dev.lines, bank: S.dev.bank, rows: Object.entries(S.photos).map(([n, p]) => [n, p[0] + ' ' + p[1], n === '2' ? S.dev.b : S.dev.a]) };
      case 'blank': return { ...b, k: 'blank', L: S.tv.blank, note: S.note.lines, cards: S.blanks.map((x, k) => ({ t: x[0], l: x[1], img: k === 1 ? (d.left.includes('ys') ? M('ph3') : null) : k === 3 ? (d.left.includes('dh') ? M('ph8') : null) : null, note: k === 2 ? 1 : 0, off: (k === 1 && !d.left.includes('ys')) || (k === 3 && !d.left.includes('dh')) ? 1 : 0, no: k === 0 ? 1 : 0 })) };
      case 'name': return { ...b, k: 'name', t: S.name.q };
      case 'nameres': { const c = {}; Object.values(d.nameV).forEach(x => { c[x] = (c[x] || 0) + 1; }); return { ...b, k: 'nameres', t: S.name.q, rows: Object.entries(c).sort((x, y) => y[1] - x[1]) }; }
      case 'pol': return { ...b, k: 'film', film: M('pol'), cues: [X().pol], t: X().c3 };
      case 'say': return { ...b, k: 'say', L: S.tv.say };
      case 'reply': return { ...b, k: 'reply', L: S.tv.reply, q: S.letter.q, a: S.letter.q.map((_, k) => { const q = k + 1, o = S.map.q[q], c = (room.claims || {})[q] || {}; if (d.end.shown.includes(q)) return d.end.tell.includes(o) ? { t: S.truth1[q], r: o, k: 'self' } : { t: S.truth3[q], k: 'told' }; return { t: c.t || (q === 8 ? S.lie8 : S.lie0), r: q === 8 ? 'wj' : c.r || null, k: 'lie' }; }) };
      case 'end': return { ...b, k: 'end', film: M('end_' + d.end.type), ...endText(d) };
      case 'truth': return { ...b, k: 'film', film: M('truth'), cues: S.truthCues, t: S.names.truth };
      case 'y1': return { ...b, k: 'rows', t: S.names.y1, bg: 'annex', rows: y1Rows(d) };
      case 'y2': return { ...b, k: 'rows', t: S.names.y2, bg: d.locked ? 'shed' : 'living', rows: y2Rows(d) };
      case 'wj': return { ...b, k: 'film', film: M('wj'), cues: S.last.wj, t: '', who: 'wj' };
      case 'last': return { ...b, k: 'last', q: S.last.q, t: S.title };
    }
    if (/^ph\d$/.test(id)) { const n = +id[2], p = S.photos[n], has = d.left.includes(p[2]); return { ...b, k: 'photo', L: S.tv.photo, n: i, no: n, time: p[0], place: p[1], who: p[2], img: has ? M('ph' + n) : null }; }
    if (/^said\d$/.test(id)) { const r = SEATS[+id[4]], a = GM.st.ans; return { ...b, k: 'said', who: r, creed: [S.creedL, S.book[r].creed], why: [S.causeL, S.cause[r]], rows: S.dinner.map((q, k) => [q, (a['din' + (k + 1)] || {})[r] || '', k < 2 ? S.did[r][k] : deed(r, d)]) }; }
    return b;
  }
  const repLine = d => { const c = d.yes.length, T = GM.scen.tv.rep; return fill(d.state === 'fine' ? (c ? T.f : T.f0) : (c ? T.n : T.n0), { n: String(c) }); };
  function endText(d) {
    const S = GM.scen, E = S.end[d.end.type], n = { n: list(d.end.blamed.map(nm)) }, o = { t: E.t, l: [] };
    if (d.end.type === 'some') {
      const ex = SEATS.filter(p => d.per[p].exposed), hd = SEATS.filter(p => d.per[p].hidden);
      o.l.push(fill(E.told, { n: list(d.end.tell.map(nm)) })); if (ex.length) o.l.push(fill(E.ex, { n: list(ex.map(nm)) })); if (hd.length) o.l.push(fill(E.hid, { n: list(hd.map(nm)) }));
      if (d.state === 'coma') o.l.push(E.wj); if (d.state === 'fine') o.l.push(E.wjall); o.l.push(E.tail);
    } else if (d.end.type === 'all') o.l = E.l.slice();
    else if (d.end.type === 'wonjun' && d.state === 'fine') o.l = E.fine.slice();
    else { o.l = E.l.map(l => fill(l, n)); const x = E[d.state]; if (x) o.l.push(...[].concat(x).map(l => fill(l, n))); }
    return o;
  }
  // 셋째 줄: 그 판에서 정말로 한 일
  function deed(r, d) {
    const n = d.n1, a = d.ag[r], T = X().d, L = { n: d.locked ? nm(d.locked) : '' };
    if (n.first === r) return T['p' + a];
    if (n.caller === r) return T.c119;
    if (n.passed.includes(r)) return T[a];
    if (d.locked && d.call === r) return fill(d.n2.open.includes(r) ? T.copen : T.cno, L);
    if (d.rep[r] === 'yes') return fill(T.ryes, { n: nm(GM.scen.map.pair[r]) });
    if (d.n2.open.includes(r)) return fill(T.open, L);
    if (n.late.includes(r)) return T.late;
    if (n.gone.includes(r)) return T.steal;
    if (d.locked && r !== d.locked) return d.ac[r].a === 'burn' ? T.burn : T.room;
    return T.none;
  }
  function y1Rows(d) {
    const n = d.n1, o = [], Y = X().y, act = a => a === '119' ? Y.c119 : Y[a];
    n.v.forEach((p, k) => { const a = d.ag[p], hit = n.first === p || n.passed.includes(p) || n.caller === p; o.push({ t: hhmm(k), r: p, x: n.first === p ? [Y.push, act(a)] : n.late.includes(p) ? [Y.late] : hit ? [Y.saw, act(a)] : [Y.steal], hot: n.first === p || n.passed.includes(p) ? 1 : 0, good: n.caller === p && n.first !== p ? 1 : 0 }); });
    SEATS.filter(p => !n.v.includes(p)).forEach(p => { const y = d.rep[p] === 'yes'; o.push({ t: '', r: p, x: [Y.room, fill(y ? Y.ryes : Y.rno, { n: nm(GM.scen.map.pair[p]) })], hot: y ? 1 : 0 }); });
    if (d.state === 'dead') o.push({ t: '05:00', r: 'wj', x: [Y.died], hot: 1 });
    return o;
  }
  function y2Rows(d) {
    const o = [], Y = X().y;
    if (d.locked) o.push({ t: '', r: d.locked, x: [Y.locked, d.call ? fill(Y.called, { n: nm(d.call) }) : Y.nocall] });
    SEATS.filter(p => p !== d.locked).forEach(p => {
      const a = d.ac[p], c = d.locked && d.call === p, x = [], op = a.a === 'open' && d.locked;
      if (c) x.push(Y.heard);
      if (a.a === 'burn') { x.push(a.w === p ? Y.burnme : fill(Y.burn, { n: nm(a.w) })); if (c) x.push(Y.notopen); } else x.push(op ? Y.open : Y.stay);
      o.push({ t: '', r: p, x, hot: c && !op ? 1 : 0, good: op ? 1 : 0 });
    });
    return o;
  }
  function pubQ(id, d) {
    if (/^din/.test(id)) return { id, k: 'yn', t: GM.scen.dinner[+id[3] - 1] };
    if (/^n[12][abc]$/.test(id)) return { id, k: 'priv' };
    if (id === 'lock') return { id, k: 'who', t: GM.scen.lock.q, lines: GM.scen.lock.lines, c: d.state === 'fine' ? ['wj'] : [], none: GM.scen.lock.none };
    if (id === 'name') return { id, k: 'who', t: GM.scen.name.q, c: ['wj'], self: 1 };
    if (id === 'say') return { id, k: 'say', t: GM.scen.say };
    return null;
  }

  /* ---------- 넘기기 ---------- */
  const skip = (i, d) => { const id = STEPS[i].id; return id === 'n2a' && !d.locked; };
  async function pull() {
    await Promise.race([Promise.all(here().map(r => VOTE(GM.code, r).get().then(s => { if (s.exists) GM.votes = { ...GM.votes, [r]: s.data() }; }).catch(() => {}))), new Promise(ok => setTimeout(ok, 1500))]);
    capture();
  }
  async function enter(i, o) {
    o = o || {}; if (!GM.scen || !GM.room) return;
    const st = GM.st, s = STEPS[i], id = s.id;
    if (!o.keep) { if (s.q) { delete st.ans[id]; if (id === 'n1a') st.at = {}; } if (id === 'calls' && !o.back) st.called = []; }
    st.i = i; let d = D();
    if (s.q) { const A = st.ans[id] = st.ans[id] || {}; SEATS.filter(r => !cast()[r]).forEach(r => { if (A[r] == null) { A[r] = botAns(id, r, d); if (id === 'n1a') st.at[r] = now() + Math.random() * 20000; } }); d = D(); }
    save(); GM.busy = true; GM.msg = ''; draw();
    try {
      await pushPriv(i, d);
      const q = pubQ(id, d), sc = scene(i, d), auto = s.auto;
      await tx(R(GM.code), g => {
        if (id === 'claimed') settle(g);
        g.phase = 'play'; g.i = i; g.s = id === 'claimed' ? scene(i, d) : sc; g.q = q; g.ans = {};
        if (q) SEATS.filter(r => !cast()[r]).forEach(r => { g.ans[r] = id; });
        g.timer = s.sec ? { total: s.sec * 1000, left: s.sec * 1000, run: true, end: now() + s.sec * 1000 } : null;
        g.wh = g.wh || {}; if (g.whOpen && !s.wh) closeWh(g); g.whOpen = !!s.wh;
        if (/^din/.test(id)) { g.din = g.din || {}; g.din[id] = st.ans[id] || {}; }
        if (i < IX.din1) g.din = {};
        g.ev = i >= IX.ev2 ? { env: envs(d, i >= IX.m3), steps: d.n1.v.length, state: d.state, caller: d.state === 'coma' ? d.n1.caller : null } : null;
        g.photos = {}; PH.forEach(n => { if (i >= IX['ph' + n]) g.photos[n] = d.left.includes(GM.scen.map.ph[n]) ? M('ph' + n) || 1 : 0; });
        g.dev = i >= IX.dev ? 1 : 0;
        return true;
      });
      GM.entered = now(); GM.busy = false; draw();
      if (auto) wake();
    } catch (e) { GM.busy = false; GM.msg = e.msg || errText(e); draw(); }
  }
  // 끝까지 주인이 없는 질문은 남은 사람에게
  function settle(g) {
    const S = GM.scen, c = g.claims = g.claims || {}, used = new Set(Object.values(c).filter(x => x && x.r).map(x => x.r));
    const free = [1, 2, 3, 4, 5, 6, 7].filter(q => !(c[q] && c[q].r)), rest = [...here().filter(r => !used.has(r)), ...SEATS.filter(r => !cast()[r] && !used.has(r))];
    free.forEach(q => { const r = rest.shift(); if (r) c[q] = { r, t: '', put: 1 }; });
    for (let q = 1; q <= 7; q++) if (c[q] && !c[q].t) c[q].t = cast()[c[q].r] ? S.lie0 : S.botlie[q];
    c[8] = { r: 'wj', t: S.lie8 };
  }
  async function go(dir) {
    if (GM.busy || !GM.room) return; const st = GM.st; let i = st.i + dir;
    if (st.i >= 0 && STEPS[st.i].q && dir > 0) { GM.busy = true; draw(); await pull(); GM.busy = false; }
    const d = D(); while (STEPS[i] && skip(i, d)) i += dir;
    if (i < 0 || i >= STEPS.length) return;
    if (!here().length && !st.solo) { st.solo = true; }
    return enter(i, dir < 0 ? { keep: true, back: 1 } : {});
  }
  const jump = i => { if (i === GM.st.i || GM.busy) return; if (Math.abs(i - GM.st.i) > 1 && !window.confirm(`‘${sn(STEPS[i])}’ 장면으로 바로 갈까요?\n건너뛴 선택은 고르지 않은 것으로 계산돼요.`)) return; enter(i, { keep: i < GM.st.i }); };
  setInterval(() => {
    if (EB.MODE !== 'gm' || !GM.room || GM.busy || !GM.st || GM.st.i < 0) return;
    const s = STEPS[GM.st.i], t = GM.room.timer, A = GM.st.ans[s.id] || {}, age = now() - GM.entered;
    if (GM.room.i !== GM.st.i || !s.auto || !GM.st.auto || age < 5000) return;
    const all = here().every(r => A[r] != null) && (s.id !== 'n2a' || D().locked !== 'wj' || A.wj);
    if ((all && age > (s.id === 'n1a' ? 9000 : 7000)) || (t && t.run && EB.tLeft(t) <= 0)) go(1);
  }, 600);
  const closeWh = g => Object.values(g.wh || {}).forEach(w => { if (w.st === 'on') { w.st = 'end'; w.end = now(); } else if (w.st === 'req') w.st = 'no'; });
  function timer(op, v) {
    return tx(R(GM.code), g => {
      const t = g.timer || { total: 0, left: 0, run: false, end: 0 };
      if (op === 'toggle') { if (t.run) { t.left = Math.max(0, t.end - now()); t.run = false; } else { t.end = now() + Math.max(0, t.left); t.run = true; } }
      if (op === 'add') { if (t.run) t.end = Math.max(now(), t.end + v); else t.left = Math.max(0, t.left + v); t.total = Math.max(0, t.total + v); }
      if (op === 'set') { t.total = t.left = v; t.run = true; t.end = now() + v; }
      g.timer = t; return true;
    }).catch(e => { GM.msg = e.msg || errText(e); draw(); });
  }
  let wl = null;
  function wake() { try { if (navigator.wakeLock && !wl) navigator.wakeLock.request('screen').then(x => { wl = x; x.addEventListener('release', () => { wl = null; }); }).catch(() => {}); } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (EB.MODE !== 'ph' && document.visibilityState === 'visible') wake(); });

  /* ---------- 방 ---------- */
  const room0 = () => ({ phase: 'lobby', i: -1, s: { k: 'lobby' }, timer: null, q: null, ans: {}, claims: {}, din: {}, ev: null, photos: {}, dev: 0, wh: {}, whOpen: false });
  async function create() {
    const S = GM.scen; GM.busy = true; GM.msg = ''; draw();
    try {
      let code = null; for (let i = 0; i < 6 && !code; i++) { const c = EB.rid(5); if (!(await R(c).get()).exists && !(await SEC(c).get()).exists) code = c; }
      if (!code) throw { code: 'unavailable' };
      await SEC(code).set({ cast: {}, names: {}, at: now() });
      await R(code).set({ v: 4, host: EB.uid, created: now(), title: S.title, roles: S.roles, wj: S.wj, jw: S.jw, pre: Object.entries(S.media || {}).filter(([k]) => !/^(p_|me_)/.test(k)).map(([, m]) => m.f), ep: 0, mv: 0, ...room0() });
      GM.code = code; LS.set('eb.gmcode', code); GM.st = blank(); LS.set('eb.st.' + code, GM.st); GM.note = ''; GM.tab = 'cast';
      const prev = LS.get('eb.gmprev', null); if (prev && prev !== code) { LS.del('eb.gmprev'); R(prev).update({ next: code }).catch(() => {}); }
      history.replaceState(null, '', '?gm#' + code); GM.busy = false; sub();
    } catch (e) { GM.busy = false; GM.msg = errText(e); draw(); }
  }
  async function reset(full) {
    const c = GM.code; if (!window.confirm(full ? '들어온 사람과 배역까지 모두 비우고 같은 방 코드로 처음부터 다시 시작할까요?' : '고른 것을 모두 지우고 처음부터 다시 시작할까요?\n들어온 사람과 배역은 그대로 남아요.')) return;
    GM.busy = true; draw();
    try {
      const room = GM.room || {};
      await Promise.all([...Object.keys(GM.votes || {}).map(r => VOTE(c, r).delete().catch(() => {})), ...Object.keys(room.wh || {}).map(t => WT(c, t).delete().catch(() => {}))]);
      if (full) { await Promise.all(Object.keys(cast()).map(r => ROLE(c, r).delete().catch(() => {}))); await SEC(c).set({ cast: {}, names: {}, at: now() }); await Promise.all(Object.keys(GM.players).map(p => P(c, p).delete().catch(() => {}))); }
      else await Promise.all(Object.keys(cast()).map(r => ROLE(c, r).update({ q: null, log: [] }).catch(() => {})));
      GM.st = blank(); GM.sig = {}; GM.votes = {}; GM.draft = null; save();
      await tx(R(c), g => { Object.assign(g, room0(), { ep: (g.ep || 0) + 1 }); return true; });
      GM.busy = false; GM.tab = full ? 'cast' : 'run'; toast(full ? '모두 비웠어요.' : '처음으로 돌아갔어요.'); window.scrollTo(0, 0);
    } catch (e) { GM.busy = false; GM.msg = errText(e); draw(); }
  }
  async function close() {
    const c = GM.code; if (!window.confirm(`방 ${c}의 게임을 끝낼까요?\n모든 화면이 끝 화면으로 바뀌고, 이 방은 다시 열 수 없어요.`)) return;
    GM.busy = true; GM.closing = true; draw();
    try {
      await tx(R(c), g => { g.phase = 'closed'; g.timer = null; g.whOpen = false; g.q = null; return true; });
      await Promise.all([...Object.keys(GM.votes || {}).map(r => VOTE(c, r).delete().catch(() => {})), ...Object.keys((GM.room || {}).wh || {}).map(t => WT(c, t).delete().catch(() => {})), ...Object.keys(cast()).map(r => ROLE(c, r).delete().catch(() => {})), ROLE(c, 'gm').delete().catch(() => {})]);
      LS.del('eb.st.' + c); GM.closing = false; leave(c, `방 ${c}의 게임을 끝냈어요. 새 방을 만들면 TV 화면이 자동으로 새 방으로 넘어가요.`);
    } catch (e) { GM.busy = GM.closing = false; GM.msg = errText(e); draw(); }
  }
  function leave(prev, note) {
    GM.unsub.forEach(u => { try { u(); } catch (e) {} }); if (prev) LS.set('eb.gmprev', prev);
    Object.assign(GM, { unsub: [], code: null, room: null, players: {}, sec: { cast: {}, names: {} }, votes: {}, draft: null, st: null, sig: {}, tab: 'run', busy: false, msg: '', note: note || '' });
    LS.del('eb.gmcode'); history.replaceState(null, '', '?gm'); draw(); window.scrollTo(0, 0);
  }
  function sub() {
    GM.unsub.forEach(u => { try { u(); } catch (e) {} }); const c = GM.code; Object.assign(GM, { room: null, draft: null, sig: {}, entered: now() });
    GM.st = Object.assign(blank(), LS.get('eb.st.' + c, {}) || {}); if (GM.st.v !== 4) GM.st = blank();
    ROLE(c, 'gm').get().then(s => { if (s.exists) { try { const x = JSON.parse(s.data().st); if (x && x.v === 4 && (x.t || 0) > (GM.st.t || 0)) { GM.st = Object.assign(blank(), x); LS.set('eb.st.' + c, GM.st); draw(); } } catch (e) {} } }).catch(() => {});
    GM.unsub = [
      R(c).onSnapshot(s => { if (!s.exists && !(s.metadata && s.metadata.fromCache)) { GM.room = false; return draw(); } GM.room = s.exists ? s.data() : null; if (GM.room && GM.room.v !== 4) GM.room = false; draw(); }, e => { GM.msg = errText(e); draw(); }),
      PC(c).onSnapshot(q => { const o = {}; q.docs.forEach(x => { o[x.id] = x.data(); }); GM.players = o; draw(); }, () => {}),
      SEC(c).onSnapshot(s => { GM.sec = s.exists ? s.data() : { cast: {}, names: {} }; GM.sec.cast = GM.sec.cast || {}; draw(); }, () => {}),
      VOTES(c).onSnapshot(q => { const o = {}; q.docs.forEach(x => { o[x.id] = x.data(); }); GM.votes = o; capture(); draw(); }, () => {})];
  }
  const plist = () => Object.entries(GM.players).filter(([, p]) => p.kind === 'player').sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
  function draft() { if (GM.draft) return GM.draft; const o = {}, by = {}; plist().forEach(([pid, p]) => { by[p.uid] = pid; }); Object.entries(cast()).forEach(([r, u]) => { if (by[u]) o[by[u]] = r; }); return o; }
  function autoCast() { const o = draft(), used = new Set(Object.values(o)); const pl = plist().filter(([pid]) => !o[pid]); pl.forEach(([pid, p]) => { const r = GM.scen.roles.find(x => String(p.name || '').replace(/\s/g, '').includes(x.name) && !used.has(x.id)); if (r) { o[pid] = r.id; used.add(r.id); } }); pl.forEach(([pid]) => { if (o[pid]) return; const r = GM.scen.roles.find(x => !used.has(x.id)); if (r) { o[pid] = r.id; used.add(r.id); } }); GM.draft = o; draw(); }
  async function deploy() {
    const S = GM.scen, o = draft(), ca = {}, names = {};
    Object.entries(o).forEach(([pid, r]) => { if (r && GM.players[pid]) { ca[r] = GM.players[pid].uid; names[r] = String(GM.players[pid].name || '').slice(0, 12); } });
    if (!Object.keys(ca).length) { GM.msg = '역할을 한 명 이상 정해 주세요.'; return draw(); }
    GM.busy = true; GM.msg = ''; draw();
    try {
      for (const r of Object.keys(ca)) { const b = S.book[r], x = S.roles.find(y => y.id === r); await ROLE(GM.code, r).set({ id: r, name: x.name, color: x.color, ...b, all: S.all, L: S.ph, qn: b.q, film: M('me_' + r), photo: b.photo ? { n: b.photo, m: M('ph' + b.photo) } : null, qt: S.letter.q[b.q - 1], q: null, log: [], at: now() }); }
      await SEC(GM.code).set({ cast: ca, names, at: now() }); GM.sig = {}; GM.draft = null; GM.busy = false; toast('역할을 보냈어요. 각자 휴대폰에 책자가 열려요.');
      if (GM.st.i >= 0) { await new Promise(k => setTimeout(k, 500)); pushPriv(GM.st.i, D(), true); }
    } catch (e) { GM.busy = false; GM.msg = errText(e); draw(); }
  }
  async function sendBack(r) {
    const st = GM.st; if (!st.called.includes(r)) st.called.push(r); GM.calling = null; save();
    await pushPriv(st.i, D()); tx(R(GM.code), g => { if (g.s && g.s.k === 'calls') { g.s.who = null; g.s.done = st.called.slice(); } return true; }).catch(() => {}); draw();
  }

  /* ---------- 화면 ---------- */
  let fT = null; const toast = t => { GM.flash = t; draw(); clearTimeout(fT); fT = setTimeout(() => { GM.flash = ''; draw(); }, 3500); };
  const av = (id, c) => `<span class="av ${c || ''}" style="--c:${esc(((GM.room || {}).roles || GM.scen.roles).concat([GM.scen.wj]).find(r => r.id === id)?.color || '#888')}"><img src="${EB.face(id)}" alt=""></span>`;
  function view() {
    if (EB.bootErr) return `<div class="home"><div class="card"><h2>연결할 수 없어요</h2><p class="msg">${esc(EB.bootErr)}</p></div></div>`;
    if (GM.admin === null) return `<div class="wait"><div class="spin"></div><p>관리자 확인 중…</p></div>`;
    if (!GM.admin) return `<div class="home"><a class="back" href="./">← 처음 화면</a><div class="card"><h2>심판은 보겜 월드 주인만</h2><p class="mute">관리자 비밀번호를 넣으면 이 기기가 심판 기기가 돼요. 한 번만 하면 돼요.</p><form data-form="admin" class="stack"><input type="password" name="pw" placeholder="관리자 비밀번호" autocomplete="current-password" aria-label="관리자 비밀번호"><button class="btn pri big">확인</button>${GM.adminErr ? `<p class="msg">${esc(GM.adminErr)}</p>` : ''}</form></div></div>`;
    if (!GM.scen) return `<div class="home"><a class="back" href="./">← 처음 화면</a><div class="card"><h2>대본 열기</h2><p class="mute">대본은 암호로 잠겨 있어요. 받은 암호를 넣으면 이 기기에서만 열려요.</p><form data-form="pass" class="stack"><input name="pass" placeholder="대본 암호" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="대본 암호"><button class="btn pri big" ${GM.busy ? 'disabled' : ''}>${GM.busy ? '여는 중…' : '열기'}</button>${GM.passErr ? `<p class="msg">${esc(GM.passErr)}</p>` : ''}</form></div></div>`;
    if (GM.code && GM.room && GM.room.phase === 'closed' && !GM.closing) { const c = GM.code; setTimeout(() => leave(c, `방 ${c}은 이미 끝난 게임이에요. 새 방을 만들어 주세요.`), 0); }
    if (!GM.code || GM.room === false || (GM.room && GM.room.phase === 'closed')) return `<div class="home"><a class="back" href="./">← 처음 화면</a><div class="hero"><h1>${esc(GM.scen.title)}</h1><p>심판 화면</p></div>${GM.note ? `<p class="ok">${esc(GM.note)}</p>` : ''}<button class="btn pri big" data-act="gm-create" ${GM.busy ? 'disabled' : ''}>${GM.busy ? '만드는 중…' : '새 게임 방 만들기'}</button>${GM.msg ? `<p class="msg">${esc(GM.msg)}</p>` : ''}</div>`;
    if (!GM.room || !GM.st) return `<div class="wait"><div class="spin"></div><p>방 ${esc(GM.code)} 불러오는 중…</p>${GM.msg ? `<p class="msg">${esc(GM.msg)}</p>` : ''}</div>`;
    const i = GM.st.i, tabs = [['run', '진행'], ['cast', '배역'], ['secret', '뒷이야기'], ['room', '방']];
    let h = `<header class="hd"><div><b>${i < 0 ? '시작 전' : esc(sn(STEPS[i]))}</b><small>심판 · 방 ${esc(GM.code)}</small></div><span class="tm" data-tm></span></header><main class="bd gm"><div class="segs">${tabs.map(([k, l]) => `<button class="${GM.tab === k ? 'on' : ''}" data-act="gm-tab" data-v="${k}">${l}</button>`).join('')}</div>`;
    if (GM.msg) h += `<p class="msg" role="alert">${esc(GM.msg)}</p>`; if (GM.flash) h += `<p class="ok">${esc(GM.flash)}</p>`;
    h += GM.tab === 'run' ? vRun(i) : GM.tab === 'cast' ? vCast() : GM.tab === 'room' ? vRoom(i) : vSecret(i);
    return h + `</main>${GM.tab === 'run' ? vNext(i) : ''}`;
  }
  function vNext(i) {
    const d = D(); let j = i + 1; while (STEPS[j] && skip(j, d)) j++; const nx = STEPS[j], s = STEPS[i] || {};
    return `<footer class="ft"><button class="btn" data-act="gm-go" data-v="-1" ${i <= 0 || GM.busy ? 'disabled' : ''} aria-label="이전">${ico('prev')}</button><button class="btn pri" data-act="gm-go" data-v="1" ${nx && !GM.busy ? '' : 'disabled'}><span><small>${s.auto && GM.st.auto ? '모두 고르면 저절로 넘어가요' : i < 0 ? '시작하기' : '다음'}</small>${nx ? esc(sn(nx)) : '끝'}</span>${ico('next')}</button></footer>`;
  }
  function vRun(i) {
    const S = GM.scen, st = GM.st, room = GM.room, id = i < 0 ? '' : STEPS[i].id, s = STEPS[i] || {}, d = D(); let h = '';
    const g = S.guide[id] || (/^ph/.test(id) ? (d.left.includes(S.map.ph[id[2]]) ? S.guide.ph : S.guide.ph0) : /^said/.test(id) ? S.guide.said : {});
    if (i < 0) { const n = here().length; return `<section class="card now"><p class="k">준비</p><p class="do">${n ? `${n}명에게 역할을 보냈어요.${n < 7 ? ` 빈 자리 ${7 - n}개는 컴퓨터가 대신 골라요.` : ''} TV에서 ‘화면 시작’을 눌렀는지 확인하고 시작하세요.` : '배역 탭에서 TV 링크와 입장 링크를 확인하고 역할을 보내 주세요. 혼자 먼저 돌려 보고 싶으면 그냥 시작해도 돼요. 일곱 자리를 컴퓨터가 대신 골라요.'}</p></section>`; }
    const say = [...(g.say || [])], extra = [];
    if (id === 'm2') { extra.push(d.state === 'fine' ? S.guide.alive : S.guide.fall); if (d.state === 'fine') say.push(...S.m2wj); }
    if (/^din/.test(id)) say.push('“' + S.dinner[+id[3] - 1] + '”');
    if (id === 'talk2' && d.state === 'fine') say.push(X().no2);
    if (id === 'nameres' && d.state === 'fine') { const c = {}; Object.values(d.nameV).forEach(x => { c[x] = (c[x] || 0) + 1; }); const top = Math.max(0, ...Object.values(c)); say.push(c.wj && c.wj === top ? S.name.wj : X().proof); }
    if (id === 'wj') say.push(...S.last.wj); if (id === 'last') say.push('“' + S.title + '.”');
    if (say.length) h += `<section class="card say"><p class="k">원준의 말</p>${say.map(l => `<p>${esc(l)}</p>`).join('')}</section>`;
    h += `<section class="card now"><p class="k">할 일</p><p class="do">${esc(g.do || '')}</p>${extra.map(x => `<p class="do hi">${esc(x)}</p>`).join('')}</section>`;
    if (id === 'book') h += `<section class="card"><p class="k">원준의 사정</p><p><b>${esc(S.wjbook.creed)}</b></p>${S.wjbook.l.map(l => `<p>${esc(l)}</p>`).join('')}</section>`;
    if (id === 'book') h += chips('책자를 연 사람', r => Object.values(GM.players).some(p => p.uid === cast()[r] && p.opened));
    if (id === 'claim' || id === 'claimed') { const c = room.claims || {}; h += `<section class="card"><p class="k">맡은 질문</p><ol class="cl">${S.letter.q.map((q, k) => { const x = c[k + 1]; return `<li><span>${esc(q)}</span><b>${k === 7 ? '원준' : x && x.r ? esc(nm(x.r)) + (x.t ? ' ✓' : ' …') : '아직'}</b></li>`; }).join('')}</ol></section>`; }
    if (id === 'calls') h += `<section class="card"><p class="k">부르는 순서</p>${S.calls.map(([r, l, t]) => { const dn = st.called.includes(r), on = GM.calling === r; return `<div class="call ${dn ? 'dn' : ''} ${on ? 'on' : ''}"><button class="call-h" data-act="gm-call" data-v="${r}">${av(r)}<b>${esc(nm(r))}</b><span>${dn ? '다녀갔어요' : on ? '이야기 중' : cast()[r] ? '부르기' : '빈 자리'}</span></button>${on ? `<div class="call-b">${t && /흉내/.test(t) ? `<p class="mute">${esc(t)}</p>` : ''}<p class="line">${esc(l)}</p>${t && !/흉내/.test(t) ? `<p class="mute">${esc(t)}</p>` : ''}<button class="btn pri big" data-act="gm-back" data-v="${r}">돌려보내기</button></div>` : ''}</div>`; }).join('')}</section>`;
    if (s.q) { const A = st.ans[id] || {}; h += chips('고른 사람', r => A[r] != null); }
    if (id === 'lock' && d.state === 'fine') h += `<section class="card"><p class="k">${esc(X().wjvote)}</p><div class="who">${SEATS.map(r => `<button class="${(st.ans.lock || {}).wj === r ? 'on' : ''}" data-act="gm-wj" data-v="lock:${r}">${av(r)}<b>${esc(nm(r))}</b></button>`).join('')}</div></section>`;
    if (id === 'n2a' && d.locked === 'wj') h += `<section class="card"><p class="k">${esc(X().wjcall)}</p><div class="who">${SEATS.map(r => `<button class="${(st.ans.n2a || {}).wj === r ? 'on' : ''}" data-act="gm-wj" data-v="n2a:${r}">${av(r)}<b>${esc(nm(r))}</b></button>`).join('')}</div></section>`;
    const t = room.timer; if (t || !s.q) h += `<section class="card row"><button class="btn sm" data-act="gm-t" data-v="toggle" ${t ? '' : 'disabled'}>${t && t.run ? '멈춤' : '시작'}</button><button class="btn sm" data-act="gm-t" data-v="-60000" ${t ? '' : 'disabled'}>-1분</button><button class="btn sm" data-act="gm-t" data-v="60000" ${t ? '' : 'disabled'}>+1분</button><button class="btn sm" data-act="gm-ts" data-v="300000">5분 재기</button></section>`;
    if (room.s && room.s.film) h += `<button class="btn" data-act="gm-replay">${ico('play')} TV 영상 다시 틀기</button>`;
    return h;
  }
  const chips = (t, f) => `<section class="card"><p class="k">${t}</p><div class="chips">${SEATS.map(r => `<span class="chip ${cast()[r] ? f(r) ? 'on' : '' : 'bot'}">${esc(nm(r))}${cast()[r] ? f(r) ? ' ✓' : '' : ' (대신)'}</span>`).join('')}</div></section>`;
  function vCast() {
    const o = draft(), pl = plist(), link = EB.pageUrl() + '#' + GM.code, sl = EB.pageUrl() + '?screen#' + GM.code, used = new Set(Object.values(o).filter(Boolean));
    return `<section class="card"><p class="k">링크</p><div class="lk"><div><b>TV 화면 (노트북)</b><span>${esc(sl)}</span></div><button class="btn sm" data-act="copy" data-v="${esc(sl)}">복사</button></div><div class="lk"><div><b>친구들 입장 · 방 코드 ${esc(GM.code)}</b><span>${esc(link)}</span></div><button class="btn sm" data-act="copy" data-v="${esc(link)}">복사</button></div><p class="mute">TV 화면에 뜬 QR을 찍어도 들어올 수 있어요.</p></section>
<section class="card"><p class="k">들어온 사람 ${pl.length}명</p>${pl.length ? '' : '<p class="mute">아직 아무도 없어요.</p>'}${pl.map(([pid, p]) => { const r = o[pid] || '', live = Object.entries(cast()).find(([, u]) => u === p.uid); return `<div class="pl"><div><b>${esc(p.name)}</b><small>${live ? esc(nm(live[0])) + ' 역할을 받음' : '아직 역할 없음'}</small></div><select data-act="gm-assign" data-v="${pid}" aria-label="${esc(p.name)}의 역할"><option value="">역할 없음</option>${GM.scen.roles.map(x => `<option value="${x.id}" ${r === x.id ? 'selected' : ''} ${used.has(x.id) && r !== x.id ? 'disabled' : ''}>${esc(x.name)}</option>`).join('')}</select></div>`; }).join('')}
<div class="stack"><button class="btn" data-act="gm-auto" ${pl.length ? '' : 'disabled'}>이름대로 자동으로 정하기</button><button class="btn pri big" data-act="gm-deploy" ${GM.busy || !pl.length ? 'disabled' : ''}>${GM.busy ? '보내는 중…' : '역할과 책자 보내기'}</button></div></section>`;
  }
  function vRoom(i) {
    return `<section class="card"><label class="tog"><span><b>밤에는 저절로 넘기기</b><small>모두 고르거나 시간이 다 되면 다음으로 넘어가요</small></span><button class="sw ${GM.st.auto ? 'on' : ''}" data-act="gm-automode" aria-pressed="${!!GM.st.auto}" aria-label="밤에는 저절로 넘기기"></button></label></section>
<section class="card stack"><button class="btn" data-act="gm-reset">처음부터 다시 (사람과 배역은 그대로)</button><button class="btn" data-act="gm-resetall">모두 비우기 (사람과 배역까지)</button><button class="btn red" data-act="gm-close">게임 끝내고 방 닫기</button></section>
<section class="card"><p class="k">장면 목록</p><div class="steps">${STEPS.map((s, k) => `<button class="${k === i ? 'on' : k < i ? 'past' : ''}" data-act="gm-jump" data-v="${k}"><i>${k + 1}</i>${esc(sn(s))}</button>`).join('')}</div></section>`;
  }
  function vSecret(i) {
    if (!GM.peek) return `<section class="card"><p class="do">누가 무엇을 했는지 보는 곳이에요. 첫째 날에는 원준 님도 등장인물이니, 쓰러진 다음에 열어 보는 게 재미있어요.</p><button class="btn big" data-act="gm-peek">그래도 보기</button></section>`;
    const d = D(), S = GM.scen, L = [], K = X().sec, no = '없음', N = a => a.map(nm).join(', ') || no;
    if (i > IX.n1b) L.push([K[0], X().st[d.state]], [K[1], d.n1.v.map(nm).join(' → ') || no], [K[2], d.n1.first ? nm(d.n1.first) : no], [K[3], d.n1.caller ? nm(d.n1.caller) : no], [K[4], N(d.n1.passed)], [K[5], N(d.n1.gone)], [K[11], d.yes.map(p => `${nm(p)} → ${nm(S.map.pair[p])}`).join(', ') || no]);
    if (i > IX.lock) L.push([K[6], d.locked ? nm(d.locked) + (d.call ? ` → ${nm(d.call)}` : '') : no]);
    if (i > IX.n2b) L.push([K[7], N(d.n2.burned)], [K[8], N(d.n2.open)]);
    if (i > IX.say) L.push([K[9], N(d.end.tell)], [K[10], S.end[d.end.type].t]);
    return `<section class="card"><p class="k">지금까지 정말로 있었던 일</p>${L.length ? `<dl class="dl">${L.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : '<p class="mute">첫째 밤이 지나면 여기에 적혀요.</p>'}</section>
<section class="card"><p class="k">${esc(X().truth)}</p><ul class="ul">${S.truthCues.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  }
  let q = false, last = '';
  const draw = EB.gmDraw = function () {
    if (q || EB.MODE !== 'gm') return; q = true;
    requestAnimationFrame(() => {
      q = false; const ae = document.activeElement; if (ae && ae.tagName === 'SELECT') return void setTimeout(draw, 700);
      if (EB.PTR.down) { EB.PTR.later = draw; return; }
      const h = view(); if (h === last) return; const keep = ae && ae.tagName === 'INPUT' && ae.name ? [ae.name, ae.value] : null, y = window.scrollY;
      $('#app').innerHTML = `<div class="ph">${h}</div>`; last = h; EB.tick(); if (keep) { const e = document.querySelector(`input[name="${keep[0]}"]`); if (e) { e.value = keep[1]; e.focus(); } } window.scrollTo(0, y);
    });
  };
  EB.H = EB.H || {};
  Object.assign(EB.H, {
    'gm-tab': v => { GM.tab = v; GM.msg = ''; draw(); window.scrollTo(0, 0); }, 'gm-create': create, 'gm-go': v => { wake(); window.scrollTo(0, 0); go(+v); }, 'gm-jump': v => jump(+v),
    'gm-t': v => v === 'toggle' ? timer('toggle') : timer('add', +v), 'gm-ts': v => timer('set', +v), 'gm-reset': () => reset(false), 'gm-resetall': () => reset(true), 'gm-close': close,
    'gm-auto': autoCast, 'gm-deploy': deploy, 'gm-peek': () => { GM.peek = true; draw(); }, 'gm-automode': () => { GM.st.auto = !GM.st.auto; save(); draw(); },
    'gm-replay': () => tx(R(GM.code), g => { if (g.s) g.s.rp = (g.s.rp || 0) + 1; return true; }).catch(() => {}),
    'gm-call': v => { GM.calling = GM.calling === v ? null : v; const w = GM.calling; tx(R(GM.code), g => { if (g.s && g.s.k === 'calls') g.s.who = w; return true; }).catch(() => {}); draw(); }, 'gm-back': v => sendBack(v),
    'gm-wj': v => { const [a, r] = v.split(':'); (GM.st.ans[a] = GM.st.ans[a] || {}).wj = r; save(); draw(); },
    copy: v => { try { navigator.clipboard.writeText(v).then(() => toast('복사했어요.')); } catch (e) {} }
  });
  EB.gmAssign = (pid, r) => { const o = draft(); o[pid] = r; GM.draft = o; draw(); };
  EB.gmForm = async (k, f) => {
    if (k === 'pass') return unlock(String(f.pass.value).trim());
    if (k === 'admin') { const pw = String(f.pw.value || '').trim(); if (!pw) return; GM.adminErr = ''; const fb = EB.fb; try { await fb.fs.setDoc(fb.fs.doc(fb.store, 'admins/' + EB.uid), { key: pw, at: now() }); GM.admin = true; await unlock(LS.get('eb.pass', '')); } catch (e) { GM.adminErr = '비밀번호가 맞지 않아요.'; } draw(); }
  };
  async function unlock(pass) {
    if (!pass) return draw(); GM.busy = true; GM.passErr = ''; draw();
    try { GM.scen = await EB.unlock(pass); if (!GM.scen.map) throw new Error('old'); LS.set('eb.pass', pass); } catch (e) { GM.scen = null; GM.passErr = e && e.message === 'fetch' ? '대본 파일을 불러올 수 없어요.' : '암호가 맞지 않아요.'; LS.del('eb.pass'); }
    GM.busy = false; if (GM.scen) { const h = EB.hash(); if (/^[A-Z0-9]{5}$/.test(h)) GM.code = h; if (GM.code) sub(); } draw();
  }
  EB.gmBoot = async function () {
    document.body.className = 'm-gm'; draw(); const b = await EB.waitBogem();
    if (!b.db) { EB.bootErr = '게임 서버에 연결할 수 없어요. 새로고침해 주세요.'; return draw(); }
    EB.db = b.db; EB.fb = b.fb; EB.uid = b.fb && b.fb.user && b.fb.user.uid;
    try { GM.admin = (await b.fb.fs.getDoc(b.fb.fs.doc(b.fb.store, 'admins/' + EB.uid))).exists(); } catch (e) { GM.admin = false; }
    if (GM.admin) { const p = LS.get('eb.pass', ''); if (p) await unlock(p); } draw();
  };
  EB._derive = derive; EB._scene = scene;
})();
