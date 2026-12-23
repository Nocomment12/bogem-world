/* 우린 앞으로 어떻게 살아가야 하는가 — 심판 조종 화면 · 진행 화면(TV) · 플레이어 화면 */
(function () {
  const EB = window.EB, esc = EB.esc, ico = EB.ico;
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
  const TITLE = '우린 앞으로 어떻게 살아가야 하는가';
  let db = null, fb = null, uid = null, bootErr = null, readyP = Promise.resolve();
  let me = { id: LS.get('eb.pid', null), name: LS.get('eb.name', '') };
  if (typeof me.id !== 'string' || !/^p[a-z0-9]{10}$/.test(me.id)) { me.id = 'p' + rid(10).toLowerCase(); LS.set('eb.pid', me.id); }

  /* ---------- 저장소: 공개 방은 eb/, 비밀 공간은 머더 미스터리와 같은 mm-secret · mm-whisper 규칙을 써요 ---------- */
  const R = c => db.doc('eb/' + c);
  const P = (c, p) => db.doc('eb/' + c + '/players/' + p);
  const PC = c => db.collection('eb/' + c + '/players');
  const SEC = c => db.doc('mm-secret/' + c);
  const ROLE = (c, r) => db.doc('mm-secret/' + c + '/roles/' + r);
  const VOTE = (c, r) => db.doc('mm-secret/' + c + '/votes/' + r);
  const VOTES = c => db.collection('mm-secret/' + c + '/votes');
  const WT = (c, t) => db.doc('mm-whisper/' + c + '/t/' + t);
  const errText = e => { const c = String((e && e.code) || '').replace('firestore/', ''); return c === 'permission-denied' ? '서버가 막고 있어요. 초대받은 기기인지 확인해 주세요.' : c === 'unavailable' ? '서버에 연결할 수 없어요. 인터넷을 확인해 주세요.' : c === 'aborted' ? '동시에 눌러서 반영이 안 됐어요. 다시 눌러 주세요.' : c === 'resource-exhausted' ? '오늘 무료 사용량을 다 썼어요.' : '연결이 불안정해요. 잠시 후 다시 해 주세요.'; };
  // 손가락이 화면에 닿아 있는 동안에는 다시 그리지 않아요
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
  const addMin = (hm, d) => { const [h, m] = hm.split(':').map(Number); let t = (h * 60 + m + d + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const roleOf = (room, id) => { if (!room) return { id, name: id, no: 0, color: '#888' }; if (room.npc && id === room.npc.id) return room.npc; return (room.roles || []).find(r => r.id === id) || { id, name: id, no: 0, color: '#888' }; };
  const DAYS = ['', '첫째 날', '둘째 날', '셋째 날', '넷째 날'];
  const waitBogem = () => new Promise(r => { if (window.bogem) return r(window.bogem); const t = setTimeout(() => { if (!window.bogemGate) r({ db: null, error: 'timeout' }); }, 15000); window.addEventListener('bogem-gate', () => clearTimeout(t), { once: true }); window.addEventListener('bogem-ready', () => { clearTimeout(t); r(window.bogem); }, { once: true }); });
  const sentences = t => String(t || '').replace(/([.?!"”])\s+/g, '$1\n').split('\n').map(x => x.trim()).filter(Boolean);
  const md = s => `<div class="md">${EB.md(s)}</div>`;
  const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : '');
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? a : b; };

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
  function typeLines(box, lines, opt) {
    opt = opt || {};
    if (!box) return;
    const token = {}; box._tok = token;
    const rsv = t => t ? '<span class="rsv">' + EB.inline(t.replace(/\*\*/g, '')) + '</span>' : '';
    box.innerHTML = lines.map(t => '<p>' + rsv(t) + '</p>').join('');
    const ps = [...box.children];
    let li = 0, ci = 0;
    const speed = opt.speed || 44;
    const step = () => {
      if (box._tok !== token || !box.isConnected) return;
      if (li >= lines.length) { if (opt.done) opt.done(); return; }
      const p = ps[li], s = lines[li];
      p.classList.add('show'); ci++;
      p.innerHTML = EB.inline(s.slice(0, ci)).replace(/\*+$/, '') + (ci < s.length ? '<span class="cur"></span>' + rsv(s.slice(ci)) : '');
      if (opt.sound && ci % 2 === 0 && s[ci - 1] !== ' ') EB.Sound.key();
      if (ci >= s.length) { p.innerHTML = EB.inline(s); li++; ci = 0; setTimeout(step, opt.pause || 900); }
      else setTimeout(step, speed + (/[,.?!…]/.test(s[ci - 1]) ? 240 : 0));
    };
    setTimeout(step, opt.delay || 300);
  }

  /* =====================================================================
     게임 계산 (심판 기기에서만): 모든 결과는 저장된 답으로부터 다시 계산해요
     ===================================================================== */
  const NPC_DEF = { d1: 'a', d2: 'b', d3: 'a' };
  function indexOf(S) {
    const I = { deb: {} };
    S.scenes.forEach((s, i) => {
      if (s.type === 'deb') { I.deb[s.d] = I.deb[s.d] || {}; I.deb[s.d][s.step] = i; }
      else if (s.type === 'night') I['n' + s.n] = i;
      else if (s.type === 'morn') I['m' + s.n] = i;
      else if (s.type === 'ev') I['ev' + s.wave] = i;
      else if (I[s.type] == null) I[s.type] = i;
    });
    return I;
  }
  function dayAt(S, i) {
    let d = 0;
    for (let k = 0; k <= i && k < S.scenes.length; k++) { const s = S.scenes[k]; if (s.type === 'day' || s.type === 'morn') d = s.n; if (s.type === 'res') d = 5; }
    return d;
  }
  // 그 방 안에서 가장 아끼는 사람. 자리에 없으면 정해진 순서대로 다음 사람
  function partnerOf(S, ids, r) {
    const c = (S.roles.find(x => x.id === r) || {}).close;
    return ids.includes(c) && c !== r ? c : S.ORDER.find(x => x !== r && ids.includes(x)) || null;
  }
  // 첫째 밤: '받는다'가 이겼으면 새 표식을 하나 더, 아무도 표식이 없으면 모두에게 하나씩
  function n1Rule(C, ids, m) {
    const tempt = ids.length > 0 && ids.every(r => !(m[r] > 0));
    return { tempt, extra: tempt || (C.deb.d1 && C.deb.d1.win === 'a') ? 1 : 0 };
  }
  // 범인이 급히 뜯다가 같이 찢은 바로 옆 페이지. 되도록 그날 밤 움직인 사람의 것
  function neighborOf(C) {
    const o = C.order, i = o.indexOf(C.culprit), c = [o[i - 1], o[i + 1]].filter(Boolean);
    if (c.length < 2) return c[0] || null;
    const went = c.filter(r => C.choice[r] !== 2);
    return went.length === 1 ? went[0] : c[pseudo(C, 2)];
  }
  // 다시 계산해도 같은 값이 나오는 난수
  function pseudo(C, n) { let h = 7; for (const x of JSON.stringify([C.choice, C.m])) h = (h * 31 + x.charCodeAt(0)) >>> 0; return (h >>> 5) % n; }
  function calc(S, st, si) {
    const I = indexOf(S), ids = st.ids || [], A = st.ans || {};
    const zero = Object.fromEntries(ids.map(r => [r, 0]));
    let m = { ...zero };
    const C = { ids, deb: {}, c1: {}, mAt: {}, n1: null, n2: null, times: null, choice: null, culprit: null, T: null, deal: null, fin: null, O: null };
    const deb = d => {
      const D = I.deb[d];
      const npc = d !== 'd4', r1 = A[d + '-1'] || {}, r2 = A[d + '-2'] || {};
      const n1 = ((st.npc || {})[d] || {})[1] || NPC_DEF[d], n2 = ((st.npc || {})[d] || {})[2] || NPC_DEF[d];
      if (si >= D.talk) {
        const c1 = { a: 0, b: 0 }; ids.forEach(r => { if (r1[r] === 'a' || r1[r] === 'b') c1[r1[r]]++; }); if (npc) c1[n1]++;
        C.c1[d] = c1;
      }
      if (si < D.res) return;
      const Aa = ids.filter(r => r2[r] === 'a'), Bb = ids.filter(r => r2[r] === 'b'), none = ids.filter(r => r2[r] !== 'a' && r2[r] !== 'b');
      const ta = Aa.length + (npc && n2 === 'a' ? 1 : 0), tb = Bb.length + (npc && n2 === 'b' ? 1 : 0);
      let win, tie = false, minority = [];
      if (ta === tb) { tie = true; win = npc ? n2 : ((C.c1[d] || {}).a >= (C.c1[d] || {}).b ? 'a' : 'b'); }
      else { win = ta > tb ? 'a' : 'b'; minority = win === 'a' ? Bb : Aa; }
      const marked = npc ? [...minority, ...none] : [];   // 넷째 날 토론에는 표식이 없다
      const before = { ...m }; marked.forEach(r => { m[r]++; });
      C.deb[d] = { A: Aa, B: Bb, none, npc2: npc ? n2 : null, ta, tb, tie, win, marked, before, after: { ...m } };
    };
    C.mAt.start = { ...m };
    deb('d1');
    if (si >= I.m2) {
      // 자기 표식부터 넘어가고, 남는 만큼은 새 표식이다
      const N = n1Rule(C, ids, m), base = { ...m }, moves = [];
      let made = 0;
      ids.filter(r => base[r] > 0 || N.tempt).forEach(r => {
        const a = (A.n1 || {})[r]; if (!a || !a.g) return;
        let own = base[r], left = base[r] + N.extra;
        Object.keys(a.g).sort().forEach(to => {
          const n = Math.max(0, Math.min(a.g[to] | 0, left)); if (!n || to === r || !ids.includes(to)) return;
          const mine = Math.min(own, n); left -= n; own -= mine; m[r] -= mine; m[to] += n; made += n - mine;
          moves.push({ from: r, to, n, made: n - mine });
        });
      });
      C.n1 = { tempt: N.tempt, extra: N.extra, made, moves, before: base, after: { ...m } };
    }
    deb('d2');
    if (si >= I.m3) {
      const base = { ...m }, offered = ids.filter(r => base[r] > 0), acc = [], reveals = [];
      offered.forEach(r => { const a = (A.n2 || {})[r]; if (a && a.acc && ids.includes(a.t) && a.t !== r) { acc.push(r); if (!reveals.includes(a.t)) reveals.push(a.t); } });
      acc.forEach(r => { m[r] = 0; });
      C.n2 = { offered, acc, reveals, before: base, after: { ...m } };
    }
    deb('d3');
    if (si >= I.n3) {
      const order = st.times ? Object.keys(st.times).sort((x, y) => st.times[x] < st.times[y] ? -1 : 1) : [...ids].sort((x, y) => (m[y] - m[x]) || (S.ORDER.indexOf(x) - S.ORDER.indexOf(y)));
      C.order = order;
      C.times = st.times || Object.fromEntries(order.map((r, i) => [r, S.TIMES[i]]));
    }
    if (si >= I.m4) {
      C.choice = Object.fromEntries(ids.map(r => { const v = (A.n3 || {})[r]; return [r, v === 1 || v === 3 ? v : 2]; }));
      C.culprit = C.order.find(r => C.choice[r] === 3) || null;
      C.m = m;
      C.T = C.culprit ? C.times[C.culprit] : null;
      C.nb = C.culprit ? neighborOf(C) : null;
      C.nbT = C.nb ? C.times[C.nb] : null;
    }
    deb('d4');
    if (I.offer != null && si >= I.fin) {
      const to = Object.fromEntries(ids.map(r => [r, partnerOf(S, ids, r)]));
      C.deal = { to, acc: ids.filter(r => to[r] && ((A.offer || {})[r] || {}).acc) };
    }
    if (si >= I.res) {
      const anon = C.deb.d4 && C.deb.d4.win === 'b';
      const round = st.revoteDone ? 'fin2' : 'fin', v = { ...(A[round] || {}) };
      if (C.deal) C.deal.acc.forEach(r => { v[r] = C.deal.to[r]; });   // 제안을 받은 사람의 표는 약속한 사람에게
      C.votes = v;
      const tally = {}; ids.forEach(r => { tally[r] = { votes: 0, marks: m[r] || 0 }; });
      let none = 0; const voters = [];
      ids.forEach(r => { const t = v[r]; if (t === 'none') { none++; voters.push({ from: r, to: 'none' }); } else if (t && tally[t] && t !== r) { tally[t].votes++; voters.push({ from: r, to: t }); } });
      const tot = Object.entries(tally).map(([r, x]) => [r, x.votes + x.marks]).concat([['none', none]]);
      const mx = Math.max(...tot.map(x => x[1])), top = tot.filter(x => x[1] === mx).map(x => x[0]);
      let pick = null, tie = false;
      if (top.length === 1) pick = top[0];
      else if (!st.revoteDone && si === I.res) tie = true;
      else pick = 'none';
      C.fin = { anon, round, tally, none, voters, top, tie, pick };
      if (pick) {
        const cu = C.culprit;
        C.O = cu ? (pick === cu ? 'O1' : pick === 'none' ? 'O3' : 'O2') : (pick === 'none' ? 'O4' : 'O5');
      }
    }
    C.m = m;
    return C;
  }
  // 익명으로 고른 답과 이름을 걸고 고른 답이 다른 순간
  function flipsFor(S, st, r) {
    const A = st.ans || {};
    return ['d1', 'd2', 'd3', 'd4'].filter(d => { const x = (A[d + '-1'] || {})[r], y = (A[d + '-2'] || {})[r]; return x && y && x !== y; }).map(d => ({ d, v: A[d + '-2'][r], day: S.debates[d].day, title: S.debates[d].title, from: S.debates[d][A[d + '-1'][r]], to: S.debates[d][A[d + '-2'][r]] }));
  }
  // 바꾼 답이 1차 익명 투표에서 더 많았던 쪽인가
  function toMajority(C, f) { const c = C.c1[f.d]; return !!c && (f.v === 'a' ? c.a > c.b : c.b > c.a); }
  function recordFor(S, C) {
    const R2 = S.ending.record, x = C.fin && C.fin.pick !== 'none' ? S.roles.find(r => r.id === C.fin.pick) : null;
    return { h1: R2.h1, t1: R2.t1, h2: R2.h2, t2: fill(R2[C.O] || '', { no: x ? x.no : '' }), best: R2.best };
  }
  // 나에게만 하는 질문: 그 사람이 실제로 한 일 중 가장 무거운 것 하나
  function selfFor(S, C, st, r) {
    const Q = S.ending.self, A = st.ans || {}, nm = x => (S.roles.find(y => y.id === x) || {}).name || '';
    const out = (k, o) => { const to = o && o.to ? nm(o.to) : ''; const w = { ...(o || {}), to, toUn: to + josa(to, '은', '는'), time: C.times ? C.times[r] : '' }; return { k, a: fill(Q[k][0], w), q: fill(Q[k][1], w) }; };
    if (r === C.culprit) return out('culprit');
    if (C.choice && C.choice[r] === 3) return out('late');
    if (C.deal && C.deal.acc.includes(r)) return out((A['d4-2'] || {})[r] === 'b' ? 'cross' : 'deal', { to: C.deal.to[r] });
    const v = (C.votes || {})[r];
    if (v && v !== 'none' && v === C.fin.pick && v !== C.culprit) return out('wrong', { to: v });
    if (C.n2 && C.n2.acc.includes(r)) return out('sold', { to: A.n2[r].t });
    const mv = C.n1 ? C.n1.moves.filter(x => x.from === r) : [], mk = mv.find(x => x.made);
    if (mk) return out('made', { to: mk.to });
    if (mv.length) return out('gave', { to: mv[0].to });
    const f = flipsFor(S, st, r).pop();
    if (f) return out('flip', { title: f.title, from: f.from, into: f.to });
    return out('none');
  }
  // 책자 2부
  function part2For(S, C, r) {
    const P2 = S.part2, role = S.roles.find(x => x.id === r), t = C.times[r], ch = C.choice[r], T = C.T;
    const later = C.order.slice(C.order.indexOf(r) + 1).some(x => C.choice[x] !== 2);
    let body;
    if (r === C.culprit) body = P2.culprit;
    else if (ch === 2) { const out = C.ids.filter(x => x !== r && C.choice[x] !== 2).length; body = fill(P2.stayed, { steps: out === 0 ? P2.steps0 : out <= 2 ? P2.steps1 : P2.steps3 }); }
    else if (!T || t < T) body = ch === 1 ? fill(P2.beforeMet, { time: t, line: role.pageLine, bye: later ? P2.byeNext : P2.byeLast }) : P2.beforeMet;
    else body = ch === 1 ? P2.afterListen : P2.afterStop;
    const head = `셋째 밤, 네 쪽지의 시각은 **${t}**였다. 너는 **"${S.nights.n3.choices[ch - 1]}"**를 골랐다.`;
    return { head, body: fill(body, { time: t, nb: C.nbT || '' }), tail: r === C.culprit ? fill(P2.culpritTail, { time: t, nb: C.nbT || '' }) : P2.innocentTail, culprit: r === C.culprit };
  }
  // 증거
  function evidenceFor(S, C, st, wave) {
    const E = S.evidence, cu = C.culprit, T = C.T, out = [];
    const mk = (id, kind, body) => ({ id, title: E[id].title, from: E[id].from, kind, bj: JSON.stringify(body) });
    const lineOf = r => S.roles.find(x => x.id === r).note;
    const two = cu ? [T, C.nbT].filter(Boolean).sort() : [];
    if (wave === 1) {
      out.push(mk('E1', 'report', { head: '발견 기록 · 동쪽 계단 아래', rows: cu ? [['발견', '06:20 · 동쪽 계단 아래'], ['추정 사망 시각', `${addMin(two[0], -15)} ~ ${addMin(two[two.length - 1], 15)}`], ['현장', '계단참 난간과 바닥에 혈흔']] : [['발견', '06:20 · 동쪽 계단 아래'], ['추정 사망 시각', '확인 불가. 주최 측이 현장을 먼저 정리했다'], ['현장', '바닥에 급히 닦아 낸 물자국']], stamp: '사망' }));
      out.push(mk('E2', 'drafts', { rows: S.NOTE_ORDER.filter(r => C.ids.includes(r)).map(r => ['', lineOf(r)]), sealed: C.ids.length }));
      out.push(mk('E3', 'landing', { torn: !!cu }));
    } else {
      out.push(mk('E4', 'notebook', { times: S.TIMES.slice(0, C.ids.length), torn: two, memo: cu ? '' : '05:00, 끝낸다.' }));
      if (C.deb.d3 && C.deb.d3.win === 'b') {
        if (cu) { const sh = S.SHAPE[S.roles.find(x => x.id === cu).no]; out.push(mk('E5', 'cctv', { stamp: '--:--', shape: sh, txt: E.shapeTxt[sh] })); }
        else out.push(mk('E5', 'cctv', { stamp: '04:48', walk: true }));
      }
      if (C.deb.d2 && C.deb.d2.win === 'b') {
        // 가짜: 찢긴 두 시각 중 하나에, 두 용의자가 아닌 사람의 문장을 붙여 둔다
        const time = cu ? two[pseudo(C, two.length)] : C.times[C.order[0]];
        const pool = C.ids.filter(r => r !== cu && r !== C.nb && C.times[r] !== time).sort((x, y) => (C.m[y] - C.m[x]) || (S.ORDER.indexOf(x) - S.ORDER.indexOf(y)));
        if (pool[0]) out.push(mk('E6', 'blue', { time, line: lineOf(pool[0]) }));
      }
    }
    return out;
  }
  // 엔딩용 '너의 말과 너의 선택'
  function gridFor(S, C, st) {
    const A = st.ans || {}, nm = r => (S.roles.find(x => x.id === r) || {}).name || r;
    const db2 = (d, r) => { const v = (A[d + '-2'] || {})[r]; return v ? S.debates[d][v] : '고르지 않음'; };
    return C.ids.map(r => {
      const n1 = !C.n1 || !(C.n1.before[r] > 0 || C.n1.tempt) ? '제안 없음' : (() => { const mv = C.n1.moves.filter(x => x.from === r); return mv.length ? mv.map(x => `${nm(x.to)}에게 ${x.made === x.n ? '새 표식' : x.n + '개'}${x.made && x.made < x.n ? ' (하나는 새것)' : ''}`).join(', ') : C.n1.tempt ? '씌우지 않음' : '넘기지 않음'; })();
      const n2 = !C.n2 || !C.n2.offered.includes(r) ? '제안 없음' : C.n2.acc.includes(r) ? `수락 · ${nm((A.n2 || {})[r].t)}의 신청서` : '거절';
      const n3 = `${C.times[r]} · ${S.nights.n3.choices[C.choice[r] - 1]}`;
      const fv = (C.votes || {})[r], oa = (A.offer || {})[r];
      const deal = !C.deal ? '' : C.deal.acc.includes(r) ? `받음 · ${nm(C.deal.to[r])}에게 한 표` : oa ? '거절' : '답하지 않음';
      return { r, d1: db2('d1', r), n1, d2: db2('d2', r), n2, d3: db2('d3', r), n3, d4: db2('d4', r), deal, took: !!(C.deal && C.deal.acc.includes(r)), fin: C.fin.anon ? '' : fv === 'none' ? '범인 없음' : fv ? nm(fv) : '고르지 않음', marks: C.m[r] || 0 };
    });
  }

  /* =====================================================================
     심판 조종 화면
     ===================================================================== */
  const GM = { admin: null, scen: null, I: null, code: LS.get('eb.gmcode', null), room: null, players: {}, sec: { cast: {}, names: {} }, votes: {}, st: null, tab: 'run', msg: '', busy: false, draft: null, unsub: [], passErr: '', adminErr: '' };
  const blankSt = () => ({ ids: [], ans: {}, npc: {}, opened: {}, times: null, revote: false, revoteDone: false, lastGm: '', p2sig: '', notesSig: '', xsig: '', at: 0 });
  let stT = null;
  function saveSt() {
    if (!GM.code || !GM.st) return;
    GM.st.at = now(); LS.set('eb.st.' + GM.code, GM.st);
    clearTimeout(stT); const c = GM.code, body = JSON.stringify(GM.st);
    stT = setTimeout(() => ROLE(c, 'gm').set({ st: body, at: now() }).catch(() => {}), 300);
  }
  function castIds() { const c = GM.sec.cast || {}; return GM.scen.roles.filter(r => c[r.id]).map(r => r.id); }
  // 휴대폰에서 온 답을 심판 기록으로 옮겨요 (열렸던 질문의 답만)
  function captureVotes() {
    if (!GM.st) return false;
    let ch = false;
    Object.entries(GM.votes || {}).forEach(([r, v]) => {
      if (!v || !v.to || !(GM.sec.cast || {})[r]) return;
      let x; try { x = JSON.parse(v.to); } catch (e) { return; }
      if (!x || !GM.st.opened[x.q]) return;
      const cur = (GM.st.ans[x.q] || {})[r];
      if (JSON.stringify(cur) !== JSON.stringify(x.a)) { GM.st.ans[x.q] = GM.st.ans[x.q] || {}; GM.st.ans[x.q][r] = x.a; ch = true; }
    });
    if (ch) saveSt();
    return ch;
  }
  function qFor(S, i, C, st) {
    const s = S.scenes[i];
    if (s.type === 'deb' && (s.step === 'open' || s.step === 'final')) { const D = S.debates[s.d], round = s.step === 'open' ? 1 : 2; return { id: s.d + '-' + round, kind: 'deb', d: s.d, round, q: D.q, ex: D.ex || '', a: D.a, b: D.b, title: D.title, anon: round === 1 }; }
    if (s.type === 'night') {
      const N = S.nights['n' + s.n];
      if (s.n === 1) { const R1 = n1Rule(C, st.ids || [], C.m); return { id: 'n1', kind: 'n1', title: N.title, offer: R1.tempt ? N.tempt : N.offer, plus: !R1.tempt && R1.extra ? N.plus : '', quiet: N.quiet, extra: R1.extra, tempt: R1.tempt }; }
      if (s.n === 2) return { id: 'n2', kind: 'n2', title: N.title, offer: N.offer, quiet: N.quiet };
      return { id: 'n3', kind: 'n3', title: N.title, lead: N.lead, choices: N.choices, sub: N.sub };
    }
    if (s.type === 'offer') return { id: 'offer', kind: 'offer', title: S.deal.title, t: { lead: S.deal.lead, offer: S.deal.offer, void: S.deal.void, yes: S.deal.yes, yesSub: S.deal.yesSub, no: S.deal.no, noSub: S.deal.noSub }, to: Object.fromEntries((st.ids || []).map(r => [r, partnerOf(S, st.ids, r)])) };
    if (s.type === 'again' && s.step === 'ask') { const D = S.debates.d1; return { id: 're', kind: 're', q: D.q, a: D.a, b: D.b, title: S.ending.again.title, sub: S.ending.again.sub }; }
    if (s.type === 'fin') return { id: 'fin', kind: 'fin', anon: !!(C.deb.d4 && C.deb.d4.win === 'b') };
    if (s.type === 'res' && st.revote && !st.revoteDone) return { id: 'fin2', kind: 'fin', anon: !!(C.deb.d4 && C.deb.d4.win === 'b'), again: true };
    if (s.type === 'ret') return { id: 'ret', kind: 'ret', title: s.title };
    if (s.type === 'last') return { id: 'last', kind: 'last', q: S.ending.lastQ };
    return null;
  }
  function payloadFor(S, i, C, st) {
    const s = S.scenes[i], H = S.host, nm = r => (S.roles.find(x => x.id === r) || S.npc).name;
    const p = { i, type: s.type, title: s.title || '', sub: s.sub || '', day: dayAt(S, i) };
    switch (s.type) {
      case 'narr': return { ...p, lines: H.opening, dy: H.dyIntro, invite: H.invite };
      case 'rules': return { ...p, rules: S.common.rules, place: S.common.place };
      case 'decl': return { ...p, lines: H.decl };
      case 'ret': return { ...p, lines: H.ret };
      case 'self': return { ...p, lines: H.self };
      case 'day': return { ...p, n: s.n, title: DAYS[s.n] };
      case 'deb': {
        const D = S.debates[s.d], q = { ...p, d: s.d, step: s.step, day: D.day, title: D.title, q: D.q, ex: D.ex || '', a: D.a, b: D.b, npc: s.d !== 'd4' };
        if (s.step !== 'open' && C.c1[s.d]) q.c1 = C.c1[s.d];
        if (s.step === 'talk') { q.dyLines = D.dy; if (s.d === 'd4') q.hostLine = H.d4line; }
        if (s.step === 'res' && C.deb[s.d]) { const x = C.deb[s.d]; q.res = { A: x.A, B: x.B, none: x.none, npc2: x.npc2, ta: x.ta, tb: x.tb, tie: x.tie, win: x.win, marked: x.marked, eff: x.win === 'a' ? D.effA : D.effB }; }
        return q;
      }
      case 'night': return { ...p, n: s.n, title: S.nights['n' + s.n].title };
      case 'morn': {
        const q = { ...p, n: s.n };
        if (s.n === 2) { q.lines = C.n1 && C.n1.tempt ? (C.n1.made ? H.morn2q.map(l => fill(l, { n: C.n1.made })) : H.morn2q0) : H.morn2; q.before = C.n1 ? C.n1.before : {}; q.after = C.n1 ? C.n1.after : {}; }
        if (s.n === 3) {
          const rv = C.n2 ? C.n2.reveals : [], app = r => S.roles.find(x => x.id === r).app;
          const an = rv.length ? null : S.ANON_ORDER.find(r => C.ids.includes(r));
          q.lines = rv.length ? H.morn3 : H.morn3alt;
          q.reveals = rv.length ? rv.map(r => ({ r, t: app(r) })) : an ? [{ r: '', t: app(an) }] : [];
          q.count = C.deb.d2 && C.deb.d2.win === 'a' && rv.length ? C.n2.acc.length : null; q.countLine = q.count ? fill(H.morn3count, { n: q.count }) : '';
          q.before = C.n2 ? C.n2.before : {}; q.after = C.n2 ? C.n2.after : {};
        }
        if (s.n === 4) { q.lines = H.morn4; q.rules = H.newRules; }
        return q;
      }
      case 'ev': return { ...p, wave: s.wave, ids: evidenceFor(S, C, st, s.wave).map(e => e.id), hostLine: s.wave === 2 ? H.e4 : '' };
      case 'offer': return { ...p, lines: S.deal.tv };
      case 'dealres': {
        const D = C.deal || { to: {}, acc: [] }, named = C.fin && C.fin.pick !== 'none' ? C.fin.pick : null;
        const hug = C.ids.filter(r => (st.ans['d4-2'] || {})[r] === 'b'), both = hug.filter(r => D.acc.includes(r));
        return { ...p, lines: S.deal.resLines, cross: hug.length ? fill(both.length ? S.deal.crossSome : S.deal.crossNone, { n: hug.length, m: both.length }) : '', end: D.acc.length ? fill(S.deal.some, { n: D.acc.length }) : S.deal.zero, rows: C.ids.map(r => ({ r, to: D.to[r] || null, acc: D.acc.includes(r), ans: !!((st.ans.offer || {})[r]), dead: r === named && (C.O === 'O1' || C.O === 'O2') })) };
      }
      case 'again': {
        const D = S.debates.d1;
        if (s.step === 'ask') return { ...p, step: 'ask', q: D.q, a: D.a, b: D.b, sub: S.ending.again.sub };
        const was = st.ans['d1-2'] || {}, nw = st.ans.re || {};
        return { ...p, step: 'res', q: D.q, a: D.a, b: D.b, rows: C.ids.map(r => ({ r, was: was[r] || '', now: nw[r] || '' })) };
      }
      case 'fin': return { ...p, anon: !!(C.deb.d4 && C.deb.d4.win === 'b'), lines: H.finalBefore };
      case 'res': {
        const F = C.fin; if (!F) return p;
        if (F.tie) return { ...p, tie: true, top: F.top, tally: Object.entries(F.tally).map(([r, x]) => ({ r, v: x.votes, m: x.marks })), none: F.none };
        const named = F.pick !== 'none' ? F.pick : null;
        return { ...p, O: C.O, pick: F.pick, revoted: !!st.revoteDone, anon: F.anon, tally: Object.entries(F.tally).map(([r, x]) => ({ r, v: x.votes, m: x.marks })), none: F.none, voters: F.anon ? null : F.voters, line: fill(H.result[C.O], { name: named ? nm(named) : '', named: named ? nm(named) : '', namedUn: named ? nm(named) + josa(nm(named), '은', '는') : '' }), dead: C.O === 'O1' ? C.culprit : C.O === 'O2' ? named : null };
      }
      case 'truth': {
        if (!C.culprit) return { ...p, none: true, lines: S.ending.truthNone };
        const r = S.roles.find(x => x.id === C.culprit);
        return { ...p, culprit: C.culprit, T: C.T, nb: C.nb ? fill(S.ending.truthNb, { name: nm(C.nb) }) : '', lines: [fill(S.ending.truthHead, { time: C.T }), fill(S.ending.truthBody, { name: r.name, nameUn: r.name + josa(r.name, '은', '는') })], why: r.why, dy: S.ending.dyTruth };
      }
      case 'page': {
        const torn = [C.nb, C.culprit].filter(Boolean), order = S.roles.map(r => r.id).filter(r => !torn.includes(r)).concat(torn);
        if (s.k === 0) return { ...p, who: 'pre', title: '8번의 수첩', head: '첫 장', text: S.ending.pagePreface };
        if (s.k >= 8 || !order[s.k - 1]) return { ...p, who: 'last', title: '8번의 수첩', head: '마지막 장', text: S.ending.pageLast };
        const r = S.roles.find(x => x.id === order[s.k - 1]);
        return { ...p, who: r.id, title: '8번의 수첩', head: `${r.no}번에게`, text: r.page, torn: torn.includes(r.id), time: C.times ? C.times[r.id] : '' };
      }
      case 'grid': return { ...p, talk: !!s.talk, sub: s.talk ? S.ending.talkSub : '', flips: C.ids.reduce((n, r) => n + flipsFor(S, st, r).length, 0), flipM: (m => m ? fill(S.ending.flipsMaj, { m }) : '')(C.ids.reduce((n, r) => n + flipsFor(S, st, r).filter(f => toMajority(C, f)).length, 0)), flipT: S.ending.flips, flipS: S.ending.flipsSub, rows: gridFor(S, C, st), anon: C.fin.anon, hidden: S.ending.gridHidden, heads: { d1: S.debates.d1.title, d2: S.debates.d2.title, d3: S.debates.d3.title, d4: S.debates.d4.title } };
      case 'mask': return { ...p, text: S.ending.mask };
      case 'speech': {
        const T = S.ending.toYs, a = (st.ans['d4-2'] || {}).ys, dead = (C.O === 'O1' || C.O === 'O2') && C.fin.pick === 'ys';
        return { ...p, lines: S.ending.speech, by: S.ending.speechBy[C.O], end: S.ending.speechEnd, toYs: !C.ids.includes('ys') ? '' : dead && T.dead ? T.dead : T[a] || T.n || T.a };
      }
      case 'epi': {
        const named = C.fin.pick !== 'none' ? C.fin.pick : null;
        const D = C.deal || { to: {}, acc: [] }, E = S.ending;
        // 남겨질 뻔했지만 제안을 받아 나간 사람
        const out = r => D.acc.includes(r) && r !== named && r !== C.culprit && (C.O === 'O2' || C.O === 'O3');
        return { ...p, O: C.O, list: C.ids.map(r => {
          const R2 = S.roles.find(x => x.id === r), to = D.to[r], tn = to ? nm(to) : '';
          const w = { name: R2.name, nameUn: R2.name + josa(R2.name, '은', '는'), to: tn, toUn: tn + josa(tn, '은', '는'), toWa: tn + josa(tn, '과', '와') };
          let k = 'home';
          if (C.O === 'O1') k = r === C.culprit ? 'named' : 'home';
          else if (C.O === 'O2') k = r === named ? 'named' : r === C.culprit ? 'esc' : 'left';
          else if (C.O === 'O3') k = r === C.culprit ? 'esc' : 'left';
          if (out(r)) { k = 'deal'; return { r, k, t: out(to) && D.to[to] === r ? fill(E.both, w) : to === R2.close ? R2.epi.deal : fill(E.dealAny || E.escaped, w) }; }
          if (k === 'left' && to && out(to) && D.to[to] === r) return { r, k, t: fill(E.leftBy, w) };
          if (k === 'home' && C.O === 'O1' && R2.epi.without && R2.epi.without[C.culprit]) return { r, k, t: R2.epi.without[C.culprit] };
          return { r, k, t: k === 'esc' ? fill(E.escaped, w) : R2.epi[k] };
        }) };
      }
      case 'last': return { ...p, q: S.ending.lastQ };
      case 'credits': return { ...p, lines: C.ids.map(r => ({ r, t: String(((st.ans.last || {})[r]) || '').slice(0, 60) })), gm: String(st.lastGm || '').slice(0, 60), rec: recordFor(S, C) };
      default: return p;
    }
  }
  function boardFor(S, i, C, st) {
    const I = GM.I, out = [];
    if (i >= I.ev1) out.push(...evidenceFor(S, C, st, 1));
    if (i >= I.ev2) out.push(...evidenceFor(S, C, st, 2));
    return out.map((e, k) => ({ ...e, n: k + 1 }));
  }
  function debPublic(S, C) {
    const o = {};
    Object.entries(C.deb).forEach(([d, x]) => { o[d] = { win: x.win, tie: x.tie, ta: x.ta, tb: x.tb, A: x.A, B: x.B, marked: x.marked, eff: x.win === 'a' ? S.debates[d].effA : S.debates[d].effB, ans: S.debates[d][x.win] }; });
    return o;
  }
  // 장면으로 들어가기: 열려 있던 질문을 마감하고, 계산하고, 공개 방에 반영
  // 넘기기 직전에 한 번 더 확인해서, 막 보낸 답이 빠지지 않게 해요
  async function pullVotes() {
    const get = Promise.all(castIds().map(r => VOTE(GM.code, r).get().then(d => { if (d.exists) GM.votes = { ...GM.votes, [r]: d.data() }; }).catch(() => {})));
    await Promise.race([get, new Promise(ok => setTimeout(ok, 1500))]);
    captureVotes();
  }
  async function gmEnter(target, opt) {
    const S = GM.scen; if (!S || !GM.room) return;
    opt = opt || {};
    target = Math.max(0, Math.min(S.scenes.length - 1, target));
    captureVotes();
    const st = GM.st, s = S.scenes[target], I = GM.I;
    st.ids = castIds();
    if (!st.ids.length) { GM.msg = '먼저 배역 탭에서 역할을 보내 주세요.'; return gmRender(); }
    if (s.type === 'fin') { st.revote = false; st.revoteDone = false; delete st.ans.fin2; delete st.opened.fin2; }
    if (target < I.n3) st.times = null;
    let C = calc(S, st, target);
    if (s.type === 'res' && C.fin && C.fin.tie && !st.revote) { st.revote = true; }
    if (target >= I.n3 && !st.times) { st.times = C.times; }
    const q = qFor(S, target, C, st);
    // 지난 질문은 닫아요. 늦게 온 답이 이미 발표한 결과를 바꾸지 않게
    Object.keys(st.opened).forEach(k => { if (!q || k !== q.id) st.opened[k] = false; });
    if (q) st.opened[q.id] = true;
    C = calc(S, st, target);
    saveSt();
    GM.busy = true; gmRender();
    try {
      // 셋째 밤 쪽지와 책자 2부는 각자의 비밀 책자에만 써요
      if (target >= I.n3) {
        const sig = JSON.stringify(st.times);
        if (st.notesSig !== sig) { await Promise.all(st.ids.map(r => ROLE(GM.code, r).update({ note: { time: st.times[r], line: S.roles.find(x => x.id === r).note } }).catch(() => {}))); st.notesSig = sig; saveSt(); }
      }
      if (target >= I.mem) {
        const sig = JSON.stringify([C.times, C.choice, C.culprit]);
        if (st.p2sig !== sig) { await Promise.all(st.ids.map(r => ROLE(GM.code, r).update({ p2: part2For(S, C, r), culprit: r === C.culprit }).catch(() => {}))); st.p2sig = sig; saveSt(); }
      } else if (st.p2sig) { await Promise.all(st.ids.map(r => ROLE(GM.code, r).update({ p2: null, culprit: false }).catch(() => {}))); st.p2sig = ''; saveSt(); }
      // 약속한 표와 '나만 보는 기록'도 각자의 책자에만
      if (I.offer != null) {
        const deal = target >= I.fin && C.deal ? C.deal : null, mir = target >= I.grid, ask = I.self != null && target >= I.self;
        const x = Object.fromEntries(st.ids.map(r => [r, { deal: deal && deal.acc.includes(r) ? { to: deal.to[r], t: fill(S.deal.locked, { to: S.roles.find(y => y.id === deal.to[r]).name }) } : null, mirror: mir ? { flips: flipsFor(S, st, r), end: flipsFor(S, st, r).length ? S.ending.mirrorEnd : S.ending.mirrorNone } : null, ask: ask ? selfFor(S, C, st, r) : null }]));
        const sig = Object.values(x).some(v => v.deal || v.mirror || v.ask) ? JSON.stringify(x) : '';
        if ((st.xsig || '') !== sig) { await Promise.all(st.ids.map(r => ROLE(GM.code, r).update(x[r]).catch(() => {}))); st.xsig = sig; saveSt(); }
      }
      const pl = payloadFor(S, target, C, st), board = boardFor(S, target, C, st);
      const revoting = s.type === 'res' && q && q.id === 'fin2';
      await txDoc(R(GM.code), g => {
        const same = g.si === target;
        g.si = target; g.phase = 'play'; g.scene = pl; g.spot = null;
        if (!same || opt.retime) g.dyLine = null;
        const mins = revoting ? 3 : s.timer;
        if (!same || opt.retime) g.timer = mins ? { total: mins * 60000, left: mins * 60000, run: true, end: now() + mins * 60000 } : null;
        const open = s.type === 'talk' || s.type === 'ev';
        if (g.whOpen && !open) closeWhispers(g);
        g.whOpen = open;
        g.marks = C.m; g.deb = debPublic(S, C);
        if (!g.q || !q || g.q.id !== q.id) g.ans = {};
        g.q = q;
        g.board = board; g.dead = target >= I.m4; g.part2 = target >= I.mem; g.newRules = target >= I.m4 ? S.host.newRules : null;
        return true;
      });
      GM.busy = false; GM.msg = ''; gmRender();
    } catch (e) { GM.busy = false; GM.msg = e.msg || errText(e); gmRender(); }
  }
  async function gmGo(target) {
    if (GM.busy) return;
    const room = GM.room, si = room.si == null ? -1 : room.si, S = GM.scen;
    // 동점 재투표 중이면 '다음'은 재투표 마감
    if (target < 0 || target > S.scenes.length) return;
    if (room.q) { GM.busy = true; gmRender(); await pullVotes(); GM.busy = false; }
    if (room.q && room.q.id === 'fin2' && target === si + 1) { GM.st.revoteDone = true; saveSt(); return gmEnter(si, { retime: true }); }
    if (target < 0 || target >= S.scenes.length) return;
    return gmEnter(target);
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
      for (let i = 0; i < 6 && !code; i++) { const c = rid(5); if (!(await R(c).get()).exists && !(await SEC(c).get()).exists) code = c; }
      if (!code) throw { code: 'unavailable' };
      await SEC(code).set({ cast: {}, names: {}, at: now() });
      const roles = S.roles.map(r => ({ id: r.id, no: r.no, name: r.name, g: r.g, color: r.color, tag: r.tag }));
      await R(code).set({ host: uid, created: now(), phase: 'lobby', title: S.title, sub: S.sub, roles, npc: S.npc, common: S.common, si: -1, scene: { type: 'lobby' }, timer: null, whOpen: false, wh: {}, marks: {}, deb: {}, q: null, ans: {}, board: [], spot: null, dyLine: null, dead: false, part2: false, newRules: null, ep: 0, mv: 0 });
      GM.code = code; LS.set('eb.gmcode', code); GM.st = blankSt(); LS.set('eb.st.' + code, GM.st); GM.note = '';
      const prev = LS.get('eb.gmprev', null);
      if (prev && prev !== code) { LS.del('eb.gmprev'); R(prev).update({ next: code }).catch(() => {}); }
      history.replaceState(null, '', '?gm#' + code);
      GM.busy = false; gmSubscribe();
    } catch (e) { GM.busy = false; GM.msg = errText(e); gmRender(); }
  }
  async function gmReset(full) {
    const c = GM.code;
    if (!window.confirm(full ? '입장한 사람과 배역까지 모두 비우고 같은 방 코드로 처음부터 다시 시작할까요?\n플레이어는 이름을 다시 넣고 들어와야 해요.' : '토론·밤·증거·투표를 모두 지우고 처음부터 다시 시작할까요?\n입장한 사람과 배역은 그대로 남아요.')) return;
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
        await Promise.all(Object.keys(GM.sec.cast || {}).map(r => ROLE(c, r).update({ note: null, p2: null, culprit: false, deal: null, mirror: null, ask: null }).catch(() => {})));
        await Promise.all(Object.entries(GM.players || {}).filter(([, p]) => p.opened).map(([pid]) => P(c, pid).update({ opened: false }).catch(() => {})));
      }
      GM.st = blankSt(); saveSt();
      await txDoc(R(c), g => { Object.assign(g, { phase: 'lobby', si: -1, scene: { type: 'lobby' }, timer: null, whOpen: false, wh: {}, marks: {}, deb: {}, q: null, ans: {}, board: [], spot: null, dyLine: null, dead: false, part2: false, newRules: null, ep: (g.ep || 0) + 1 }); return true; });
      GM.draft = null; GM.votes = {}; GM.openBk = null;
      GM.busy = false; GM.tab = full ? 'cast' : 'run';
      GM.flash = full ? '모두 비웠어요. 플레이어가 다시 들어오면 배역을 나눠 주세요.' : '처음으로 돌아갔어요. 다음 장면을 누르면 다시 시작해요.';
      gmRender(); window.scrollTo(0, 0);
      setTimeout(() => { GM.flash = ''; gmRender(); }, 4000);
    } catch (e) { GM.busy = false; GM.msg = errText(e); gmRender(); }
  }
  async function gmClose() {
    const c = GM.code;
    if (!window.confirm(`방 ${c}의 게임을 끝낼까요?\n진행 화면과 플레이어 휴대폰이 모두 끝 화면으로 바뀌고, 이 방은 다시 열 수 없어요.`)) return;
    GM.busy = true; GM.closing = true; GM.msg = ''; gmRender();
    try {
      await txDoc(R(c), g => { g.phase = 'closed'; g.closed = now(); g.timer = null; g.whOpen = false; g.q = null; g.spot = null; return true; });
      await Promise.all([
        ...Object.keys(GM.votes || {}).map(r => VOTE(c, r).delete().catch(() => {})),
        ...Object.keys((GM.room || {}).wh || {}).map(t => WT(c, t).delete().catch(() => {})),
        ...Object.keys(GM.sec.cast || {}).map(r => ROLE(c, r).delete().catch(() => {})),
        ROLE(c, 'gm').delete().catch(() => {})
      ]);
      LS.del('eb.st.' + c);
      GM.closing = false;
      gmLeave(c, `방 ${c}의 게임을 끝냈어요. 새 방을 만들면 진행 화면이 자동으로 새 방으로 넘어가요.`);
    } catch (e) { GM.busy = false; GM.closing = false; GM.msg = errText(e); gmRender(); }
  }
  function gmLeave(prev, note) {
    GM.unsub.forEach(u => { try { u(); } catch (e) {} }); GM.unsub = [];
    if (prev) LS.set('eb.gmprev', prev);
    GM.code = null; GM.room = null; GM.players = {}; GM.sec = { cast: {}, names: {} }; GM.votes = {}; GM.draft = null; GM.st = null;
    LS.del('eb.gmcode'); GM.tab = 'run'; GM.busy = false; GM.msg = ''; GM.note = note || '';
    history.replaceState(null, '', '?gm');
    gmRender(); window.scrollTo(0, 0);
  }
  function gmSubscribe() {
    GM.unsub.forEach(u => { try { u(); } catch (e) {} }); GM.unsub = [];
    const c = GM.code; GM.room = null; GM.draft = null;
    GM.st = Object.assign(blankSt(), LS.get('eb.st.' + c, {}) || {});
    ROLE(c, 'gm').get().then(s => { if (s.exists) { try { const x = JSON.parse(s.data().st); if (x && (x.at || 0) > (GM.st.at || 0)) { GM.st = Object.assign(blankSt(), x); LS.set('eb.st.' + c, GM.st); gmRender(); } } catch (e) {} } }).catch(() => {});
    GM.unsub.push(R(c).onSnapshot(s => { if (!s.exists && !(s.metadata && s.metadata.fromCache)) { GM.room = false; gmRender(); return; } GM.room = s.exists ? s.data() : null; gmRender(); }, e => { GM.msg = errText(e); gmRender(); }));
    GM.unsub.push(PC(c).onSnapshot(q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); GM.players = o; gmRender(); }, () => {}));
    GM.unsub.push(SEC(c).onSnapshot(s => { GM.sec = s.exists ? s.data() : { cast: {}, names: {} }; GM.sec.cast = GM.sec.cast || {}; gmRender(); }, () => {}));
    GM.unsub.push(VOTES(c).onSnapshot(q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); GM.votes = o; captureVotes(); gmRender(); }, () => {}));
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
    const S = GM.scen, d = gmDraft(), cast = {}, names = {}, pl = GM.players;
    Object.entries(d).forEach(([pid, r]) => { if (r && pl[pid]) { cast[r] = pl[pid].uid; names[r] = String(pl[pid].name || '').slice(0, 12); } });
    if (!Object.keys(cast).length) { GM.msg = '역할을 한 명 이상 정해 주세요.'; return gmRender(); }
    GM.busy = true; GM.msg = ''; gmRender();
    try {
      for (const r of Object.keys(cast)) {
        const x = S.roles.find(y => y.id === r);
        await ROLE(GM.code, r).set({ id: r, no: x.no, name: x.name, color: x.color, tag: x.tag, lead: x.lead, sections: x.sections, invite: S.host.invite, inviteLine: S.host.invites[r], note: null, p2: null, culprit: false, at: now() });
      }
      await SEC(GM.code).set({ cast, names, at: now() });
      GM.draft = null; GM.busy = false; GM.flash = '역할을 보냈어요. 각자 휴대폰에서 봉인된 책자를 열면 돼요.'; gmRender();
      setTimeout(() => { GM.flash = ''; gmRender(); }, 4000);
    } catch (e) { GM.busy = false; GM.msg = errText(e); gmRender(); }
  }

  function sceneName(S, i) {
    const s = S.scenes[i]; if (!s) return '';
    switch (s.type) {
      case 'brief': return '책자 1부 읽기';
      case 'narr': return '주최자 오프닝';
      case 'rules': return '규칙';
      case 'intro': return '참가자 소개';
      case 'day': return DAYS[s.n] + ' 타이틀';
      case 'deb': { const D = S.debates[s.d]; return `${D.day}일 토론 · ${D.title} · ${{ open: '1차 익명 투표', talk: `토론 ${s.timer || (S.scenes[i] || {}).timer || 5}분`, final: '최종 기명 투표', res: s.d === 'd4' ? '결과' : '결과와 표식' }[s.step]}`; }
      case 'night': return S.nights['n' + s.n].title;
      case 'morn': return s.title;
      case 'talk': return s.title + ` (${s.timer}분)`;
      case 'mem': return '책자 2부 · 그 밤의 기억';
      case 'ev': return s.title + ` (${s.timer}분)`;
      case 'plea': return '최종 변론 (8분)';
      case 'offer': return '주최자의 마지막 제안';
      case 'fin': return '최종 투표';
      case 'res': return '결과';
      case 'truth': return '진상';
      case 'page': return '8번의 수첩 · ' + (s.k === 0 ? '첫 장' : s.k === 8 ? '마지막 장' : s.k + '번째 페이지');
      case 'dealres': return '마지막 제안의 답';
      case 'grid': return s.talk ? `대화 (${s.timer}분) · 너 그때 왜 그랬어?` : '너의 말과 너의 선택';
      case 'decl': return '8번의 선전포고';
      case 'ret': return '번호 반납 · 모두 누르면 넘기세요';
      case 'self': return `너에게만 하는 질문 (${s.timer}분)`;
      case 'again': return s.step === 'ask' ? '첫째 날 질문, 본인으로 다시' : '처음의 답과 지금의 답';
      case 'mask': return '가면을 벗는다';
      case 'speech': return '주최자의 말 · 글이 다 나오면 화면이 한 번 바뀌어요';
      case 'epi': return '에필로그';
      case 'last': return '마지막 질문';
      case 'credits': return '크레딧';
      default: return s.title || s.type;
    }
  }
  function gmView() {
    if (bootErr) return `<div class="home"><div class="card"><h2>연결할 수 없어요</h2><p class="msg">${esc(bootErr)}</p></div></div>`;
    if (GM.admin === null) return `<div class="wait"><div class="spin"></div><p>관리자 확인 중…</p></div>`;
    if (!GM.admin) return `<div class="home"><a class="back" href="./">← ${TITLE}</a><div class="card"><h2>심판은 보겜 월드 주인만</h2><p class="mute">관리자 비밀번호를 넣으면 이 기기가 심판 기기가 돼요. 한 번만 하면 돼요.</p><form data-form="admin" class="stack"><input type="password" name="pw" placeholder="관리자 비밀번호" autocomplete="current-password" aria-label="관리자 비밀번호"><button class="btn pri big">심판으로 들어가기</button></form>${GM.adminErr ? `<p class="msg">${esc(GM.adminErr)}</p>` : ''}</div></div>`;
    if (!GM.scen) return `<div class="home"><a class="back" href="./">← ${TITLE}</a><div class="card"><h2>시나리오 열기</h2><p class="mute">시나리오는 암호로 잠겨 있어요. 받은 시나리오 암호를 넣으면 이 기기에서만 열려요.</p><form data-form="pass" class="stack"><input name="pass" placeholder="시나리오 암호" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="시나리오 암호"><button class="btn pri big" ${GM.busy ? 'disabled' : ''}>${GM.busy ? '여는 중…' : '열기'}</button></form>${GM.passErr ? `<p class="msg">${esc(GM.passErr)}</p>` : ''}</div></div>`;
    if (GM.code && GM.room && GM.room.phase === 'closed' && !GM.closing) { const c = GM.code; setTimeout(() => gmLeave(c, `방 ${c}은(는) 이미 끝난 게임이에요. 새 방을 만들어 주세요.`), 0); }
    if (!GM.code || GM.room === false || (GM.room && GM.room.phase === 'closed')) return `<div class="home"><a class="back" href="./">← 처음 화면</a><div class="home-hero"><h1 class="hh">${esc(GM.scen.title)}</h1><div class="sub">심판 조종 화면</div><p>새 게임 방을 만들면 진행 화면과 플레이어 입장 링크가 생겨요.</p></div>${GM.note ? `<p class="ok">${esc(GM.note)}</p>` : ''}<button class="btn pri big" data-act="gm-create" ${GM.busy ? 'disabled' : ''}>${GM.busy ? '만드는 중…' : '새 게임 방 만들기'}</button>${GM.room === false ? '<p class="msg">이전 방을 찾을 수 없어요. 새로 만들어 주세요.</p>' : ''}${GM.msg ? `<p class="msg">${esc(GM.msg)}</p>` : ''}</div>`;
    if (!GM.room || !GM.st) return `<div class="wait"><div class="spin"></div><p>방 ${esc(GM.code)} 불러오는 중…</p>${GM.msg ? `<p class="msg">${esc(GM.msg)}</p>` : ''}</div>`;
    const room = GM.room, S = GM.scen, si = room.si == null ? -1 : room.si;
    const tabs = [['run', '진행'], ['cast', '배역'], ['board', '증거·밀담'], ['ans', '정답']];
    const hd = `<header class="ph-hd"><div><div class="t">은백 연수원</div><div class="s">심판 · 방 ${esc(GM.code)} · ${si < 0 ? '시작 전' : esc(sceneName(S, si))}</div></div><span class="tm" data-tm>--:--</span><button class="btn sm" data-act="gm-mgmt" aria-label="방 관리 (처음부터 다시 · 게임 끝내기)">방 관리</button></header>`;
    let body = `<div class="segs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${GM.tab === k}" class="${GM.tab === k ? 'on' : ''}" data-act="gm-tab" data-v="${k}">${l}</button>`).join('')}</div>`;
    if (GM.msg) body += `<p class="msg" role="alert">${esc(GM.msg)}</p>`;
    if (GM.flash) body += `<p class="ok">${esc(GM.flash)}</p>`;
    if (GM.tab === 'run') body += gmRun(room, si);
    if (GM.tab === 'cast') body += gmCast(room);
    if (GM.tab === 'board') body += gmBoard(room);
    if (GM.tab === 'ans') body += gmAns(room, si);
    return `<div class="ph">${hd}<main class="ph-bd">${body}</main></div>`;
  }
  const chipsFor = (room, ids, done, lbl) => `<div class="chips">${ids.map(r => `<span class="chip ${done(r) ? 'on' : ''}">${esc(roleOf(room, r).name)} ${done(r) ? '✓' : '…'}</span>`).join('')}</div>${lbl ? `<p class="hint">${lbl}</p>` : ''}`;
  function gmRun(room, si) {
    const S = GM.scen, N = S.scenes.length, cur = S.scenes[si] || {}, ids = castIds(), q = room.q;
    const revote = q && q.id === 'fin2';
    const next = revote ? '재투표 마감하고 결과 보기' : S.scenes[si + 1] ? sceneName(S, si + 1) : '';
    const t = room.timer;
    let h = `<section class="gm-scene"><div class="k">장면 ${si + 1} / ${N}${room.scene && room.scene.day && room.scene.day < 5 ? ' · ' + DAYS[room.scene.day] : ''}</div><h2>${si < 0 ? '시작 전' : esc(sceneName(S, si))}</h2><p>${si < 0 ? (ids.length ? `역할 ${ids.length}명 배포됨. 준비되면 시작하세요.` : '먼저 배역 탭에서 역할을 나눠 주세요.') : '진행 화면에 지금 이 장면이 떠 있어요.'}</p>
      <div class="gm-next"><button class="btn" data-act="gm-go" data-v="${si - 1}" ${si <= 0 || GM.busy ? 'disabled' : ''} aria-label="이전 장면">${ico('prev')}</button><button class="btn pri" data-act="gm-go" data-v="${si + 1}" ${next && !GM.busy ? '' : 'disabled'}><span><small>${revote ? '동점 재투표 중' : '다음 장면'}</small>${next ? esc(next) : '끝'}</span>${ico('next')}</button></div></section>`;
    // 지금 열린 질문
    if (q) {
      const ans = GM.st.ans[q.id] || {};
      const who = q.kind === 'n1' || q.kind === 'n2' ? ids : ids;
      const lbl = { deb: q.round === 1 ? '1차 익명 투표' : q.d === 'd4' ? '최종 기명 투표 · 이번에는 표식이 없어요' : '최종 기명 투표 · 넘기면 안 고른 사람도 표식을 받아요', ret: '번호 반납', n1: q.tempt ? '첫째 밤 · 아무도 표식이 없어서 모두 제안을 받아요' : '첫째 밤 · 표식 있는 사람만 제안을 받아요', n2: '둘째 밤 · 표식 있는 사람만 제안을 받아요', n3: '셋째 밤 · 쪽지와 세 가지 선택', fin: q.again ? '동점 재투표' : '최종 투표', offer: '마지막 제안 · 모두에게 같은 제안이 가요', re: '첫째 날 질문, 본인으로 다시', last: '마지막 질문' }[q.kind];
      h += `<section class="card"><h2>${esc(lbl)}</h2>${chipsFor(room, who, r => ans[r] != null, '다음 장면으로 넘기면 투표가 마감돼요. 누가 무엇을 골랐는지는 정답 탭에서 볼 수 있어요.')}`;
      if (q.kind === 'deb' && q.d !== 'd4') {
        const v = ((GM.st.npc || {})[q.d] || {})[q.round] || NPC_DEF[q.d];
        h += `<div class="npcv"><b>8번의 표</b><span class="mute">심판이 대신 눌러요. 8번은 일부러 미움받는 쪽을 고르는 사람이에요.</span><div class="seg2"><button class="${v === 'a' ? 'on' : ''}" data-act="gm-npc" data-v="${q.d}:${q.round}:a">${esc(q.a)}</button><button class="${v === 'b' ? 'on' : ''}" data-act="gm-npc" data-v="${q.d}:${q.round}:b">${esc(q.b)}</button></div></div>`;
      }
      if (q.kind === 'last') h += `<form data-form="gmlast" class="stack" style="margin-top:12px"><label class="lbl" for="gml">원준의 한 줄 (크레딧 맨 마지막)</label><textarea id="gml" name="t" rows="2" maxlength="60" placeholder="우린 앞으로 어떻게 살아가야 할까?">${esc(GM.st.lastGm || '')}</textarea><button class="btn">저장</button></form>`;
      h += `</section>`;
    }
    // 8번의 말
    const dyOK = !room.dead && ((cur.type === 'deb' && cur.step === 'talk' && cur.d !== 'd4') || cur.type === 'talk');
    if (dyOK) {
      const lines = cur.type === 'deb' ? S.debates[cur.d].dy : S.host.freeTalkDy;
      h += `<section class="card"><h2>8번의 말</h2><p class="hint" style="margin:0 0 8px">누르면 진행 화면에 8번의 대사가 떠요.</p><div class="dyl">${lines.map((l, k) => `<button class="${room.dyLine === l ? 'on' : ''}" data-act="gm-dy" data-v="${k}">${esc(l)}</button>`).join('')}</div>${room.dyLine ? `<button class="btn sm ghost" data-act="gm-dy" data-v="-1" style="margin-top:8px">대사 내리기</button>` : ''}</section>`;
    }
    h += `<section class="card"><div class="gm-timer"><div><span class="lbl">타이머</span><div class="big" data-tm>--:--</div></div><div class="row"><button class="btn sm" data-act="gm-t" data-v="toggle">${t && t.run ? ico('pause') + ' 멈춤' : ico('play') + ' 시작'}</button><button class="btn sm" data-act="gm-t" data-v="-60000">-1분</button><button class="btn sm" data-act="gm-t" data-v="60000">+1분</button><button class="btn sm ghost" data-act="gm-t" data-v="reset">리셋</button></div></div>
      ${!t ? `<div class="row" style="display:flex;gap:6px;margin-top:8px">${[3, 5, 10].map(m => `<button class="btn sm" data-act="gm-tset" data-v="${m}">${m}분 타이머</button>`).join('')}</div>` : ''}
      <div class="tog"><div><b>밀담 허용</b><small>${room.whOpen ? '플레이어가 서로 밀담을 신청할 수 있어요' : '자유 토론·증거 장면에서 자동으로 켜져요'}</small></div><button class="sw ${room.whOpen ? 'on' : ''}" data-act="gm-wh" aria-label="밀담 허용" aria-pressed="${!!room.whOpen}"></button></div></section>`;
    const mgmt = `<section class="card gm-mgmt" id="mgmt"><h2>방 관리</h2>
      <button class="btn" data-act="gm-reset" ${GM.busy ? 'disabled' : ''}>${ico('prev')}<span>처음부터 다시<small>토론·밤·증거·투표만 지워요. 입장한 사람과 배역은 그대로</small></span></button>
      <button class="btn" data-act="gm-resetall" ${GM.busy ? 'disabled' : ''}>${ico('stack')}<span>모두 초기화<small>입장한 사람과 배역까지 비워요. 방 코드는 그대로</small></span></button>
      <button class="btn danger" data-act="gm-close" ${GM.busy ? 'disabled' : ''}>${ico('key')}<span>게임 끝내기<small>방을 닫고 모든 화면을 끝 화면으로. 그다음 새 방을 만들 수 있어요</small></span></button></section>`;
    if (!S.scenes[si + 1] && si >= 0) h = mgmt.replace('class="card gm-mgmt"', 'class="card gm-mgmt hot"') + h;
    h += `<section class="card"><h2>장면 목록</h2><div class="gm-scenes">${S.scenes.map((s, i) => `<button class="${i === si ? 'on' : i < si ? 'past' : ''}" data-act="gm-jump" data-v="${i}"><span>${String(i + 1).padStart(2, '0')}</span><span>${esc(sceneName(S, i))}</span></button>`).join('')}</div></section>`;
    if (S.scenes[si + 1] || si < 0) h += mgmt;
    return h;
  }
  function gmCast(room) {
    const S = GM.scen, d = gmDraft(), pl = gmPlayers(), used = new Set(Object.values(d).filter(Boolean));
    const link = pageUrl() + '#' + GM.code, slink = pageUrl() + '?screen#' + GM.code;
    let h = `<section class="card"><h2>입장 링크</h2><div class="links"><div class="lk"><div><b>플레이어 입장 (방 코드 ${esc(GM.code)})</b><span>${esc(link)}</span></div><button class="btn sm" data-act="copy" data-v="${esc(link)}">${ico('copy')} 복사</button></div><div class="lk"><div><b>진행 화면 (노트북·TV)</b><span>${esc(slink)}</span></div><button class="btn sm" data-act="copy" data-v="${esc(slink)}">${ico('copy')} 복사</button></div></div><p class="hint">진행 화면에는 QR 코드도 떠요. 플레이어는 QR을 찍고 이름만 쓰면 들어와요.</p></section>`;
    h += `<section class="card"><h2>배역 (${pl.length}명 입장)</h2>`;
    if (!pl.length) h += `<p class="mute">아직 들어온 플레이어가 없어요.</p>`;
    pl.forEach(([pid, p]) => {
      const r = d[pid] || '', live = Object.entries(GM.sec.cast || {}).find(([, u]) => u === p.uid);
      h += `<div class="gm-pl"><div><b>${esc(p.name)}</b><small>${live ? `${esc(roleOf(room, live[0]).no)}번 ${esc(roleOf(room, live[0]).name)} 배포됨${p.opened ? ' · 책자 열람 ✓' : ''}` : '아직 역할 없음'}</small></div><select data-act="gm-assign" data-v="${pid}" aria-label="${esc(p.name)}의 역할"><option value="">역할 없음</option>${S.roles.map(x => `<option value="${x.id}" ${r === x.id ? 'selected' : ''} ${used.has(x.id) && r !== x.id ? 'disabled' : ''}>${x.no}번 ${esc(x.name)}</option>`).join('')}</select></div>`;
    });
    h += `<div class="stack" style="margin-top:12px"><button class="btn" data-act="gm-auto">${ico('users')} 이름이 같은 사람에게 자동 배정</button><button class="btn pri big" data-act="gm-deploy" ${GM.busy ? 'disabled' : ''}>${ico('lock')} ${GM.busy ? '보내는 중…' : '역할과 비밀 책자 보내기'}</button></div><p class="hint">책자는 받은 사람의 기기와 심판만 열 수 있어요. 게임 시작 전이라면 역할을 바꾸고 다시 보내도 돼요.</p></section>`;
    return h;
  }
  function gmBoard(room) {
    const wh = Object.entries(room.wh || {}).filter(([, w]) => w.st === 'on' || w.st === 'req');
    const N2 = id => roleOf(room, id).name;
    let h = `<section class="card"><h2>밀담 ${room.whOpen ? '<span class="chip on">허용 중</span>' : '<span class="chip">닫힘</span>'}</h2><div class="gm-whs">${wh.length ? wh.map(([, w]) => `<div class="wh-r"><b>${esc(N2(w.a))}</b><span class="wh-x">${w.st === 'on' ? '⟷ 밀담 중' : '→ 신청 중'}</span><b>${esc(N2(w.b))}</b><time data-since="${w.on || w.at}"></time></div>`).join('') : '<p class="wh-empty">지금 밀담 중인 사람이 없어요.</p>'}</div><p class="hint">밀담 내용은 당사자만 볼 수 있어요.</p></section>`;
    h += `<section class="card"><h2>증거 띄우기</h2><p class="hint" style="margin:0 0 10px">하나를 누르면 진행 화면 가운데 크게 떠요.</p><div class="ev-list">${(room.board || []).map(c => EB.clueThumb(c, { act: 'gm-spot', on: room.spot === c.id })).join('') || '<p class="wh-empty">아직 공개된 증거가 없어요. 넷째 날에 열려요.</p>'}</div>${room.spot ? `<button class="btn big" style="margin-top:10px" data-act="gm-spot" data-v="">띄운 증거 내리기</button>` : ''}</section>`;
    return h;
  }
  function gmAns(room, si) {
    const S = GM.scen, st = GM.st, ids = castIds();
    let h = '';
    if (si >= 0 && ids.length) {
      const C = calc(S, Object.assign({}, st, { ids }), si), nm = r => roleOf(room, r).name;
      h += `<section class="card ans"><h2>지금까지</h2><div class="mdt"><table><thead><tr><th>인물</th><th>표식</th>${C.times ? '<th>쪽지</th>' : ''}${C.choice ? '<th>셋째 밤</th>' : ''}</tr></thead><tbody>${(C.order || ids).map(r => `<tr${r === C.culprit ? ' class="cu"' : ''}><td>${esc(roleOf(room, r).no)} ${esc(nm(r))}</td><td>${C.m[r] || 0}</td>${C.times ? `<td>${esc(C.times[r])}</td>` : ''}${C.choice ? `<td>${esc(S.nights.n3.choices[C.choice[r] - 1])}${r === C.culprit ? ' · <b>범인</b>' : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
      if (C.choice) h += `<p class="hint">${C.culprit ? `범인: <b>${esc(nm(C.culprit))}</b> (${esc(C.T)})${C.nb ? ` · 같이 찢긴 페이지: ${esc(nm(C.nb))} (${esc(C.nbT)})` : ''}` : '범인 없음 · 8번의 죽음은 연극'}</p>`;
      else if (C.times) h += `<p class="hint">셋째 밤 선택은 넷째 날 아침에 확정돼요. 지금 들어온 선택: ${Object.entries((st.ans.n3 || {})).map(([r, v]) => `${esc(nm(r))} ${v}`).join(', ') || '없음'}</p>`;
      if (st.ans.offer) { const ya = ids.filter(r => (st.ans.offer[r] || {}).acc); h += `<p class="hint">마지막 제안을 받은 사람: <b>${ya.map(r => `${esc(nm(r))} → ${esc(nm(partnerOf(S, ids, r)))}`).join(', ') || '없음'}</b></p>`; }
      if (C.fin && C.O) h += `<p class="hint">결과: <b>${esc(C.O)}</b> · 지목 ${esc(C.fin.pick === 'none' ? '범인 없음' : nm(C.fin.pick))}</p>`;
      const rows = Object.entries(st.ans).filter(([k]) => k !== 'last').map(([k, v]) => `<tr><td>${esc(k)}</td><td>${Object.entries(v).map(([r, a]) => `${esc(nm(r))}: ${esc(a && typeof a === 'object' ? (a.acc === 1 ? '수락' + (a.t ? ' ' + nm(a.t) : '') : a.acc === 0 ? '거절' : a.quiet ? '제안 없음' : Object.entries(a.g || {}).map(([t, n]) => `${nm(t)} ${n}개`).join(', ') || '안 넘김') : a)}`).join(' · ')}</td></tr>`).join('');
      if (rows) h += `<details><summary>받은 답 전체</summary><div class="mdt"><table><tbody>${rows}</tbody></table></div></details>`;
      h += `</section>`;
    }
    h += `<section class="card ans">${S.gm.map(x => `<h3>${esc(x.h)}</h3>${md(x.md)}`).join('')}</section>`;
    h += `<section class="card"><h2>비밀 책자 보기</h2>${S.roles.map(r => `<div class="bk-sec${GM.openBk === r.id ? ' open' : ''}"><button data-act="gm-bk" data-v="${r.id}">${r.no}번 ${esc(r.name)}</button><div class="md">${EB.md(r.lead)}${r.sections.map(s => `<h4>${esc(s.h)}</h4>${EB.md(s.md)}`).join('')}</div></div>`).join('')}</section>`;
    return h;
  }
  let gmQ = false, lastGm = '';
  function gmTickNow() {
    const t = GM.room && GM.room.timer;
    document.querySelectorAll('[data-tm]').forEach(el => { el.textContent = t ? fmt(tLeft(t)) : '--:--'; });
    document.querySelectorAll('time[data-since]').forEach(x => { x.textContent = fmt(now() - +x.dataset.since); });
  }
  function gmRender() {
    if (gmQ) return; gmQ = true;
    requestAnimationFrame(() => {
      gmQ = false;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) { setTimeout(gmRender, 600); return; }
      if (PTR.down) { PTR.later = gmRender; return; }
      const html = gmView();
      if (html === lastGm) return;
      const keep = ae && ae.tagName === 'INPUT' && ae.name ? { n: ae.name, v: ae.value } : null;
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
    'gm-mgmt': () => { if (GM.tab !== 'run') { GM.tab = 'run'; GM.msg = ''; gmRender(); } setTimeout(() => { const el = $('#mgmt'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); },
    'gm-go': v => gmGo(+v),
    'gm-jump': v => { if (confirmJump(+v)) gmGo(+v); },
    'gm-t': v => { if (v === 'toggle' || v === 'reset') gmTimer(v); else gmTimer('add', +v); },
    'gm-tset': v => gmTimer('set', +v * 60000),
    'gm-wh': () => txDoc(R(GM.code), g => { g.whOpen = !g.whOpen; if (!g.whOpen) closeWhispers(g); return true; }).catch(e => { GM.msg = e.msg || errText(e); gmRender(); }),
    'gm-npc': v => { const [d, rd, a] = v.split(':'); GM.st.npc[d] = GM.st.npc[d] || {}; GM.st.npc[d][rd] = a; saveSt(); lastGm = ''; gmRender(); },
    'gm-dy': v => { const cur = GM.scen.scenes[GM.room.si] || {}; const lines = cur.type === 'deb' ? GM.scen.debates[cur.d].dy : GM.scen.host.freeTalkDy; const l = +v < 0 ? null : lines[+v]; txDoc(R(GM.code), g => { g.dyLine = g.dyLine === l ? null : l; return true; }).catch(() => {}); },
    'gm-auto': () => { const d = gmDraft(), used = new Set(Object.values(d)); gmPlayers().forEach(([pid, p]) => { if (d[pid]) return; const r = GM.scen.roles.find(x => String(p.name || '').replace(/\s/g, '').includes(x.name) && !used.has(x.id)); if (r) { d[pid] = r.id; used.add(r.id); } }); GM.draft = d; gmRender(); },
    'gm-deploy': () => gmDeploy(),
    'gm-spot': v => txDoc(R(GM.code), g => { g.spot = v && g.spot !== v ? v : null; return true; }).catch(() => {}),
    'gm-bk': v => { GM.openBk = GM.openBk === v ? null : v; gmRender(); },
    copy: v => { try { navigator.clipboard.writeText(v).then(() => { GM.flash = '복사했어요.'; gmRender(); setTimeout(() => { GM.flash = ''; gmRender(); }, 1800); }); } catch (e) {} }
  };
  function confirmJump(i) {
    const si = GM.room.si == null ? -1 : GM.room.si;
    if (i === si) return false;
    if (Math.abs(i - si) <= 1) return true;
    return window.confirm(`'${sceneName(GM.scen, i)}' 장면으로 바로 갈까요?${i > si ? '\n건너뛴 투표와 밤 선택은 고르지 않은 것으로 계산돼요.' : ''}`);
  }
  async function gmBoot() {
    document.body.className = 'mode-gm';
    gmRender();
    const b = await waitBogem();
    if (!b.db) { bootErr = b.error === 'nocfg' ? '게임 서버 설정 전이에요.' : '게임 서버에 연결할 수 없어요. 새로고침해 주세요.'; return gmRender(); }
    db = b.db; fb = b.fb; uid = fb && fb.user && fb.user.uid;
    try { GM.admin = (await fb.fs.getDoc(fb.fs.doc(fb.store, 'admins/' + uid))).exists(); } catch (e) { GM.admin = false; }
    if (GM.admin) await gmUnlock(LS.get('eb.pass', ''));
    gmRender();
  }
  async function gmUnlock(pass) {
    if (!pass) return;
    GM.busy = true; GM.passErr = ''; gmRender();
    try { GM.scen = await unlockScenario(pass); GM.I = indexOf(GM.scen); LS.set('eb.pass', pass); }
    catch (e) { GM.passErr = e && e.message === 'fetch' ? '시나리오 파일을 불러올 수 없어요.' : '암호가 맞지 않아요.'; LS.del('eb.pass'); }
    GM.busy = false;
    if (GM.scen) { const h = hashCode(); if (/^[A-Z0-9]{5}$/.test(h)) GM.code = h; if (GM.code) gmSubscribe(); }
    gmRender();
  }

  /* =====================================================================
     진행 화면 (TV)
     ===================================================================== */
  const SC = { code: null, room: null, sec: { names: {} }, players: {}, keys: {}, started: false };
  function scrShell() {
    $('#app').innerHTML = `<div class="scr" id="scr"><div class="scr-bg"></div><canvas class="scr-snow" id="snow"></canvas><div class="grain"></div>
<header class="scr-top"><div class="logo"><span>은백 연수원</span><small>${TITLE}</small></div><div class="days" id="days"></div><div class="tclock" id="tclock"></div></header>
<div class="scr-main"><div class="stage" id="stage"></div><aside class="rail" id="rail"></aside></div>
<div class="scr-board" id="board"></div>
<div class="dy-say" id="dysay" hidden></div>
<div class="scr-ctl"><button data-act="scr-mute" aria-label="소리 켜기·끄기" id="muteBtn">${ico(EB.Sound.muted ? 'mute' : 'sound')}</button><button data-act="scr-full" aria-label="전체 화면">${ico('full')}</button></div>
${SC.started ? '' : `<div class="starter" id="starter"><div class="starter-box"><h2>은백 연수원</h2><p>화면을 누르면 소리와 함께 시작해요. 이 창을 TV에 띄워 주세요.</p><button class="btn pri big" style="width:auto;padding:0 2em" data-act="scr-start">${ico('play')} 진행 화면 시작</button></div></div>`}</div>`;
    snow();
  }
  function snow() {
    const cv = $('#snow'); if (!cv) return;
    const cx = cv.getContext('2d'); let W, H, flakes = [];
    const size = () => { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; const n = Math.round(innerWidth / 10); flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.7 + .4) * devicePixelRatio, s: Math.random() * .55 + .2, d: Math.random() * 6.28, o: Math.random() * .45 + .2 })); };
    size(); addEventListener('resize', size);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t = 0;
    const loop = () => {
      if (!cv.isConnected) return;
      t += .01; cx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        if (!reduce) { f.y += f.s * devicePixelRatio; f.x += Math.sin(t + f.d) * .3 * devicePixelRatio; if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; } }
        cx.globalAlpha = f.o; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fillStyle = '#f4f3ef'; cx.fill();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  function fitStage() {
    const run = () => {
      const stage = $('#stage'), st = stage && stage.querySelector('.st'); if (!st || st.classList.contains('credits')) return;
      const kids = [...st.children]; kids.forEach(k => { k.style.zoom = ''; });
      for (let i = 0; i < 3; i++) {
        const H = stage.clientHeight, h = st.scrollHeight, W = stage.clientWidth, w = st.scrollWidth;
        if (h <= H + 2 && w <= W + 2) break;
        const cur = parseFloat(kids[0].style.zoom || 1), r = Math.min(H / h, W / w);
        const z = Math.max(.45, cur * r * .985);
        kids.forEach(k => { k.style.zoom = z.toFixed(3); });
      }
    };
    requestAnimationFrame(run);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(run));
    setTimeout(run, 1200);
  }
  window.addEventListener('resize', () => { if (MODE === 'scr') fitStage(); });
  const allSeats = room => [...(room.roles || []), ...(room.npc ? [room.npc] : [])];
  const suitOf = (room, id, cls) => EB.suit(roleOf(room, id), { cls });
  const debAns = (s, k) => k === 'a' ? s.a : s.b;
  function scrStage() {
    const room = SC.room, el = $('#stage'), scr = $('#scr');
    if (room.phase === 'closed') { scr.classList.add('full'); el.innerHTML = `<div class="st st-closed"><div><div class="closed-t">CLOSED</div><h1>오늘은 여기까지</h1><p>함께해 주셔서 고맙습니다.</p><p class="sm">심판이 새 방을 만들면 이 화면이 자동으로 넘어가요.</p></div></div>`; return; }
    const s = room.scene || { type: 'lobby' }, roles = room.roles || [];
    const full = { lobby: 1, brief: 1, narr: 1, day: 1, night: 1, mem: 1, res: 1, truth: 1, page: 1, decl: 1, ret: 1, self: 1, dealres: 1, offer: 1, again: 1, grid: 1, mask: 1, speech: 1, epi: 1, last: 1, credits: 1 }[s.type] || (s.type === 'morn' && s.n === 4);
    scr.classList.toggle('full', !!full);
    scr.classList.toggle('dark', s.type === 'night' || s.type === 'mask' || s.type === 'offer' || (s.type === 'morn' && s.n === 4));
    const sp = room.spot ? (room.board || []).find(b => b.id === room.spot) : null;
    if (sp && !full) { el.innerHTML = `<div class="st st-clue"><div><div class="spot-k">지금 보고 있는 증거</div>${EB.clueCard(sp)}</div></div>`; EB.Sound.flip(); return; }
    switch (s.type) {
      case 'lobby': {
        const url = pageUrl() + '#' + SC.code;
        const pl = Object.values(SC.players).filter(p => p.kind === 'player').sort((a, b) => (a.joined || 0) - (b.joined || 0));
        const cast = (SC.sec && SC.sec.cast) || {}, byUid = Object.fromEntries(Object.entries(cast).map(([r, u]) => [u, r]));
        let qr = '';
        try { if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } } catch (e) {}
        el.innerHTML = `<div class="st lobby"><div><div class="lb-k">은백 연수원 · 상금 8억</div><h1>우린 앞으로<br>어떻게 살아가야<br>하는가</h1><p class="tag">${esc(room.common && room.common.lead || '')}</p></div><div class="join"><span class="lbl">휴대폰으로 입장하세요</span>${qr ? `<div class="qr">${qr}</div>` : ''}<div class="code">${esc(SC.code)}</div><small>${esc(url.replace(/^https?:\/\//, ''))}</small><div class="joined">${pl.map(p => `<span class="${byUid[p.uid] ? 'as' : ''}">${esc(p.name)}${byUid[p.uid] ? ' · ' + esc(roleOf(room, byUid[p.uid]).no) + '번' : ''}</span>`).join('') || '<span>아직 아무도 없어요</span>'}</div></div></div>`;
        return;
      }
      case 'brief': el.innerHTML = `<div class="st st-brief"><div><div class="seal">${ico('lock')}</div><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p><div class="bigtime" id="bigtime">--:--</div></div></div>`; return;
      case 'narr':
        el.innerHTML = `<div class="st st-host"><div><div class="host-mask">${ico('mask')}</div><div class="host-k">주최자</div><div class="lines host" id="lines"></div><div class="dy-intro" id="dyi">${EB.suit(room.npc)}<div><b>8번 · 한도윤</b><p>${esc(s.dy)}</p></div></div></div></div>`;
        typeLines($('#lines'), s.lines || [], { sound: true, speed: 46, pause: 1000, done: () => { const d = $('#dyi'); if (d) d.classList.add('show'); } });
        return;
      case 'decl':
        el.innerHTML = `<div class="st st-host st-decl"><div>${EB.suit(room.npc)}<div class="host-k">8번 · 한도윤</div><div class="lines" id="lines"></div></div></div>`;
        EB.Sound.beat();
        typeLines($('#lines'), s.lines || [], { sound: true, speed: 58, pause: 1300 });
        return;
      case 'ret': {
        const live = roles.filter(r => (SC.sec.cast || {})[r.id]), ans = room.ans || {}, nms = SC.sec.names || {};
        el.innerHTML = `<div class="st st-host st-ret"><div><div class="lines" id="lines"></div><div class="grid8 rets">${live.map(r => `<div data-r="${r.id}" class="who ret ${ans[r.id] ? 'off' : ''}">${EB.suit(r)}<b>${esc(nms[r.id] || r.name)}</b></div>`).join('')}</div></div></div>`;
        EB.Sound.chime();
        typeLines($('#lines'), s.lines || [], { sound: true, speed: 54, pause: 1200 });
        return;
      }
      case 'self':
        el.innerHTML = `<div class="st st-host st-self"><div><div class="lines" id="lines"></div><div class="bigtime sm" id="bigtime">--:--</div></div></div>`;
        EB.Sound.night();
        typeLines($('#lines'), s.lines || [], { speed: 58, pause: 1200 });
        return;
      case 'rules': el.innerHTML = `<div class="st st-rules"><div><h1>규칙</h1><ol class="rules">${(s.rules || []).map(r => `<li><span>${EB.inline(r)}</span></li>`).join('')}</ol><div class="place">${md(s.place)}</div></div></div>`; return;
      case 'intro': el.innerHTML = `<div class="st st-intro"><div><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p><div class="grid8">${allSeats(room).map(r => `<div class="who">${EB.suit(r)}<b>${esc(r.npc ? '한도윤' : r.name)}</b><small>${esc(r.tag)}</small></div>`).join('')}</div></div></div>`; return;
      case 'day': el.innerHTML = `<div class="st st-day"><div><div class="no">DAY ${s.n}</div><h1>${esc(s.title)}</h1><div class="rule"></div><p>오늘의 토론이 곧 시작된다.</p></div></div>`; EB.Sound.boom(); return;
      case 'deb': return scrDeb(room, s, el);
      case 'night': el.innerHTML = `<div class="st st-night"><div><div class="moon">${ico('moon')}</div><h1>${esc(s.title)}</h1><p>모두 휴대폰을 가리고, 혼자 고르세요.<br>이 화면은 아무것도 보여 주지 않는다.</p><div class="nightn" id="liven">${Object.keys(room.ans || {}).length} / ${roles.filter(r => (SC.sec.cast || {})[r.id]).length || 7}</div></div></div>`; EB.Sound.night(); return;
      case 'morn': return scrMorn(room, s, el);
      case 'talk': el.innerHTML = `<div class="st st-disc"><div><div class="sub">${esc(DAYS[s.day] || '')}</div><h1>${esc(s.title)}</h1><div class="bigtime" id="bigtime">--:--</div>${room.whOpen ? `<div class="wh-on">${ico('whisper')} 휴대폰에서 밀담을 신청할 수 있어요</div>` : ''}<p class="hint">${esc(s.sub)}</p></div></div>`; EB.Sound.chime(); return;
      case 'mem': el.innerHTML = `<div class="st st-brief"><div><div class="seal red">${ico('note')}</div><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p><div class="bigtime" id="bigtime">--:--</div></div></div>`; return;
      case 'ev': {
        const items = (room.board || []).filter(b => (s.ids || []).includes(b.id));
        el.innerHTML = `<div class="st st-ev"><div><div class="ev-hd"><h1>${esc(s.title)}</h1>${s.hostLine ? `<p class="hostline">${ico('mask')} ${esc(s.hostLine)}</p>` : ''}</div><div class="ev-grid n${items.length}">${items.map(c => EB.clueCard(c)).join('')}</div></div></div>`;
        EB.Sound.flip(); return;
      }
      case 'plea': el.innerHTML = `<div class="st st-disc"><div><div class="sub">넷째 날 · 정오 전</div><h1>${esc(s.title)}</h1><div class="bigtime" id="bigtime">--:--</div><p class="hint">${esc(s.sub)}</p></div></div>`; return;
      case 'fin': {
        const ans = room.ans || {}, live = roles.filter(r => (SC.sec.cast || {})[r.id]);
        el.innerHTML = `<div class="st st-fin"><div><h1>${esc(s.title)}</h1><div class="lines host sm" id="lines"></div><p class="mute">${room.q && room.q.anon ? '무기명 투표 · 결과만 공개된다' : '기명 투표 · 누가 누구를 골랐는지 모두 공개된다'}</p><div class="grid8">${live.map(r => `<div data-r="${r.id}" class="who ${ans[r.id] ? 'voted' : ''}">${EB.suit(r)}<b>${esc(r.name)}</b></div>`).join('')}<div class="who none"><div class="nonebox">범인<br>없음</div><b>&nbsp;</b></div></div></div></div>`;
        typeLines($('#lines'), s.lines || [], { speed: 50, pause: 700 });
        return;
      }
      case 'res': return scrRes(room, s, el);
      case 'truth': {
        if (s.none) { el.innerHTML = `<div class="st st-truth"><div><h2>진상</h2>${EB.suit(room.npc, 'alive')}<div class="lines" id="lines"></div></div></div>`; typeLines($('#lines'), s.lines, { sound: true, speed: 48, pause: 1000 }); return; }
        const r = roleOf(room, s.culprit);
        el.innerHTML = `<div class="st st-truth cu"><div class="tr-g"><div class="tr-l">${EB.suit(r)}<div class="tr-n">${esc(r.no)}번 ${esc(r.name)}</div><div class="tr-t">${esc(s.T)}</div></div><div><h2>진상</h2><div class="lines" id="lines"></div><blockquote class="why" id="why">"${esc(s.why)}"</blockquote>${s.nb ? `<p class="dyt nbl" id="nbl">${esc(s.nb)}</p>` : ''}<p class="dyt" id="dyt">${esc(s.dy)}</p></div></div></div>`;
        EB.Sound.chord();
        typeLines($('#lines'), s.lines, { sound: true, speed: 48, pause: 900, done: () => { const w = $('#why'); if (w) w.classList.add('show'); ['nbl', 'dyt'].filter(k => $('#' + k)).forEach((k, i) => setTimeout(() => { const d = $('#' + k); if (d) d.classList.add('show'); }, 2200 + i * 2200)); } });
        return;
      }
      case 'page': {
        const r = s.who && s.who !== 'pre' && s.who !== 'last' ? roleOf(room, s.who) : null;
        el.innerHTML = `<div class="st st-page"><div class="nb ${s.torn ? 'torn' : ''} ${s.who === 'last' ? 'last' : ''}"><div class="nb-top"><span>${esc(s.title)}</span>${s.torn ? '<em>주머니에서 나온 두 장 중 하나</em>' : ''}</div><div class="nb-head">${r ? `<span class="nbno" style="--c:${esc(r.color)}">${esc(r.no)}</span>` : ''}${esc(s.head)}</div><p class="nb-text" id="nbt"></p></div></div>`;
        EB.Sound.flip();
        typeLines($('#nbt'), [s.text], { speed: 55, delay: 700 });
        return;
      }
      case 'grid': {
        const rows = s.rows || [], H2 = s.heads || {};
        const L = [['d1', H2.d1], ['n1', '첫째 밤'], ['d2', H2.d2], ['n2', '둘째 밤'], ['d3', H2.d3], ['n3', '셋째 밤'], ['d4', H2.d4], ['deal', '마지막 제안'], ['fin', '최종 투표'], ['marks', '남은 표식']];
        const top = s.talk ? `<div class="gt-h"><h1>${esc(s.title)}<small>${esc(s.sub)}</small></h1><div class="bigtime sm" id="bigtime">--:--</div></div>` : `<div class="gt-h"><h1>${esc(s.title)}</h1><div class="flipn"><b>${esc(s.flips)}번</b><span>${esc(s.flipT)}${s.flipM ? `<br><i>${esc(s.flipM)}</i>` : ''}<small>${esc(s.flipS)}</small></span></div></div>`;
        if (s.talk) EB.Sound.chime();
        el.innerHTML = `<div class="st st-grid ${s.talk ? 'talk' : ''}"><div>${top}<div class="gt"><table><thead><tr><th></th>${rows.map(x => `<th style="--c:${esc(roleOf(room, x.r).color)}"><span>${esc(roleOf(room, x.r).no)}</span>${esc(roleOf(room, x.r).name)}</th>`).join('')}</tr></thead><tbody>${L.map(([k, l], i) => `<tr style="animation-delay:${.25 + i * .35}s"><th>${esc(l)}</th>${k === 'fin' && s.anon ? `<td colspan="${rows.length}" class="hid">${esc(s.hidden)}</td>` : rows.map(x => `<td class="${(k === 'n3' && /막으러/.test(x[k])) || (k === 'deal' && x.took) ? 'red' : ''}">${k === 'marks' ? `<span class="mkn">${'<i></i>'.repeat(Math.min(x.marks, 6))}${x.marks ? '' : '0'}</span>` : esc(x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div>`;
        return;
      }
      case 'offer': {
        const n = Object.keys(room.ans || {}).length, tot = roles.filter(r => (SC.sec.cast || {})[r.id]).length;
        el.innerHTML = `<div class="st st-host st-offer"><div><div class="host-mask">${ico('mask')}</div><div class="host-k">${esc(s.title)}</div><div class="lines host" id="lines"></div><div class="nightn" id="liven">${n} / ${tot}</div></div></div>`;
        EB.Sound.night();
        typeLines($('#lines'), s.lines || [], { sound: true, speed: 50, pause: 900 });
        return;
      }
      case 'dealres': {
        el.innerHTML = `<div class="st st-dealres"><div><div class="host-k">${esc(s.title)}</div><div class="lines host sm" id="lines"></div><div class="dls" id="dls">${(s.rows || []).map(x => `<div class="dlc" data-a="${x.acc ? 1 : 0}">${suitOf(room, x.r)}<b>${esc(roleOf(room, x.r).name)}</b><div class="dlr"><span>${x.to ? esc(roleOf(room, x.to).name) + '에게 투표하면' : ''}</span><em>${x.acc ? (x.dead ? '받아들였다<br><small>지목되어 무효</small>' : '받아들였다') : x.ans ? '거절했다' : '답하지 않았다'}</em></div></div>`).join('')}</div><p class="dl-end" id="dle">${esc(s.end)}</p>${s.cross ? `<p class="dl-end x" id="dlx">${esc(s.cross)}</p>` : ''}</div></div>`;
        typeLines($('#lines'), s.lines || [], { sound: true, speed: 46, pause: 800, done: () => {
          const cs = [...document.querySelectorAll('#dls .dlc')];
          cs.forEach((c, i) => setTimeout(() => { if (!c.isConnected) return; c.classList.add('show'); if (c.dataset.a === '1') EB.Sound.stamp(); else EB.Sound.flip(); }, 500 + i * 900));
          setTimeout(() => { const e = $('#dle'); if (e) { e.classList.add('show'); EB.Sound.chord(); } }, 1100 + cs.length * 900);
          setTimeout(() => { const e = $('#dlx'); if (e) { e.classList.add('show'); EB.Sound.beat(); } }, 5200 + cs.length * 900);
        } });
        return;
      }
      case 'again': {
        if (s.step === 'ask') {
          const n = Object.keys(room.ans || {}).length, tot = roles.filter(r => (SC.sec.cast || {})[r.id]).length;
          el.innerHTML = `<div class="st st-deb"><div><div class="deb-k">${esc(s.title)}</div><h1 class="deb-q">${esc(s.q)}</h1><div class="ab"><span class="a">${esc(s.a)}</span><em>vs</em><span class="b">${esc(s.b)}</span></div><p class="againsub">${esc(s.sub)}</p><div class="nightn" id="liven">${n} / ${tot}</div></div></div>`;
          EB.Sound.chime(); return;
        }
        const lab = v => v === 'a' ? s.a : v === 'b' ? s.b : '답하지 않음', rows = s.rows || [], ch = rows.filter(x => x.was && x.now && x.was !== x.now).length;
        el.innerHTML = `<div class="st st-again"><div><div class="deb-k">${esc(s.title)}</div><h1>${ch ? ch + '명이 답을 바꿨다' : '아무도 답을 바꾸지 않았다'}</h1><p class="mute">${esc(s.q)}</p><div class="ags">${rows.map((x, i) => `<div class="ag ${x.was && x.now && x.was !== x.now ? 'ch' : ''}" style="animation-delay:${.4 + i * .35}s">${suitOf(room, x.r)}<b>${esc(roleOf(room, x.r).name)}</b><span><small>첫째 날</small>${esc(lab(x.was))}</span><i>→</i><span class="n"><small>지금의 나</small>${esc(lab(x.now))}</span></div>`).join('')}</div></div></div>`;
        EB.Sound.flip(); return;
      }
      case 'mask': el.innerHTML = `<div class="st st-mask"><div><div class="mk-face" id="mkf">${ico('mask')}</div><h1 id="mkt">${esc(s.text)}</h1></div></div>`; setTimeout(() => { const f = $('#mkf'); if (f) f.classList.add('off'); EB.Sound.chord(); }, 1600); return;
      case 'speech': {
        el.innerHTML = `<div class="st st-speech"><div><h2>원준</h2><div class="lines" id="lines"></div></div></div>`;
        // 마지막 말은 화면을 비우고 따로 띄워요
        const ys = [].concat(s.toYs || []).filter(Boolean), box = $('#lines');
        typeLines(box, [...(s.lines || []), s.by, s.end].filter(Boolean), { sound: true, speed: 46, pause: 1300, done: () => {
          if (!ys.length) return;
          setTimeout(() => {
            if (!box.isConnected) return;
            box.classList.add('bye');
            setTimeout(() => {
              if (!box.isConnected) return;
              box.classList.remove('bye'); box.closest('.st').classList.add('toys');
              typeLines(box, ys, { sound: true, speed: 62, pause: 1400, delay: 500 }); fitStage();
            }, 1300);
          }, 2600);
        } });
        return;
      }
      case 'epi': {
        const lab = { home: '집으로', deal: '약속대로 문밖으로', left: '남겨짐', named: '돌아가지 못함', esc: '문밖으로' };
        el.innerHTML = `<div class="st st-epi"><div><h1>${esc(s.title)}</h1><div class="epis">${(s.list || []).map((x, i) => `<div class="epi k-${x.k}" style="animation-delay:${i * .5}s">${suitOf(room, x.r)}<div><div class="epk">${esc(roleOf(room, x.r).name)} · ${lab[x.k]}</div><p>${esc(x.t)}</p></div></div>`).join('')}</div></div></div>`;
        return;
      }
      case 'last': {
        const n = Object.keys(room.ans || {}).length, tot = roles.filter(r => (SC.sec.cast || {})[r.id]).length;
        el.innerHTML = `<div class="st st-last"><div><div class="sub">마지막 질문</div><h1>${esc(s.q)}</h1><p>각자 휴대폰에 한 줄로 적어 주세요.</p><div class="nightn" id="liven">${n} / ${tot}</div></div></div>`;
        return;
      }
      case 'credits': {
        el.innerHTML = `<div class="st credits"><div class="roll" id="roll"><h1>${TITLE}</h1>${(s.lines || []).map(x => `<div class="cr"><b>${esc(roleOf(room, x.r).name)}</b><p>${esc(x.t || '……')}</p>${SC.sec.names && SC.sec.names[x.r] && SC.sec.names[x.r] !== roleOf(room, x.r).name ? `<small>${esc(SC.sec.names[x.r])}</small>` : ''}</div>`).join('')}<div class="cr host"><b>원준 · 주최자</b><p>${esc(s.gm || '……')}</p></div>${s.rec ? `<div class="cr rec"><b>${esc(s.rec.h1)}</b><p>${esc(s.rec.t1)}</p></div><div class="cr rec"><b>${esc(s.rec.h2)}</b><p>${esc(s.rec.t2)} ${esc(s.rec.best)} <u></u></p></div>` : ''}<div class="cr-end">끝<br><small>노코멘트 보겜 월드</small></div></div></div>`;
        // 화면 하나를 11초에 지나가고, 마지막 기록과 '끝'에서 멈춰요
        const go = () => { const ro = $('#roll'), H = $('#stage').clientHeight; if (!ro) return; const d = Math.max(0, ro.scrollHeight - H); ro.style.setProperty('--d', -d + 'px'); ro.style.animationDuration = Math.max(8, d / H * 11).toFixed(1) + 's'; ro.classList.add('go'); };
        requestAnimationFrame(() => setTimeout(go, 400));
        EB.Sound.end(); return;
      }
      default: el.innerHTML = '';
    }
  }
  function scrDeb(room, s, el) {
    const ans = room.ans || {}, live = (room.roles || []).filter(r => (SC.sec.cast || {})[r.id]);
    const head = `<div class="deb-k">${esc(DAYS[s.day])} 토론 · ${esc(s.title)}</div><h1 class="deb-q">${esc(s.q)}</h1>${s.ex && s.step !== 'res' ? `<p class="deb-ex">${esc(s.ex)}</p>` : ''}`;
    if (s.step === 'open' || s.step === 'final') {
      el.innerHTML = `<div class="st st-deb"><div>${head}<div class="ab"><span class="a">${esc(s.a)}</span><em>vs</em><span class="b">${esc(s.b)}</span></div>${s.c1 && s.step === 'final' ? `<p class="c1">1차 익명 투표 ${esc(s.a)} ${s.c1.a} : ${s.c1.b} ${esc(s.b)}</p>` : ''}<p class="mute">${s.step === 'open' ? '1차 투표 · 익명 · 숫자만 공개된다' : s.npc ? '최종 투표 · 기명 · 소수 편에 선 사람은 붉은 표식을 받는다' : '최종 투표 · 기명 · 이번에는 표식이 없다'}</p><div class="voted8">${live.map(r => `<span data-r="${r.id}" class="${ans[r.id] ? 'on' : ''}">${esc(r.no)}</span>`).join('')}${s.npc ? '<span class="on npc">8</span>' : ''}</div></div></div>`;
      if (s.step === 'final') EB.Sound.beat();
      return;
    }
    if (s.step === 'talk') {
      el.innerHTML = `<div class="st st-deb"><div>${head}${s.c1 ? `<div class="score"><div><b>${s.c1.a}</b><span>${esc(s.a)}</span></div><i>:</i><div><b>${s.c1.b}</b><span>${esc(s.b)}</span></div></div>` : ''}<div class="bigtime sm" id="bigtime">--:--</div>${s.hostLine ? `<p class="hostline">${ico('mask')} ${esc(s.hostLine)}</p>` : ''}</div></div>`;
      EB.Sound.chime(); return;
    }
    const x = s.res || { A: [], B: [], marked: [] };
    const side = (k, list) => `<div class="side ${x.win === k ? 'win' : ''}"><h3>${esc(debAns(s, k))}<em>${k === 'a' ? x.ta : x.tb}</em></h3><div class="suits">${list.map(r => `<div class="sm-s ${x.marked.includes(r) ? 'marked' : ''}">${suitOf(room, r)}<b>${esc(roleOf(room, r).name)}</b></div>`).join('')}${x.npc2 === k ? `<div class="sm-s">${EB.suit(room.npc)}<b>8번</b></div>` : ''}</div></div>`;
    const noneN = (x.none || []);
    el.innerHTML = `<div class="st st-deb res"><div>${head}<div class="sides">${side('a', x.A)}${side('b', x.B)}</div>${noneN.length ? `<p class="mute">고르지 않음: ${noneN.map(r => esc(roleOf(room, r).name)).join(', ')}${s.npc ? ' · 표식' : ''}</p>` : ''}<div class="eff" id="eff"><span>${x.tie ? (s.npc ? '동점 · 8번이 고른 쪽이 이긴다' : '동점 · 1차 투표에서 많았던 쪽이 이긴다') : '이긴 쪽'} · <b>${esc(debAns(s, x.win))}</b></span><p>${esc(x.eff)}</p></div></div></div>`;
    setTimeout(() => { el.querySelectorAll('.sm-s.marked').forEach((m, i) => setTimeout(() => { m.classList.add('hit'); EB.Sound.stamp(); }, i * 450)); }, 1200);
    setTimeout(() => { const e = $('#eff'); if (e) e.classList.add('show'); }, 1800 + x.marked.length * 450);
  }
  function scrMorn(room, s, el) {
    const roles = (room.roles || []).filter(r => (SC.sec.cast || {})[r.id]);
    const delta = s.before && s.after ? `<div class="deltas">${roles.map(r => { const b = s.before[r.id] || 0, a = s.after[r.id] || 0; return `<div class="dl ${a > b ? 'up' : a < b ? 'down' : ''}"><span class="no">${esc(r.no)}</span><b>${esc(r.name)}</b><em>${b} → ${a}</em></div>`; }).join('')}</div>` : '';
    if (s.n === 4) {
      el.innerHTML = `<div class="st st-death"><div><div class="no">DAY 4</div><div class="lines" id="lines"></div><ol class="rules newr" id="nr">${(s.rules || []).map(r => `<li><span>${EB.inline(r)}</span></li>`).join('')}</ol></div></div>`;
      EB.Sound.boom();
      typeLines($('#lines'), s.lines, { sound: true, speed: 52, pause: 1100, done: () => { const n = $('#nr'); if (n) n.classList.add('show'); } });
      return;
    }
    el.innerHTML = `<div class="st st-morn"><div><div class="no">${ico('sun')} ${esc(s.title)}</div><div class="lines host" id="lines"></div>${s.n === 3 ? `<div class="reveals" id="rv">${(s.reveals || []).map(x => `<div class="rvl${x.r ? '' : ' anon'}">${x.r ? suitOf(room, x.r) : '<div class="qsuit">?</div>'}<div><span>${x.r ? esc(roleOf(room, x.r).no) + '번의 신청서' : '이름을 가린 신청서'}</span><p>"${esc(x.t)}"</p></div></div>`).join('') || '<p class="mute">공개된 신청서가 없다. 아무도 친구의 비밀을 팔지 않았다.</p>'}${s.countLine ? `<p class="cnt">${esc(s.countLine)}</p>` : ''}</div>` : ''}<div id="dlt" class="dlt">${delta}</div></div></div>`;
    EB.Sound.morning();
    typeLines($('#lines'), s.lines || [], { sound: true, speed: 46, pause: 900, done: () => { ['rv', 'dlt'].forEach((k, i) => setTimeout(() => { const n = $('#' + k); if (n) { n.classList.add('show'); EB.Sound.flip(); fitStage(); } }, i * 1400)); } });
  }
  function scrRes(room, s, el) {
    if (s.tie) {
      el.innerHTML = `<div class="st st-tie"><div><h1>동점</h1><p>3분 더 토론하고 다시 투표한다. 또 동점이면 "범인 없음"이다.</p><div class="bigtime" id="bigtime">--:--</div></div></div>`;
      return;
    }
    const tally = (s.tally || []).slice().sort((a, b) => (b.v + b.m) - (a.v + a.m));
    const mx = Math.max(1, s.none, ...tally.map(t => t.v + t.m));
    const pick = s.pick;
    const big = pick === 'none' ? `<div class="pick none">범인 없음</div>` : `<div class="pick">${suitOf(room, pick)}<b>${esc(roleOf(room, pick).name)}</b></div>`;
    el.innerHTML = `<div class="st st-res O-${esc(s.O)}"><div class="res-g"><div class="tally"><h2>${s.revoted ? '재투표 결과' : '최종 투표 결과'}</h2>${tally.map(t => `<div class="tb ${t.r === pick ? 'top' : ''}"><b>${esc(roleOf(room, t.r).name)}</b><span><i class="v" data-w="${t.v / mx * 100}"></i><i class="m" data-w="${t.m / mx * 100}"></i></span><em>${t.v}${t.m ? `+${t.m}` : ''}</em></div>`).join('')}<div class="tb ${pick === 'none' ? 'top' : ''}"><b>범인 없음</b><span><i class="v" data-w="${s.none / mx * 100}"></i></span><em>${s.none}</em></div><p class="legend"><i class="v"></i>표 <i class="m"></i>표식</p>${s.voters ? `<div class="voters">${s.voters.map(v => `<span>${esc(roleOf(room, v.from).name)} → ${v.to === 'none' ? '범인 없음' : esc(roleOf(room, v.to).name)}</span>`).join('')}</div>` : ''}</div><div class="verdict" id="vd">${big}<p class="line">${esc(s.line)}</p>${s.dead ? `<div class="dead">${esc(roleOf(room, s.dead).name)} — 집으로 돌아가지 못했다</div>` : ''}${s.O === 'O4' || s.O === 'O5' ? `<div class="walkin">${EB.suit(room.npc)}<span>문이 열리고, 8번이 걸어 들어왔다.</span></div>` : ''}</div></div></div>`;
    setTimeout(() => el.querySelectorAll('.tb i').forEach(i => { i.style.width = i.dataset.w + '%'; }), 500);
    let k = 0; const hb = setInterval(() => { if (!$('#vd') || ++k > 4) return clearInterval(hb); EB.Sound.beat(); }, 900);
    setTimeout(() => { const v = $('#vd'); if (v) { v.classList.add('show'); EB.Sound.chord(); } }, 3800);
  }
  function scrRail() {
    const room = SC.room, wh = Object.values(room.wh || {}).filter(w => w.st === 'on');
    const busy = new Set(wh.flatMap(w => [w.a, w.b]));
    const live = (room.roles || []).filter(r => (SC.sec.cast || {})[r.id] || !Object.keys(SC.sec.cast || {}).length);
    const seats = [...live.map(r => ({ r, marks: (room.marks || {})[r.id] || 0, cls: busy.has(r.id) ? 'wh' : '' })), ...(room.npc ? [{ r: room.npc, marks: 0, cls: 'npc' + (room.dead ? ' gone' : '') }] : [])];
    const deb = Object.entries(room.deb || {}).map(([d, x]) => `<li><b>${esc(x.ans)}</b><span>${esc(x.eff)}</span></li>`).join('');
    $('#rail').innerHTML = `<section><h4>강당 · 표식</h4>${EB.hall(seats)}</section>${deb ? `<section class="rl-deb"><h4>지금까지의 규칙</h4><ul>${deb}</ul></section>` : ''}<section class="whs"><h4>밀담</h4>${!room.whOpen && !wh.length ? `<div class="wh-closed">${ico('lock')} 지금은 밀담 시간이 아니에요</div>` : wh.length ? wh.map(w => `<div class="wh-r"><b>${esc(roleOf(room, w.a).name)}</b><span class="wh-x">⟷</span><b>${esc(roleOf(room, w.b).name)}</b><time data-since="${w.on || w.at}">${fmt(now() - (w.on || w.at))}</time></div>`).join('') : '<div class="wh-empty">밀담 중인 사람이 없어요</div>'}</section>`;
  }
  function scrBoard() {
    const b = SC.room.board || [], el = $('#board');
    el.innerHTML = b.length ? `<span class="bd-n">증거 ${b.length}</span>` + b.map(c => EB.clueThumb(c)).join('') : '';
    el.classList.toggle('empty', !b.length);
  }
  function scrTop() {
    const s = SC.room.scene || {}, d = s.day || 0, night = s.type === 'night';
    $('#days').innerHTML = [1, 2, 3, 4].map(n => `<span class="${d === n ? 'on' : d > n ? 'done' : ''}${d === n && night ? ' night' : ''}">${n}일${d === n && night ? ' 밤' : ''}</span>`).join('');
  }
  function scrDy() {
    const el = $('#dysay'), l = SC.room.dyLine;
    if (!l) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false; el.innerHTML = `${EB.suit(SC.room.npc)}<div><span>8번</span><p>${esc(l)}</p></div>`;
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); EB.Sound.flip();
  }
  function scrUpdate() {
    if (!SC.room || !$('#stage')) return;
    const room = SC.room, s = room.scene || {};
    const live = ['lobby', 'night', 'last', 'fin', 'offer', 'ret'].includes(s.type) || (s.type === 'again' && s.step === 'ask') || (s.type === 'deb' && (s.step === 'open' || s.step === 'final'));
    const kStage = JSON.stringify([room.phase === 'closed', room.ep || 0, s, room.spot, s.type === 'lobby' ? [SC.players, SC.sec] : live ? SC.sec.cast : 0, s.type === 'talk' ? room.whOpen : 0, room.board && s.type === 'ev' ? room.board.length : 0]);
    if (SC.keys.stage !== kStage) { SC.keys.stage = kStage; scrStage(); fitStage(); }
    if (live) scrLive();
    const kRail = JSON.stringify([room.wh, room.whOpen, room.marks, room.deb, room.dead, SC.sec.cast]);
    if (SC.keys.rail !== kRail) { SC.keys.rail = kRail; scrRail(); }
    const kBoard = (room.board || []).map(b => b.id).join(',');
    if (SC.keys.board !== kBoard) { SC.keys.board = kBoard; scrBoard(); }
    const kTop = JSON.stringify([s.day, s.type]);
    if (SC.keys.top !== kTop) { SC.keys.top = kTop; scrTop(); }
    if (SC.keys.dy !== (room.dyLine || '')) { SC.keys.dy = room.dyLine || ''; scrDy(); }
    scrTick();
  }
  // 투표·밤 선택 현황은 화면을 다시 그리지 않고 그 자리에서만 바꿔요 (애니메이션이 처음부터 다시 돌지 않게)
  function scrLive() {
    const room = SC.room, ans = room.ans || {}, cast = SC.sec.cast || {};
    const tot = (room.roles || []).filter(r => cast[r.id]).length || 7, n = Object.keys(ans).length;
    const ln = $('#liven'); if (ln) ln.textContent = n + ' / ' + tot;
    document.querySelectorAll('.voted8 span[data-r]').forEach(el => { const on = !!ans[el.dataset.r]; if (on !== el.classList.contains('on')) el.classList.toggle('on', on); });
    document.querySelectorAll('.st-ret .who[data-r]').forEach(el => { if (ans[el.dataset.r] && !el.classList.contains('off')) { el.classList.add('off'); EB.Sound.chime(); } });
    document.querySelectorAll('.st-fin .who[data-r]').forEach(el => { const on = !!ans[el.dataset.r]; if (on !== el.classList.contains('voted')) el.classList.toggle('voted', on); });
  }
  let lastTick = -1;
  function scrTick() {
    if (!SC.room) return;
    const t = SC.room.timer, l = tLeft(t), el = $('#tclock'), big = $('#bigtime');
    if (el) { el.textContent = t ? fmt(l) : ''; el.className = 'tclock' + (t && l <= 60000 ? ' low' : '') + (t && !t.run ? ' paused' : ''); }
    if (big) { big.textContent = t ? fmt(l) : '--:--'; big.classList.toggle('low', !!(t && l <= 60000)); }
    if (t && t.run && l > 0 && l <= 10000) { const sec = Math.ceil(l / 1000); if (sec !== lastTick) { lastTick = sec; EB.Sound.tick(); } }
    document.querySelectorAll('time[data-since]').forEach(x => { x.textContent = fmt(now() - +x.dataset.since); });
  }
  const SCH = {
    'scr-start': () => { SC.started = true; EB.Sound.init(); const st = $('#starter'); if (st) st.remove(); try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} SC.keys.stage = null; scrUpdate(); },
    'scr-mute': () => { EB.Sound.init(); EB.Sound.toggle(); const b = $('#muteBtn'); if (b) b.innerHTML = ico(EB.Sound.muted ? 'mute' : 'sound'); },
    'scr-full': () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) {} },
    clue: v => { const c = (SC.room.board || []).find(b => b.id === v); if (!c) return; const o = document.createElement('div'); o.className = 'starter'; o.dataset.act = 'scr-close'; o.innerHTML = `<div style="width:min(46em,90vw);font-size:clamp(13px,1.05vw,26px)">${EB.clueCard(c)}</div>`; $('#scr').appendChild(o); },
    'scr-close': (v, el) => el.remove()
  };
  function scrSubscribe() {
    (SC.unsub || []).forEach(u => { try { u(); } catch (e) {} });
    SC.room = null; SC.sec = { names: {} }; SC.players = {}; SC.keys = {};
    const c = SC.code;
    SC.unsub = [
      R(c).onSnapshot(s => {
        if (!s.exists) { $('#stage').innerHTML = `<div class="st st-big"><div><h1>방을 찾을 수 없어요</h1><p>방 코드 ${esc(c)}를 확인해 주세요.</p></div></div>`; return; }
        const d = s.data();
        if (d.phase === 'closed' && /^[A-Z0-9]{5}$/.test(d.next || '') && d.next !== c) { SC.code = d.next; LS.set('eb.scrcode', SC.code); history.replaceState(null, '', '?screen#' + SC.code); return scrSubscribe(); }
        SC.room = d; scrUpdate();
      }, e => { $('#stage').innerHTML = `<div class="st st-big"><div><h1>연결 오류</h1><p>${esc(errText(e))}</p></div></div>`; }),
      SEC(c).onSnapshot(s => { SC.sec = s.exists ? s.data() : { names: {} }; SC.sec.names = SC.sec.names || {}; SC.sec.cast = SC.sec.cast || {}; scrUpdate(); }, () => {}),
      PC(c).onSnapshot(q => { const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); SC.players = o; scrUpdate(); }, () => {})
    ];
  }
  async function scrBoot() {
    document.body.className = 'mode-scr';
    SC.code = hashCode() || LS.get('eb.scrcode', '');
    if (!/^[A-Z0-9]{5}$/.test(SC.code)) {
      document.body.className = 'mode-home';
      $('#app').innerHTML = `<div class="home"><a class="back" href="./">← 처음 화면</a><div class="home-hero"><h1 class="hh">진행 화면</h1><div class="sub">노트북 · TV용</div><p>심판 조종 화면에 나온 방 코드를 넣어 주세요.</p></div><form class="card stack" data-form="scr"><input name="code" maxlength="5" placeholder="방 코드 5자리" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em" aria-label="방 코드"><button class="btn pri big">진행 화면 열기</button></form></div>`;
      return;
    }
    LS.set('eb.scrcode', SC.code);
    scrShell();
    const b = await waitBogem();
    if (!b.db) { $('#stage').innerHTML = `<div class="st st-big"><div><h1>연결할 수 없어요</h1><p>새로고침해 주세요.</p></div></div>`; return; }
    db = b.db; fb = b.fb;
    scrSubscribe();
    setInterval(scrTick, 250);
  }

  /* =====================================================================
     플레이어 화면
     ===================================================================== */
  const PL = { code: LS.get('eb.code', null), room: null, sec: null, role: null, book: null, bookErr: false, tab: 'book', open: new Set(['이 게임에 온 진짜 이유']), msg: '', busy: false, seen: 0, viewer: null, threads: {}, chat: null, myVote: null, pick: null, draft: {}, modal: null, unread: {}, toastT: null, subs: {}, joined: null };
  const epKey = () => PL.code + (PL.room && PL.room.ep ? '.' + PL.room.ep : '');
  const opened = () => LS.get('eb.opened.' + epKey(), false);
  function plMyRole() { const c = PL.sec && PL.sec.cast || {}; return Object.keys(c).find(r => c[r] === uid) || null; }
  const myAns = () => { const v = PL.myVote; if (!v || !PL.room || !PL.room.q || v.q !== PL.room.q.id) return undefined; return v.a; };
  function plSubscribe() {
    Object.values(PL.subs).forEach(u => { try { u(); } catch (e) {} }); PL.subs = {};
    const c = PL.code;
    PL.seen = LS.get('eb.seen.' + c, 0);
    PL.subs.room = R(c).onSnapshot(s => { if (!s.exists && !(s.metadata && s.metadata.fromCache)) { PL.room = false; plRender(); return; } const prev = PL.room; PL.room = s.data(); plOnRoom(prev); }, e => { PL.msg = errText(e); plRender(); });
    PL.subs.sec = SEC(c).onSnapshot(s => { PL.sec = s.exists ? s.data() : { cast: {} }; const r = plMyRole(); if (r !== PL.role) { PL.role = r; plRoleSub(); } plRender(); }, () => {});
    PL.subs.me = P(c, me.id).onSnapshot(s => { if (PL.joined === true && !s.exists) PL.msg = '심판이 입장 목록을 비웠어요. 이름을 확인하고 다시 입장해 주세요.'; PL.joined = s.exists; plRender(); }, () => {});
  }
  function plRoleSub() {
    ['book', 'vote'].forEach(k => { if (PL.subs[k]) { try { PL.subs[k](); } catch (e) {} delete PL.subs[k]; } });
    PL.book = null; PL.bookErr = false; PL.myVote = null;
    if (!PL.role) return;
    PL.subs.book = ROLE(PL.code, PL.role).onSnapshot(s => {
      const old = PL.book; PL.book = s.exists ? s.data() : null;
      if (old && PL.book && !old.p2 && PL.book.p2) { PL.tab = 'book'; plToast('책자 2부가 열렸어요', '그 밤의 기억 · 혼자 읽어 주세요'); vibrate([80, 60, 80]); }
      if (old && PL.book && !old.mirror && PL.book.mirror) { PL.tab = 'book'; plToast('나만 보는 기록', '말을 바꾼 순간이 여기에만 적혀 있어요'); vibrate(60); }
      plRender();
    }, () => { PL.bookErr = true; plRender(); });
    PL.subs.vote = VOTE(PL.code, PL.role).onSnapshot(s => { let v = null; if (s.exists) { try { v = JSON.parse(s.data().to); } catch (e) {} } PL.myVote = v; plRender(); }, () => {});
  }
  function plOnRoom(prev) {
    const room = PL.room;
    if (room.phase === 'closed') { LS.del('eb.code'); PL.chat = null; PL.viewer = null; PL.modal = null; return plRender(); }
    if (prev && (prev.ep || 0) !== (room.ep || 0)) {
      Object.keys(PL.subs).filter(k => k.startsWith('t_')).forEach(k => { try { PL.subs[k](); } catch (e) {} delete PL.subs[k]; });
      PL.threads = {}; PL.unread = {}; PL.chat = null; PL.viewer = null; PL.modal = null; PL.pick = null; PL.draft = {}; PL.tab = 'book';
      PL.seen = 0; LS.set('eb.seen.' + PL.code, 0);
      plToast('처음부터 다시', '심판이 게임을 처음으로 되돌렸어요'); vibrate(80);
      prev = null;
    }
    const n = (room.board || []).length, pn = prev ? (prev.board || []).length : n;
    if (prev && n > pn) { plToast(`새 증거 ${n - pn}개`, room.board[n - 1].title); vibrate(60); }
    const mk = PL.role && room.marks ? room.marks[PL.role] || 0 : 0, pmk = PL.role && prev && prev.marks ? prev.marks[PL.role] || 0 : mk;
    if (prev && mk > pmk) { plToast('붉은 표식', `표식이 ${mk}개가 됐어요`); vibrate([100, 50, 100]); }
    // 밀담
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
      if (w.st === 'no' && pw && pw.st === 'req' && w.a === PL.role) plToast('밀담 거절', roleOf(room, w.b).name + josa(roleOf(room, w.b).name, '이', '가') + ' 지금은 어렵대요');
    });
    if (PL.modal && PL.modal.k === 'incoming') { const w = (room.wh || {})[PL.modal.tid]; if (!w || w.st !== 'req') PL.modal = null; }
    if (PL.chat) { const w = (room.wh || {})[PL.chat]; if (w && w.st === 'end' && prev && prev.wh && prev.wh[PL.chat] && prev.wh[PL.chat].st === 'on') { PL.chat = null; plToast('밀담이 끝났어요', '대화 기록은 밀담 탭에 남아 있어요'); } }
    // 새 질문이 열리면 '선택' 탭으로
    const qid = room.q && room.q.id, pq = prev && prev.q && prev.q.id;
    if (qid && qid !== pq) { PL.tab = 'act'; PL.chat = null; PL.viewer = null; PL.modal = null; PL.pick = null; PL.draft = {}; vibrate(100); }
    if (!qid && PL.tab === 'act' && pq) PL.tab = 'book';
    plRender();
  }
  function plToast(t, s) {
    clearTimeout(PL.toastT);
    let el = $('#toast'); if (el) el.remove();
    el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `<div><b>${esc(t)}</b><br><span>${esc(s)}</span></div>`;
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
      await ref.set({ name, joined: cur.exists && cur.data().joined || now(), uid, kind: 'player', opened: cur.exists && cur.data().opened || false });
      me.name = name; LS.set('eb.name', name); PL.code = code; LS.set('eb.code', code);
      history.replaceState(null, '', location.pathname + '#' + code);
      PL.busy = false; plSubscribe();
    } catch (e) { PL.busy = false; PL.msg = errText(e); plRender(); }
  }
  function plLeave() { Object.values(PL.subs).forEach(u => { try { u(); } catch (e) {} }); PL.subs = {}; PL.code = null; LS.del('eb.code'); PL.room = null; PL.sec = null; PL.role = null; PL.book = null; PL.joined = null; PL.threads = {}; PL.unread = {}; PL.chat = PL.viewer = PL.modal = PL.pick = null; PL.myVote = null; PL.tab = 'book'; history.replaceState(null, '', location.pathname); plRender(); }
  // 답 보내기: 비밀 투표함에는 내 답, 공개 방에는 '답했음'만
  async function plAnswer(a) {
    const q = PL.room && PL.room.q; if (!q || !PL.role) return;
    try {
      await VOTE(PL.code, PL.role).set({ to: JSON.stringify({ q: q.id, a }), at: now() });
      await txDoc(R(PL.code), g => { if (!g.q || g.q.id !== q.id) return '이미 마감됐어요'; g.ans = g.ans || {}; g.ans[PL.role] = q.id; return true; });
      PL.pick = null; vibrate(60); plRender();
    } catch (e) { plToast('보내지 못했어요', e.msg || errText(e)); }
  }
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
  // 화면
  function plHome() {
    const h = hashCode();
    return `<div class="home"><a class="back" href="../">← 보겜 월드</a><div class="home-hero"><div class="sub">7인 토론 서바이벌</div><h1 class="hh">우린 앞으로<br>어떻게 살아가야<br>하는가</h1><p>눈에 갇힌 산속 연수원, 상금 8억. 사흘 동안 말로 싸우고, 넷째 날 정오에 한 사람을 고른다. 서로를 안다고 믿었던 일곱 명, 그리고 작년 우승자 8번.</p></div>
<form class="card stack" data-form="join"><h2>플레이어로 입장</h2><label class="lbl" for="jc">방 코드</label><input id="jc" name="code" maxlength="5" value="${esc(h || PL.code || '')}" placeholder="진행 화면에 나온 5자리" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em"><label class="lbl" for="jn">이름</label><input id="jn" name="name" maxlength="12" value="${esc(me.name)}" placeholder="내 이름" autocomplete="off"><button class="btn pri big" ${PL.busy ? 'disabled' : ''}>${PL.busy ? '들어가는 중…' : '입장하기'}</button>${PL.msg ? `<p class="msg" role="alert">${esc(PL.msg)}</p>` : ''}</form>
<div class="home-b"><a class="btn" href="?gm">${ico('key')}<span>심판으로 진행하기<small>보겜 월드 주인 전용 · 조종 화면</small></span></a><a class="btn" href="?screen">${ico('tv')}<span>진행 화면 열기<small>노트북을 TV에 연결해서 띄우는 화면</small></span></a></div></div>`;
  }
  function plHeader() {
    const room = PL.room, s = room.scene || {}, t = room.timer, r = PL.role ? roleOf(room, PL.role) : null, mk = r ? (room.marks || {})[r.id] || 0 : 0;
    const where = s.type === 'lobby' || room.si < 0 ? '입장 대기' : s.day >= 5 ? '엔딩' : (DAYS[s.day] || '') + (s.type === 'night' ? ' 밤' : '');
    return `<header class="ph-hd">${r ? `<span class="hd-no" style="--c:${esc(r.color)}">${esc(r.no)}</span>` : ''}<div><div class="t">${r ? esc(r.name) : '은백 연수원'}</div><div class="s">${esc(where)}${r && mk ? ` · <b class="red">표식 ${mk}</b>` : ''}</div></div><span class="tm" data-tm ${t ? '' : 'hidden'}></span></header>`;
  }
  function plWatch() {
    const room = PL.room, s = room.scene || {};
    if (s.type === 'brief') return `<div class="watch">${ico('book')}<div><b>책자를 읽는 시간이에요</b><span>남에게 화면을 보여 주지 마세요</span></div></div>`;
    if (s.type === 'res' && s.dead && s.dead === PL.role) return `<div class="watch dead"><div><b>집으로 돌아가지 못했다</b><span>${esc(s.line || '')}</span></div></div>`;
    if (s.type === 'res' && s.O === 'O5' && s.pick === PL.role) return `<div class="watch dead"><div><b>너는 방금 죽었다. 친구들의 손으로.</b><span>…그리고 문이 열렸다. 8번이 걸어 들어왔다.</span></div></div>`;
    if (s.type === 'grid' && s.talk) return `<div class="watch">${ico('users')}<div><b>${esc(s.title)}</b><span>휴대폰은 내려놓고 서로에게 물어보세요</span></div></div>`;
    if (s.type === 'self') { const a = PL.book && PL.book.ask; return a ? `<section class="selfq"><div class="p2-k">너에게만 하는 질문</div><p class="sq-a">${esc(a.a)}</p><p class="sq-q">${esc(a.q)}</p><p class="hint">이 질문은 이 휴대폰에만 보여요. 대답은 마음속으로만 해도 돼요.</p></section>` : `<div class="wait"><div class="spin"></div><p>질문이 오는 중…</p></div>`; }
    if (['dealres', 'decl', 'narr', 'rules', 'intro', 'day', 'morn', 'res', 'truth', 'page', 'grid', 'mask', 'speech', 'epi', 'credits'].includes(s.type) || (s.type === 'again' && s.step === 'res') || (s.type === 'deb' && (s.step === 'talk' || s.step === 'res'))) return `<div class="watch">${ico('tv')}<div><b>화면을 봐 주세요</b><span>${esc(s.title || '')}</span></div></div>`;
    return '';
  }
  function plBook() {
    const room = PL.room;
    if (!PL.role) return `<div class="wait"><div class="spin"></div><h2>${esc(me.name)} 님, 입장 완료</h2><p>심판이 역할을 정하는 중이에요.<br>역할을 받으면 봉인된 책자가 이 화면에 도착해요.</p></div>`;
    if (PL.bookErr) return `<div class="card"><h2>책자를 열 수 없어요</h2><p class="msg">서버가 책자 읽기를 막고 있어요. 심판에게 알려 주세요.</p></div>`;
    if (!PL.book) return `<div class="wait"><div class="spin"></div><p>책자를 받는 중…</p></div>`;
    const b = PL.book, r = roleOf(room, PL.role);
    if (!opened()) return `<div class="env" id="env"><div class="env-box"><p class="inv">${esc(b.invite || '')}<br><b>${esc(b.inviteLine || '')}</b></p><button class="wax" style="--c:${esc(r.color)}" data-act="pl-open" aria-label="봉인 뜯기">${esc(r.no)}</button></div><h2>${esc(r.name)}에게 온 초대장</h2><p>봉인을 누르면 책자가 열려요. 다른 사람에게 보여 주지 마세요.</p></div>`;
    let h = `<div class="bk-cover ${b.culprit ? 'culprit' : ''}">${EB.suit(r)}<div><span class="k">${b.culprit ? '당신이 범인입니다' : '참가자 책자 · 비밀'}</span><h1>${esc(b.name)}</h1><div class="tg">${esc(r.no)}번 · ${esc(b.tag)}</div></div></div>`;
    if (b.mirror) h += `<section class="mirror"><div class="p2-k">나만 보는 기록</div>${(b.mirror.flips || []).map(f => `<div class="mr"><b>${esc(DAYS[f.day])} · ${esc(f.title)}</b><p>익명으로는 <em>${esc(f.from)}</em><br>이름을 걸고는 <em>${esc(f.to)}</em></p></div>`).join('')}<p class="mr-e">${esc(b.mirror.end)}</p>${b.ask && !(room.scene && room.scene.type === 'self') ? `<div class="mr"><b>너에게만 한 질문</b><p>${esc(b.ask.a)}<br><em>${esc(b.ask.q)}</em></p></div>` : ''}</section>`;
    if (b.p2) h += `<section class="p2 ${b.culprit ? 'cu' : ''}"><div class="p2-k">책자 2부 · 그 밤의 기억</div>${md(b.p2.head)}${md(b.p2.body)}<div class="p2-tail">${md(b.p2.tail)}</div></section>`;
    if (b.note) h += `<section class="noteslip"><span class="nk">셋째 밤, 문 아래로 들어온 쪽지</span><p><time>${esc(b.note.time)}</time>, 동쪽 계단참.</p><q>${esc(b.note.line)}</q><i>— 8</i></section>`;
    h += `<div class="bk-lead" style="--c:${esc(r.color)}">${esc(b.lead)}</div>`;
    h += (b.sections || []).map(s => `<div class="bk-sec ${PL.open.has(s.h) ? 'open' : ''} ${/숨기고/.test(s.h) ? 'hot' : ''} ${/바라는/.test(s.h) ? 'goal' : ''}"><button data-act="pl-sec" data-v="${esc(s.h)}" aria-expanded="${PL.open.has(s.h)}">${esc(s.h)}</button>${md(s.md)}</div>`).join('');
    return h;
  }
  function plInfo() {
    const room = PL.room, c = room.common || {}, cast = (PL.sec && PL.sec.cast) || {};
    const live = (room.roles || []).filter(r => cast[r.id] || !Object.keys(cast).length);
    const seats = [...live.map(r => ({ r, marks: (room.marks || {})[r.id] || 0, cls: r.id === PL.role ? 'me' : '' })), ...(room.npc ? [{ r: room.npc, marks: 0, cls: 'npc' + (room.dead ? ' gone' : '') }] : [])];
    let h = `<div class="card"><h2>강당 · 표식</h2>${EB.hall(seats, { cls: 'hall-ph' })}<p class="hint">붉은 점 하나가 표식 하나. 마지막 투표에서 그 사람을 향한 한 표로 센다.</p></div>`;
    const deb = Object.entries(room.deb || {});
    if (deb.length) h += `<div class="card"><h2>토론 결과와 규칙</h2><ul class="debl">${deb.map(([d, x]) => `<li><b>${esc(x.ans)}</b>${x.tie ? ' <span class="chip">동점</span>' : ''}<span>${esc(x.eff)}</span></li>`).join('')}</ul></div>`;
    if (room.dead) h += `<div class="card red"><h2>넷째 날의 규칙</h2><p class="hint" style="margin:0 0 8px">8번이 죽었다. 상금은 사라졌다.</p><ol class="rl">${(room.newRules || []).map(x => `<li>${EB.inline(x)}</li>`).join('')}</ol></div>`;
    h += `<div class="card"><h2>처음 공지된 규칙</h2><ol class="rl">${(c.rules || []).map(x => `<li>${EB.inline(x)}</li>`).join('')}</ol></div>`;
    h += `<div class="card"><h2>은백 연수원</h2>${md(c.place)}</div>`;
    h += `<div class="card"><h2>참가자</h2><div class="plist">${[...(room.roles || []), room.npc].filter(Boolean).map(r => `<div>${EB.suit(r)}<div><b>${esc(r.npc ? '한도윤' : r.name)}</b><small>${esc(r.tag)}</small></div></div>`).join('')}</div><p class="hint">${esc(c.friends || '')}</p></div>`;
    return h;
  }
  function plEvidence() {
    const b = (PL.room.board || []).slice().reverse();
    if (!b.length) return `<div class="wait">${ico('search')}<h2>아직 공개된 증거가 없어요</h2></div>`;
    return `<p class="lbl" style="margin-bottom:8px">공개된 증거 ${b.length}개 · 누르면 크게 보여요</p><div class="ev-list">${b.map(c => EB.clueThumb(c, { act: 'pl-ev' })).join('')}</div>`;
  }
  function plWhisper() {
    const room = PL.room;
    if (!PL.role) return `<div class="wait">${ico('whisper')}<h2>역할을 받은 뒤에 밀담할 수 있어요</h2></div>`;
    const cast = PL.sec.cast || {}, my = busyOf(room, PL.role), out = pendingOut(room);
    let h = '';
    if (my) { const [tid, w] = my, o = w.a === PL.role ? w.b : w.a; h += `<button class="watch" style="width:100%;text-align:left" data-act="pl-chat" data-v="${tid}">${ico('whisper')}<div><b>${esc(roleOf(room, o).name)}와(과) 밀담 중</b><span>눌러서 대화 열기${PL.unread[tid] ? ` · 새 메시지 ${PL.unread[tid]}` : ''}</span></div></button>`; }
    else if (out) { const [tid, w] = out; h += `<div class="watch">${ico('clock')}<div><b>${esc(roleOf(room, w.b).name)}의 응답을 기다리는 중</b><span>상대가 수락하면 대화가 열려요</span></div><button class="btn sm" style="margin-left:auto" data-act="pl-cancel" data-v="${tid}">취소</button></div>`; }
    h += `<p class="lbl" style="margin:4px 0 10px">${room.whOpen ? '지금 밀담할 수 있어요. 상대를 누르면 신청해요.' : '지금은 밀담 시간이 아니에요. 자유 토론과 증거 토론 때 열려요.'}</p><div class="wh-list">`;
    (room.roles || []).filter(r => r.id !== PL.role && cast[r.id]).forEach(r => {
      const b = busyOf(room, r.id);
      const st = b ? `${roleOf(room, b[1].a === r.id ? b[1].b : b[1].a).name}와(과) 밀담 중` : '밀담 가능';
      h += `<button class="wh-p" data-act="pl-ask" data-v="${r.id}" ${!room.whOpen || my || out || b ? 'disabled' : ''}>${EB.suit(r)}<div><b>${esc(r.name)}</b><small>${esc(st)}</small></div>${ico('whisper')}</button>`;
    });
    h += `</div>`;
    const past = whOf(room).filter(([, w]) => w.st === 'end' && (w.a === PL.role || w.b === PL.role)).sort((a, b) => (b[1].end || 0) - (a[1].end || 0));
    if (past.length) h += `<p class="lbl" style="margin:18px 0 8px">지난 밀담</p><div class="wh-list">${past.map(([tid, w]) => { const o = w.a === PL.role ? w.b : w.a; return `<button class="wh-p" data-act="pl-chat" data-v="${tid}">${EB.suit(roleOf(room, o))}<div><b>${esc(roleOf(room, o).name)}</b><small>${((PL.threads[tid] || {}).msgs || []).length}개 메시지 · 끝남</small></div>${ico('book')}</button>`; }).join('')}</div>`;
    return h;
  }
  function plAct() {
    const room = PL.room, q = room.q;
    if (!PL.role) return '';
    if (!q) return `<div class="wait">${ico('hand')}<h2>지금은 고를 것이 없어요</h2><p>토론 투표와 밤의 선택이 열리면 여기로 와요.</p></div>`;
    const mine = myAns(), cast = PL.sec.cast || {}, others = (room.roles || []).filter(r => r.id !== PL.role && cast[r.id]);
    const sent = mine !== undefined ? `<p class="sent">${ico('check')} 보냈어요. 마감 전까지는 바꿀 수 있어요.</p>` : '';
    if (q.kind === 'deb') {
      const pick = PL.pick || mine;
      return `<div class="card qd"><div class="qk">${esc(q.title)} · ${q.round === 1 ? '1차 투표 · 익명' : '최종 투표 · 기명'}</div><h2 class="qq">${esc(q.q)}</h2>${q.ex ? `<p class="qex">${esc(q.ex)}</p>` : ''}<div class="ab2"><button class="${pick === 'a' ? 'sel' : ''}" data-act="pl-pick" data-v="a">${esc(q.a)}</button><button class="${pick === 'b' ? 'sel' : ''}" data-act="pl-pick" data-v="b">${esc(q.b)}</button></div><button class="btn pri big" data-act="pl-send" data-v="deb" ${PL.pick && PL.pick !== mine ? '' : 'disabled'}>${PL.pick && PL.pick !== mine ? esc(PL.pick === 'a' ? q.a : q.b) + ' 보내기' : mine !== undefined ? '보냈어요' : '한쪽을 고르세요'}</button>${sent}<p class="hint">${q.round === 1 ? 'TV에는 숫자만 나와요. 토론 뒤에 최종 투표가 한 번 더 있어요.' : q.d === 'd4' ? '이름이 공개돼요. 이번 토론에는 표식이 없어요.' : '이름이 공개돼요. 소수 편이면 붉은 표식을 받아요. 고르지 않아도 표식을 받아요.'}</p></div>`;
    }
    const mk = (room.marks || {})[PL.role] || 0;
    if (q.kind === 'n1' || q.kind === 'n2') {
      if (!mk && !q.tempt) return `<div class="card night"><div class="qk">${esc(q.title)}</div><p class="nightq">${esc(q.quiet)}</p><button class="btn big" data-act="pl-quiet" ${mine !== undefined ? 'disabled' : ''}>${mine !== undefined ? '눈을 감았어요' : '알겠다, 눈을 감는다'}</button></div>`;
      if (q.kind === 'n1') {
        // 앞의 mk개까지는 내 표식, 그다음부터는 새 표식
        const ex = q.extra | 0, lim = mk + ex, g = PL.draft.g || (mine && mine.g) || {}, used = Object.values(g).reduce((a, b) => a + b, 0), fresh = Math.max(0, used - mk);
        const act = !used ? (q.tempt ? '아무에게도 씌우지 않는다' : '넘기지 않는다') : q.tempt ? '표식을 씌운다' : fresh ? '넘기고, 하나 더 씌운다' : `표식 ${used}개 넘기기`;
        const say = o => Object.entries(o).filter(([, n]) => n).map(([r, n]) => `${esc(roleOf(room, r).name)}에게 ${n}개`).join(', ');
        return `<div class="card night"><div class="qk">${esc(q.title)}${mk ? ` · 표식 ${mk}개` : ''}</div><p class="nightq">${esc(q.offer)}</p>${q.plus ? `<p class="nightq plus">${esc(q.plus)}</p>` : ''}<p class="hint">${q.tempt ? '고를 수 있는 사람은 <b>한 명</b>' : ex ? `첫 <b>${mk}개</b>는 네 표식, 그다음 <b>1개</b>는 새 표식이에요` : `오늘 밤 넘길 수 있는 표식: <b>${lim}개</b>`}</p><div class="give">${others.map(r => `<div class="gv">${EB.suit(r)}<b>${esc(r.name)}</b><div class="stp"><button data-act="pl-give" data-v="${r.id}:-1" ${!(g[r.id] > 0) ? 'disabled' : ''} aria-label="빼기">−</button><span>${g[r.id] || 0}</span><button data-act="pl-give" data-v="${r.id}:1" ${used >= lim ? 'disabled' : ''} aria-label="더하기">+</button></div></div>`).join('')}</div><button class="btn red big" data-act="pl-send" data-v="n1">${act}</button>${sent && mine && mine.g ? `<p class="sent">${ico('check')} ${say(mine.g) || (q.tempt ? '씌우지 않음' : '넘기지 않음')} · 마감 전까지 바꿀 수 있어요</p>` : ''}</div>`;
      }
      const t = PL.pick || (mine && mine.acc ? mine.t : null);
      return `<div class="card night"><div class="qk">${esc(q.title)} · 표식 ${mk}개</div><p class="nightq">${esc(q.offer)}</p><div class="vote-g">${others.map(r => `<button class="vote-c ${t === r.id ? 'sel' : ''}" data-act="pl-pick" data-v="${r.id}">${EB.suit(r)}<b>${esc(r.name)}</b></button>`).join('')}</div><button class="btn red big" data-act="pl-send" data-v="n2acc" ${t ? '' : 'disabled'} style="margin-top:12px">${t ? esc(roleOf(room, t).name) + '의 신청서를 내놓는다' : '누구의 신청서인지 고르세요'}</button><button class="btn big" data-act="pl-send" data-v="n2no" style="margin-top:8px">거절한다</button>${mine !== undefined ? `<p class="sent">${ico('check')} ${mine.acc ? esc(roleOf(room, mine.t).name) + '의 신청서를 내놓기로 했어요' : '거절했어요'} · 마감 전까지 바꿀 수 있어요</p>` : ''}</div>`;
    }
    if (q.kind === 'n3') {
      const note = PL.book && PL.book.note, pick = PL.pick || mine;
      return `<div class="card night"><div class="qk">${esc(q.title)}</div><p class="nightq">${esc(q.lead)}</p>${note ? `<div class="noteslip big"><p><time>${esc(note.time)}</time>, 동쪽 계단참.</p><q>${esc(note.line)}</q><i>— 8</i></div>` : '<div class="wait"><div class="spin"></div><p>쪽지가 오는 중…</p></div>'}<div class="ch3">${(q.choices || []).map((c, i) => `<button class="${pick === i + 1 ? 'sel' : ''} ${i === 2 ? 'dark' : ''}" data-act="pl-pick" data-v="${i + 1}"><b>${esc(c)}</b><span>${esc((q.sub || [])[i] || '')}</span></button>`).join('')}</div><button class="btn red big" data-act="pl-send" data-v="n3" ${PL.pick && PL.pick !== mine ? '' : 'disabled'}>${mine !== undefined && !(PL.pick && PL.pick !== mine) ? '정했어요' : '이걸로 정한다'}</button>${mine !== undefined ? `<p class="sent">${ico('check')} "${esc(q.choices[mine - 1])}" · 마감 전까지 바꿀 수 있어요</p>` : ''}</div>`;
    }
    if (q.kind === 'offer') {
      const to = (q.to || {})[PL.role], tn = to ? roleOf(room, to).name : '', t = q.t || {}, ya = mine && mine.acc, na = mine && !mine.acc;
      return `<div class="card night offer"><div class="qk">${esc(q.title)}</div><p class="nightq">${esc(t.lead)}</p><div class="of-to">${to ? EB.suit(roleOf(room, to)) : ''}<div class="of-t">${EB.inline(fill(t.offer, { to: tn }))}</div></div><p class="hint">${esc(t.void)}</p><div class="ch3"><button class="dark ${ya ? 'sel' : ''}" data-act="pl-send" data-v="ofyes"><b>${esc(t.yes)}</b><span>${esc(fill(t.yesSub, { to: tn }))}</span></button><button class="${na ? 'sel' : ''}" data-act="pl-send" data-v="ofno"><b>${esc(t.no)}</b><span>${esc(t.noSub)}</span></button></div>${mine !== undefined ? `<p class="sent">${ico('check')} ${ya ? '받아들였어요' : '거절했어요'} · 투표가 열리기 전까지 바꿀 수 있어요</p>` : ''}</div>`;
    }
    if (q.kind === 're') {
      const pick = PL.pick || mine;
      return `<div class="card qd"><div class="qk">${esc(q.title)}</div><p class="againp">${esc(q.sub)}</p><h2 class="qq">${esc(q.q)}</h2><div class="ab2"><button class="${pick === 'a' ? 'sel' : ''}" data-act="pl-pick" data-v="a">${esc(q.a)}</button><button class="${pick === 'b' ? 'sel' : ''}" data-act="pl-pick" data-v="b">${esc(q.b)}</button></div><button class="btn pri big" data-act="pl-send" data-v="deb" ${PL.pick && PL.pick !== mine ? '' : 'disabled'}>${PL.pick && PL.pick !== mine ? esc(PL.pick === 'a' ? q.a : q.b) + ' 보내기' : mine !== undefined ? '보냈어요' : '한쪽을 고르세요'}</button>${sent}<p class="hint">모두 답하면 첫째 날의 답과 나란히 TV에 나와요.</p></div>`;
    }
    if (q.kind === 'fin' && PL.book && PL.book.deal) {
      const d = PL.book.deal;
      return `<div class="card night offer"><div class="qk">${q.again ? '재투표' : '최종 투표'} · 약속한 표</div><div class="of-to">${EB.suit(roleOf(room, d.to))}<div class="of-t">${EB.inline(d.t)}</div></div><button class="btn red big" data-act="pl-send" data-v="finDeal" ${mine !== undefined ? 'disabled' : ''}>${mine !== undefined ? '투표했어요' : '투표함에 넣는다'}</button><p class="hint">제안을 받아들였기 때문에 다른 사람을 고를 수 없어요.</p></div>`;
    }
    if (q.kind === 'fin') {
      const pick = PL.pick || mine;
      return `<div class="card"><div class="qk">${q.again ? '재투표' : '최종 투표'} · ${q.anon ? '무기명' : '기명'}</div><h2>8번을 죽인 사람은 누구인가</h2><p class="hint" style="margin:0 0 12px">틀리면 지목된 사람이 대신 죽고 범인은 상금을 갖고 나간다. 범인이 없다고 생각하면 "범인 없음".</p><div class="vote-g">${others.map(r => `<button class="vote-c ${pick === r.id ? 'sel' : ''}" data-act="pl-pick" data-v="${r.id}">${EB.suit(r)}<b>${esc(r.name)}</b><small>${(room.marks || {})[r.id] ? '표식 ' + room.marks[r.id] : ''}</small></button>`).join('')}<button class="vote-c none ${pick === 'none' ? 'sel' : ''}" data-act="pl-pick" data-v="none"><span class="nonebox">범인<br>없음</span><b>범인 없음</b></button></div><button class="btn red big" style="margin-top:14px" data-act="pl-send" data-v="fin" ${PL.pick && PL.pick !== mine ? '' : 'disabled'}>${PL.pick && PL.pick !== mine ? (PL.pick === 'none' ? '범인 없음으로 투표' : esc(roleOf(room, PL.pick).name) + josa(roleOf(room, PL.pick).name, '을', '를') + ' 지목') : mine !== undefined ? '투표했어요' : '한 명을 고르세요'}</button>${mine !== undefined ? `<p class="sent">${ico('check')} ${mine === 'none' ? '범인 없음' : esc(roleOf(room, mine).name)} · 마감 전까지 바꿀 수 있어요</p>` : ''}</div>`;
    }
    if (q.kind === 'ret') {
      const r = roleOf(room, PL.role), nm2 = me.name || r.name, done = mine !== undefined;
      return `<div class="card night retc ${done ? 'off' : ''}"><div class="qk">${esc(q.title)}</div>${EB.suit(r)}<p class="nightq">${done ? `${esc(r.no)}번은 여기에 두고 간다.<br>이제 너는 <b>${esc(nm2)}</b>.` : `너는 사흘 동안 ${esc(r.no)}번이었다.<br>이제 돌려줘도 된다.`}</p><button class="btn pri big" data-act="pl-send" data-v="ret" ${done ? 'disabled' : ''}>${done ? '돌려줬어요' : '번호 돌려주기'}</button></div>`;
    }
    if (q.kind === 'last') {
      return `<div class="card"><div class="qk">마지막 질문</div><h2 class="qq">${esc(q.q)}</h2><form data-form="last" class="stack"><textarea name="t" rows="3" maxlength="60" placeholder="한 줄로 적어 주세요 (60자)">${esc(typeof mine === 'string' ? mine : '')}</textarea><button class="btn pri big">보내기</button></form>${mine !== undefined ? `<p class="sent">${ico('check')} 보냈어요. 크레딧에 이름과 함께 나와요.</p>` : ''}</div>`;
    }
    return '';
  }
  function plTabs() {
    const room = PL.room, newEv = Math.max(0, (room.board || []).length - PL.seen), unread = Object.values(PL.unread).reduce((a, b) => a + b, 0);
    const inc = PL.role && whOf(room).some(([, w]) => w.st === 'req' && w.b === PL.role);
    const tabs = [['book', '책자', 'book', PL.book && PL.book.p2 && !LS.get('eb.p2seen.' + epKey(), false) ? 1 : 0], ['info', '연수원', 'house']];
    if ((room.board || []).length) tabs.push(['ev', '증거', 'search', newEv]);
    tabs.push(['wh', '밀담', 'whisper', unread + (inc ? 1 : 0)]);
    if (room.q) tabs.push(['act', '선택', 'hand', myAns() === undefined ? 1 : 0]);
    return `<nav class="ph-tabs" style="--n:${tabs.length}" aria-label="메뉴">${tabs.map(([k, l, i, n]) => `<button class="${PL.tab === k ? 'on' : ''} ${k === 'act' ? 'act' : ''}" data-act="pl-tab" data-v="${k}" aria-current="${PL.tab === k}">${ico(i)}<span>${l}</span>${n ? `<span class="dot">${n}</span>` : ''}</button>`).join('')}</nav>`;
  }
  function plChat() {
    const room = PL.room, tid = PL.chat, w = (room.wh || {})[tid]; if (!w) return '';
    const o = w.a === PL.role ? w.b : w.a, r = roleOf(room, o), live = w.st === 'on';
    return `<div class="chat" role="dialog" aria-label="${esc(r.name)}와 밀담"><div class="chat-hd"><button class="btn sm ghost" data-act="pl-chatclose" aria-label="닫기">${ico('prev')}</button>${EB.suit(r)}<div><b>${esc(r.name)}</b><small>${live ? '밀담 중 · 둘만 볼 수 있어요' : '끝난 밀담'}</small></div>${live ? `<button class="btn sm" data-act="pl-end" data-v="${tid}">끝내기</button>` : ''}</div>
<div class="chat-bd" id="chatbd"><div class="sys">${live ? '속삭이듯 짧게. 이 대화는 두 사람만 볼 수 있어요.' : '이 밀담은 끝났어요.'}</div><div id="chatmsgs" class="msgs"></div></div>
${live ? `<form class="chat-ft" data-form="chat"><textarea name="t" rows="1" maxlength="500" placeholder="메시지" aria-label="메시지"></textarea><button class="btn pri">보내기</button></form>` : ''}</div>`;
  }
  function plModal() {
    const room = PL.room, m = PL.modal; if (!m) return '';
    if (m.k === 'ask') { const r = roleOf(room, m.v); return `<div class="modal"><div class="modal-box">${EB.suit(r)}<h2>${esc(r.name)}에게 밀담 신청</h2><p>상대가 수락하면 둘만의 대화가 열려요. 누가 누구와 밀담하는지는 진행 화면에 보여요.</p><div class="row"><button class="btn" data-act="pl-modalx">취소</button><button class="btn pri" data-act="pl-askgo" data-v="${m.v}">신청하기</button></div></div></div>`; }
    if (m.k === 'incoming') { const w = (room.wh || {})[m.tid]; if (!w) return ''; const r = roleOf(room, w.a); return `<div class="modal"><div class="modal-box">${EB.suit(r)}<h2>${esc(r.name)}${josa(r.name, '이', '가')} 밀담을 신청했어요</h2><p>수락하면 바로 둘만의 대화가 열려요.</p><div class="row"><button class="btn" data-act="pl-reply" data-v="no:${m.tid}">거절</button><button class="btn pri" data-act="pl-reply" data-v="yes:${m.tid}">수락</button></div></div></div>`; }
    return '';
  }
  function plViewer() {
    const b = PL.room.board || [], i = PL.viewer; if (i == null || !b[i]) return '';
    return `<div class="ev-viewer" role="dialog" aria-label="증거 보기"><div class="vh"><button class="btn sm ghost" data-act="pl-vclose">${ico('x')} 닫기</button><span class="lbl" style="margin-left:auto">${i + 1} / ${b.length}</span></div><div class="vb">${EB.clueCard(b[i])}</div><div class="vf"><button class="btn" data-act="pl-vgo" data-v="${i - 1}" ${i <= 0 ? 'disabled' : ''}>${ico('prev')} 이전</button><button class="btn" data-act="pl-vgo" data-v="${i + 1}" ${i >= b.length - 1 ? 'disabled' : ''}>다음 ${ico('next')}</button></div></div>`;
  }
  let plQ = false, lastMain = '', lastChat = '', lastChatMsgs = '', lastModal = '', lastViewer = '';
  function plRender() { if (plQ) return; plQ = true; requestAnimationFrame(() => { plQ = false; plDraw(); }); }
  function layer(id) { let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); } return el; }
  function plDraw() {
    const app = $('#app');
    if (MODE !== 'ph') return;
    if (PTR.down) { PTR.later = plRender; return; }
    const ae = document.activeElement;
    if (ae && ae.tagName === 'TEXTAREA' && ae.closest('#app')) { setTimeout(plRender, 700); return; }
    if (PL.room === false) { PL.msg = '그 방은 더 이상 없어요.'; PL.room = null; PL.code = null; LS.del('eb.code'); Object.values(PL.subs).forEach(u => { try { u(); } catch (e) {} }); PL.subs = {}; }
    if (!PL.code || PL.joined === false) {
      document.body.className = 'mode-home';
      ['chatL', 'modalL', 'viewL'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; }); lastMain = lastChat = lastModal = lastViewer = '';
      const keep = ae && ae.tagName === 'INPUT' ? ae.id : null;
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
      const html = `<div class="ph"><div class="closed"><div class="closed-t">CLOSED</div><h1>오늘은<br>여기까지예요</h1><p>함께해 줘서 고마워요. 책자와 밀담 기록은 지워졌어요.</p>${nx ? `<button class="btn pri big" data-act="pl-next" data-v="${esc(nx)}">새 게임 방 ${esc(nx)}에 입장</button>` : '<p class="sm">심판이 새 방을 만들면 여기에 입장 버튼이 생겨요.</p>'}<button class="btn big" data-act="pl-leave">처음 화면으로</button></div></div>`;
      if (html !== lastMain) { app.innerHTML = html; lastMain = html; }
      return;
    }
    if (PL.tab === 'ev') { PL.seen = (PL.room.board || []).length; LS.set('eb.seen.' + PL.code, PL.seen); }
    if (PL.tab === 'book' && PL.book && PL.book.p2) LS.set('eb.p2seen.' + epKey(), true);
    if (PL.tab === 'act' && !PL.room.q) PL.tab = 'book';
    if (PL.tab === 'ev' && !(PL.room.board || []).length) PL.tab = 'book';
    const alone = PL.tab === 'book' && PL.room.scene && PL.room.scene.type === 'self' && PL.book && PL.book.ask;
    const body = alone ? '' : PL.tab === 'book' ? plBook() : PL.tab === 'info' ? plInfo() : PL.tab === 'ev' ? plEvidence() : PL.tab === 'wh' ? plWhisper() : plAct();
    const night = PL.room.scene && PL.room.scene.type === 'night';
    const main = `<div class="ph${night ? ' nightm' : ''}">${plHeader()}<main class="ph-bd">${PL.tab === 'act' ? '' : plWatch()}${body}</main>${plTabs()}</div>`;
    if (main !== lastMain) {
      const y = window.scrollY, sameTab = app.dataset.tab === PL.tab;
      app.innerHTML = main; app.dataset.tab = PL.tab; lastMain = main; plTick();
      if (sameTab) window.scrollTo(0, y);
    }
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
    'pl-open': () => { const e = $('#env'); if (e) e.classList.add('open'); vibrate(30); setTimeout(() => { LS.set('eb.opened.' + epKey(), true); plRender(); P(PL.code, me.id).update({ opened: true }).catch(() => {}); }, 650); },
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
    'pl-pick': v => { PL.pick = /^\d$/.test(v) ? +v : v; plRender(); },
    'pl-give': v => { const [r, d] = v.split(':'); const mine = myAns(); const g = { ...(PL.draft.g || (mine && mine.g) || {}) }; g[r] = Math.max(0, (g[r] || 0) + +d); if (!g[r]) delete g[r]; PL.draft.g = g; plRender(); },
    'pl-quiet': () => plAnswer({ quiet: 1 }),
    'pl-send': v => {
      const q = PL.room.q; if (!q) return;
      if (v === 'deb' && PL.pick) return plAnswer(PL.pick);
      if (v === 'n1') { const mine = myAns(); const g = PL.draft.g || (mine && mine.g) || {}; PL.draft = {}; return plAnswer({ g }); }
      if (v === 'n2acc' && PL.pick) return plAnswer({ acc: 1, t: PL.pick });
      if (v === 'n2no') { PL.pick = null; return plAnswer({ acc: 0 }); }
      if (v === 'n3' && PL.pick) return plAnswer(PL.pick);
      if (v === 'fin' && PL.pick) return plAnswer(PL.pick);
      if (v === 'finDeal' && PL.book && PL.book.deal) return plAnswer(PL.book.deal.to);
      if (v === 'ofyes') return plAnswer({ acc: 1 });
      if (v === 'ofno') return plAnswer({ acc: 0 });
      if (v === 'ret') return plAnswer(1);
    }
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
    if (el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const f = GMH[a] || SCH[a] || PLH[a];
    if (f) { e.preventDefault(); f(v, el); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.act === 'gm-assign') { const d = gmDraft(); d[el.dataset.v] = el.value; GM.draft = d; gmRender(); }
  });
  document.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, k = f.dataset.form;
    if (k === 'join') plJoin(f.code.value, f.name.value);
    if (k === 'chat') { const v = f.t.value; f.t.value = ''; plSend(v); }
    if (k === 'last') { const v = String(f.t.value || '').trim().slice(0, 60); if (v) { f.t.blur(); plAnswer(v); } }
    if (k === 'gmlast') { GM.st.lastGm = String(f.t.value || '').trim().slice(0, 60); saveSt(); f.t.blur(); GM.flash = '저장했어요. 크레딧 맨 마지막에 나와요.'; gmRender(); setTimeout(() => { GM.flash = ''; gmRender(); }, 2500); }
    if (k === 'scr') { const c = String(f.code.value).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 5) { location.hash = c; location.reload(); } }
    if (k === 'pass') gmUnlock(String(f.pass.value).trim());
    if (k === 'admin') {
      const pw = String(f.pw.value || '').trim(); if (!pw) return;
      GM.adminErr = '';
      try { await fb.fs.setDoc(fb.fs.doc(fb.store, 'admins/' + uid), { key: pw, at: now() }); GM.admin = true; await gmUnlock(LS.get('eb.pass', '')); }
      catch (err) { GM.adminErr = '비밀번호가 맞지 않아요.'; }
      gmRender();
    }
  });
  document.addEventListener('keydown', e => {
    if (MODE === 'ph' && e.key === 'Enter' && !e.shiftKey && e.target.matches('.chat-ft textarea')) { e.preventDefault(); e.target.form.requestSubmit(); }
    if (MODE === 'gm' && GM.room && e.target === document.body && (e.key === 'ArrowRight' || e.key === ' ')) { e.preventDefault(); gmGo((GM.room.si == null ? -1 : GM.room.si) + 1); }
  });
  setInterval(() => { if (MODE === 'gm' && GM.room) gmTickNow(); }, 500);
  window.addEventListener('hashchange', () => { if (MODE === 'ph' && !PL.code) plRender(); });

  if (MODE === 'gm') gmBoot(); else if (MODE === 'scr') scrBoot(); else plBoot();
})();
