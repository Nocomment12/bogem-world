/* TV 화면: 심판 휴대폰이 보낸 장면을 크게 보여 줘요 */
(function () {
  const EB = window.EB, { $, esc, LS, ico, now } = EB;
  const TV = EB.TV = { code: null, room: null, sec: { cast: {} }, players: {}, key: '', on: false, vid: null, cueT: null, load: 0, unsub: [] };
  const T = () => TV.room;
  const who = id => { const r = T(); return (r.roles || []).find(x => x.id === id) || (id === 'wj' ? r.wj : id === 'jw' ? r.jw : null) || { id, name: '', color: '#888', hand: 'Nanum Pen Script' }; };
  const pic = (id, mood, c) => `<span class="pic ${c || ''}" style="--c:${esc(who(id).color)}"><img src="${EB.face(id, mood)}" alt="${esc(who(id).name)}"></span>`;
  // 글씨체마다 글자 크기가 달라서 비슷해 보이게 맞춘다
  const HS = { 'Nanum Brush Script': 1.42, 'East Sea Dokdo': 1.5, Dokdo: 1.24, 'Yeon Sung': 1.18 };
  const hand = id => `font-family:'${who(id).hand}','Nanum Pen Script',cursive;--hs:${HS[who(id).hand] || 1.08}`;
  const d = (n, s) => `style="--d:${(n * (s || .5)).toFixed(2)}s"`;
  const seats = () => EB.SEATS;
  const env = (e, o, t) => `<div class="env ${e.b ? 'gone' : e.e ? 'empty' : ''}" ${o || ''}>${e.b ? '<i></i>' : `<em>${e.n}</em><b>${esc(who(e.r).name)}</b>${e.e ? `<u>${esc(t || '')}</u>` : ''}`}</div>`;
  const envRow = (L, t) => { const out = []; for (let n = 1; n <= 8; n++) { const e = L.find(x => x.n === n); out.push(e ? env(e, d(n, .16), t) : `<div class="env none" ${d(n, .16)}></div>`); } return `<div class="envs">${out.join('')}</div>`; };
  const prog = (n) => `<div class="prog" id="prog">${Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
  const answered = () => { const r = T(), q = r.q; if (!q) return []; return seats().filter(x => (r.ans || {})[x] === q.id); };
  const BG = { lobby: 'bg_out', letter: 'bg_desk', note: 'bg_desk', book: 'bg_living', card: 'bg_out', alibi: 'bg_living', claim: 'bg_living', din: 'bg_table', calls: 'bg_hall', ev: 'bg_living', talk: 'bg_living', lock: 'bg_living', dawn: 'bg_living', photo: 'bg_desk', dev: 'bg_desk', blank: 'bg_desk', name: 'bg_living', nameres: 'bg_living', say: 'bg_hall', reply: 'bg_desk', said: 'bg_living', last: '' };

  const K = {
    lobby() {
      const r = T(), url = EB.pageUrl() + '#' + TV.code; let qr = '';
      try { if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } } catch (e) {}
      const by = {}; Object.entries((TV.sec || {}).cast || {}).forEach(([k, u]) => { by[u] = k; });
      const pl = Object.values(TV.players).filter(p => p.kind === 'player').sort((a, b) => (a.joined || 0) - (b.joined || 0));
      return `<div class="lob"><div class="lob-l"><h1>우린 앞으로<br>어떻게<br>살아가야 하는가</h1><p>각자 휴대폰으로 들어와 주세요.</p><div class="lob-p">${pl.map(p => `<span class="${by[p.uid] ? 'on' : ''}">${by[p.uid] ? pic(by[p.uid], '', 's') : ''}<b>${esc(p.name)}</b></span>`).join('')}</div></div><div class="join">${qr ? `<div class="qr">${qr}</div>` : ''}<b>${esc(TV.code)}</b><small id="load">${TV.load < 1 ? `영상 받는 중 ${Math.round(TV.load * 100)}%` : '준비 끝'}</small></div></div>`;
    },
    letter: s => `<div class="paper let"><p class="to" ${d(0)}>${esc(s.to)}</p><p class="pay" ${d(1, .8)}>${esc(s.pay)}</p><p style="--d:6.4s">${esc(s.intro)}</p><ol>${s.q.map((q, i) => `<li style="--d:${(9.4 + i * 1.5).toFixed(1)}s">${esc(q)}</li>`).join('')}</ol><p class="w" style="--d:22s">${esc(s.watch)}</p>${s.tail.map((t, i) => `<p class="${i === s.tail.length - 1 ? 'big' : ''}" style="--d:${24.4 + i * 2.6}s">${esc(t)}</p>`).join('')}</div>`,
    note: s => `<div class="notew"><div class="slip" style="${hand('wj')}">${s.lines.map(l => `<p>${esc(l)}</p>`).join('')}<p class="sg">${esc(s.sign)}</p></div><p class="cap">${esc(s.cap)}</p></div>`,
    book() { const r = T(); return `<div class="mid"><h2>각자 휴대폰에서 책자를 읽는다</h2><p class="sub">화면은 보여 주지 않는다. 말은 마음대로 해도 된다. 거짓말도 된다.</p><div class="rowp" id="live">${bookRow()}</div></div>`; },
    card: s => `<div class="mid card0"><h1>${esc(s.t)}</h1><p class="sub">${esc(s.s || '')}</p></div>`,
    alibi: s => `<div class="wide"><p class="lead">${esc(s.head)}</p><div class="alib">${s.rows.map(([r, t], i) => `<div ${d(i + 1, .7)}><span class="ps">${r.map(x => pic(x)).join('')}</span><b>${r.map(x => esc(who(x).name)).join(', ')}</b><q>${esc(t)}</q></div>`).join('')}</div></div>`,
    claim: s => `<div class="wide"><h2>${esc(s.L.h)}</h2><div class="clm" id="live">${claimRows(s)}</div></div>`,
    din: s => `<div class="mid"><p class="ask">${pic('wj', 'smile', 'l')}<q>${esc(s.t)}</q></p><div class="yn" id="live">${dinRow(s)}</div></div>`,
    calls: s => `<div class="mid">${s.who ? `<p class="call0">${pic('wj', '', 'l')}<i></i>${pic(s.who, 'sad', 'l')}</p><h2>${esc(EB.fill(s.L.a, { n: who(s.who).name }))}</h2>` : `<h2>${esc(s.L.b)}</h2>`}<p class="sub">${esc(s.L.c)}</p><div class="rowp">${seats().map(r => `<span class="${(s.done || []).includes(r) ? 'on' : ''}">${pic(r)}<b>${esc(who(r).name)}</b></span>`).join('')}</div></div>`,
    night: s => `<div class="nig"><h2>${esc(s.t)}</h2><p class="sub">${{ a: '휴대폰에서 고른다', b: '모두 한 번 더 고른다', c: '각자 휴대폰을 읽는다' }[s.c[2]]}</p>${prog(answered().length)}</div>`,
    ev: s => `<div class="wide"><h2>${esc(s.L.h)}</h2>${envRow(s.env, s.L.e)}<div class="ev2"><p ${d(4, .6)}><b>${esc(s.L.a)}</b></p><p ${d(6, .6)}>${s.steps ? `<span class="feet">${'<i></i>'.repeat(s.steps)}</span>` : ''}${esc(s.steps ? EB.fill(s.L.b, { n: s.steps }) : s.L.b0)}</p>${s.rep ? `<p class="rep" ${d(8, .6)}><b>${esc(s.rep)}</b></p>` : ''}</div></div>`,
    talk: s => `<div class="wide talk"><div class="tp">${s.topics.map(([a, b], i) => `<div ${d(i + 1, .4)}><h3>${esc(a)}</h3><p>${esc(b)}</p></div>`).join('')}</div>${envRow(s.env, s.L.e)}<p class="ft0">${esc(s.steps ? EB.fill(s.L.b, { n: s.steps }) : s.L.b0)}</p></div>`,
    lock: s => `<div class="mid">${s.lines.map(l => `<p class="lead">${esc(l)}</p>`).join('')}<h2>${esc(s.t)}</h2>${prog(answered().length)}</div>`,
    dawn: s => `<div class="wide"><h2>${esc(s.L.h)}</h2>${envRow(s.env, s.L.e)}<div class="ev2"><p ${d(4, .6)}>${esc(s.gone.length ? EB.fill(s.L.a, { n: s.gone.length }) : s.L.a0)}</p>${s.door === 'none' ? '' : `<p ${d(6, .6)}><b>${esc(s.L[s.door])}</b></p>`}${s.lines.map(l => `<p class="lead" ${d(9, .6)}>${esc(l)}</p>`).join('')}</div></div>`,
    photo: s => `<div class="phs"><div class="frame ${s.img ? '' : 'no'}">${s.img ? `<img ${EB.mAttr(s.img)} alt="">` : `<span>${esc(s.L.no)}</span>`}</div><div class="phc"><em>${s.no}번</em><h2>${esc(s.time)}</h2><p>${esc(s.place)}</p>${s.img ? `<div class="ph1">${pic(s.who, 'sad')}<b>${esc(who(s.who).name)}</b><small>${esc(s.L.one)}</small></div>` : ''}</div></div>`,
    dev: s => `<div class="wide"><p class="lead">${s.lines.map(esc).join(' ')}</p><table class="devt"><thead><tr>${s.L.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${s.rows.map((r, i) => `<tr ${d(i + 1, .35)}>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>${s.bank ? `<div class="bank" ${d(11, .35)}><h3>${esc(s.bank.h)}</h3>${s.bank.rows.map(([a, b]) => `<p><span>${esc(a)}</span><b>${esc(b)}</b></p>`).join('')}</div>` : ''}</div>`,
    blank: s => `<div class="wide"><div class="blk">${s.cards.map((c, i) => `<div class="${c.off ? 'off' : ''}" ${d(i + 1, .5)}><div class="bi">${c.off ? `<span>${esc(s.L.off)}</span>` : c.no ? `<span>${esc(s.L.no)}</span>` : c.note ? `<div class="slip s" style="${hand('wj')}">${s.note.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : `<img ${EB.mAttr(c.img)} alt="">`}</div><time>${esc(c.t)}</time><p>${c.off ? '' : esc(c.l)}</p>${c.off ? '' : '<u></u>'}</div>`).join('')}</div></div>`,
    name: s => `<div class="mid"><h2>${esc(s.t)}</h2><p class="sub">휴대폰에서 이름 하나를 고른다.</p>${prog(answered().length)}</div>`,
    nameres: s => `<div class="mid"><h2>${esc(s.t)}</h2><div class="cnt">${s.rows.map(([r, n], i) => `<span ${d(i + 1, .6)}>${pic(r, '', 'l')}<b>${esc(who(r).name)}</b><em>${n}명</em></span>`).join('')}</div></div>`,
    say: s => `<div class="mid"><h2>${esc(s.L.h)}</h2><p class="sub">${esc(s.L.s)}</p>${prog(answered().length)}</div>`,
    reply: s => `<div class="paper rep"><h2>${esc(s.L.h)}</h2><ol>${s.q.map((q, i) => { const a = s.a[i]; return `<li style="--d:${(.6 + i * 1.3).toFixed(1)}s"><span>${esc(q)}</span><p class="${a.k}" style="${a.k === 'told' ? '' : hand(a.r || 'jw')}">${esc(a.t)}</p></li>`; }).join('')}</ol></div>`,
    end: s => `<div class="endb"><h1>${esc(s.t)}</h1>${s.l.map((l, i) => `<p style="--d:${(1.4 + i * 2.8).toFixed(1)}s">${esc(l)}</p>`).join('')}</div>`,
    rows: s => `<div class="wide"><h2>${esc(s.t)}</h2><div class="rws ${s.rows.length > 7 ? 'many' : ''}">${s.rows.map((r, i) => `<div class="${r.hot ? 'hot' : ''} ${r.good ? 'good' : ''}" ${d(i + 1, 1.1)}>${s.rows.some(x => x.t) ? `<time>${esc(r.t)}</time>` : ''}${pic(r.r, r.hot ? 'sad' : '')}<b>${esc(who(r.r).name)}</b><p>${r.x.map(x => `<span>${esc(x)}</span>`).join('')}</p></div>`).join('')}</div></div>`,
    said: s => `<div class="sad"><div class="sad-p">${pic(s.who, 'sad', 'xl')}<h2>${esc(who(s.who).name)}</h2>${s.creed ? `<div class="cr"><small>${esc(s.creed[0])}</small><p>${esc(s.creed[1])}</p></div>` : ''}</div><div class="sad-r">${s.rows.map(([q, a, x], i) => `<div style="--d:${(.4 + i * 1.8).toFixed(1)}s"><p>${esc(q)}</p><div><em class="${a}">${a === 'y' ? '그렇다' : a === 'n' ? '아니다' : '대답하지 않았다'}</em><b>${esc(x)}</b>${!i && s.why ? `<p class="why"><small>${esc(s.why[0])}</small>${esc(s.why[1])}</p>` : ''}</div></div>`).join('')}</div></div>`,
    last: s => `<div class="lst"><p style="${hand('jw')}">${esc(s.q)}</p><h1>${esc(s.t)}</h1></div>`,
    film: () => ''
  };
  const claimRows = s => { const c = T().claims || {}; return s.q.map((q, i) => { const x = c[i + 1] || (i === 7 ? { r: 'wj', t: '' } : {}); return `<div class="${x.r ? 'on' : ''}"><i>${i + 1}</i><span>${esc(q)}</span>${x.r ? pic(x.r) : '<span class="pic none"></span>'}<p style="${x.r ? hand(x.r) : ''}">${x.t ? esc(x.t) : ''}</p></div>`; }).join(''); };
  const dinRow = s => { const v = (T().din || {})[s.d] || {}; return seats().map(r => `<span class="${v[r] || ''}">${pic(r)}<b>${esc(who(r).name)}</b><em>${v[r] === 'y' ? '그렇다' : v[r] === 'n' ? '아니다' : ''}</em></span>`).join(''); };
  const bookRow = () => { const c = (TV.sec || {}).cast || {}, op = {}; Object.values(TV.players).forEach(p => { if (p.opened) op[p.uid] = 1; }); return seats().map(r => `<span class="${op[c[r]] || !c[r] ? 'on' : ''}">${pic(r)}<b>${esc(who(r).name)}</b></span>`).join(''); };

  function shell() {
    $('#app').innerHTML = `<div class="tv" id="tv"><div class="bg" id="bg"></div><video id="vid" playsinline preload="auto"></video><canvas id="snow"></canvas><div class="shade"></div><div class="stage" id="stage"></div><div class="tit" id="tit"></div><div class="subs" id="subs"></div><div class="wis" id="wis"></div><time class="clk" id="clk"></time>
<div class="ctl"><button data-act="tv-mute" id="mute" aria-label="소리 켜기, 끄기">${ico(EB.Sound.muted ? 'mute' : 'sound')}</button><button data-act="tv-full" aria-label="전체 화면">${ico('full')}</button></div>
${TV.on ? '' : `<button class="starter" id="starter" data-act="tv-start"><span>${ico('play')}<b>화면 시작</b><small>누르면 소리와 함께 전체 화면으로 열려요</small></span></button>`}</div>`;
    TV.vid = $('#vid'); snow();
  }
  function snow() {
    const cv = $('#snow'); if (!cv) return; const cx = cv.getContext('2d'); let W, H, F = [];
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; F = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.2 + .5, s: Math.random() * .7 + .25, d: Math.random() * 6.3, o: Math.random() * .5 + .15 })); };
    size(); addEventListener('resize', size); let t = 0;
    const loop = () => { if (!cv.isConnected) return; requestAnimationFrame(loop); if (cv.classList.contains('off')) return; t += .01; cx.clearRect(0, 0, W, H); cx.fillStyle = '#eef3ff'; for (const f of F) { f.y += f.s; f.x += Math.sin(t + f.d) * .3; if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; } cx.globalAlpha = f.o; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.3); cx.fill(); } };
    loop();
  }
  const subs = t => { const el = $('#subs'); if (!el) return; if (el.dataset.t === t) return; el.dataset.t = t; el.innerHTML = t ? `<span>${esc(t)}</span>` : ''; };
  let playId = 0;
  function film(s) {
    const v = TV.vid, id = ++playId, loop = s.k === 'night', cues = s.cues || []; cancelAnimationFrame(TV.cueT); subs('');
    v.loop = loop; v.muted = EB.Sound.muted; v.onended = null;
    const fall = () => { // 영상을 못 틀면 글만 차례로
      if (id !== playId) return; $('#tv').classList.remove('play'); let i = 0; const step = () => { if (id !== playId) return; if (i < cues.length) { subs(cues[i++]); setTimeout(step, 4600); } }; step();
    };
    if (!s.film) return fall();
    v.classList.remove('ready');
    EB.media(s.film).then(u => {
      if (id !== playId) return; v.src = u; v.currentTime = 0; $('#tv').classList.add('play'); v.classList.add('ready');
      v.play().catch(() => { v.muted = true; v.play().catch(fall); });
      if (loop || s.k === 'end') return;
      const at = s.film.c || [], last = () => { if (cues.length && s.film.hold !== 0) subs(cues[cues.length - 1]); }, tick = () => { if (id !== playId) return; if (v.ended) return last(); const t = v.currentTime, L = v.duration || s.film.d || 1; let cur = ''; cues.forEach((c, i) => { const [a, b] = at[i] || [L * i / cues.length, L * (i + 1) / cues.length - .3]; if (t >= a && t < b) cur = c; }); subs(cur); TV.cueT = requestAnimationFrame(tick); };
      tick(); v.onended = () => { if (id === playId) last(); };
    }).catch(fall);
  }
  function update() {
    const r = T(); if (!r || !$('#stage')) return; const tv = $('#tv');
    if (r.phase === 'closed') { stop(); $('#stage').innerHTML = `<div class="mid"><h1>오늘은 여기까지</h1><p class="sub">심판이 새 방을 만들면 이 화면이 저절로 넘어가요.</p></div>`; setBg('bg_out'); $('#tit').textContent = ''; $('#clk').textContent = ''; TV.key = 'closed'; return; }
    const s = r.s || { k: 'lobby' }, key = [r.ep || 0, s.id || s.k, s.n, s.rp || 0, s.who || '', (s.done || []).length].join('|');
    if (key !== TV.key || s.k === 'lobby') {
      const fresh = key !== TV.key; TV.key = key;
      if (fresh) {
        tv.className = 'tv k-' + s.k + (s.id ? ' s-' + s.id : ''); const hasF = s.k === 'film' || s.k === 'night' || s.k === 'end';
        $('#snow').classList.toggle('off', !['lobby', 'card'].includes(s.k)); setBg(hasF ? (s.k === 'film' ? 'bg_out' : 'bg_night') : s.k === 'rows' ? { annex: 'bg_annex', shed: 'bg_night', living: 'bg_living' }[s.bg] : BG[s.k]);
        $('#tit').textContent = s.k === 'film' || s.k === 'end' ? '' : ''; if (TV.on) sound(s);
        if (hasF) { if (TV.on) film(s); } else stop();
        const st = $('#stage'); st.classList.remove('in'); void st.offsetWidth; st.classList.add('in');
      }
      const h = (K[s.k] || (() => ''))(s); const st = $('#stage'); if (st._h !== h) { st.innerHTML = h; st._h = h; EB.hydrate(st); fit(); }
      if (fresh && s.k === 'film' && s.t) { st.innerHTML = `<h1 class="ftit">${esc(s.t)}</h1>`; st._h = ''; }
    } else {
      const L = $('#live'); let h = null; if (s.k === 'claim') h = claimRows(s); if (s.k === 'din') h = dinRow(s); if (s.k === 'book') h = bookRow();
      if (L && h != null && L._h !== h) { if (L._h && TV.on) EB.Sound.flip(); L._h = h; L.innerHTML = h; }
      const p = $('#prog'); if (p) { const n = answered().length, on = p.querySelectorAll('.on').length; if (n !== on) { [...p.children].forEach((x, i) => x.classList.toggle('on', i < n)); if (n > on && TV.on) EB.Sound.tick(); } }
    }
    const w = Object.values(r.wh || {}).filter(x => x.st === 'on'); const wh = w.map(x => `<span>${pic(x.a, '', 's')}${ico('whisper')}${pic(x.b, '', 's')}</span>`).join(''), we = $('#wis'); if (we && we._h !== wh) { we._h = wh; we.innerHTML = wh; }
  }
  function sound(s) { const S = EB.Sound; if (s.k === 'card') S.boom(); else if (s.k === 'nameres' || s.k === 'reply') S.stamp(); else if (s.k === 'photo') S.flip(); else if (s.k === 'last') S.end(); }
  const stop = () => { playId++; cancelAnimationFrame(TV.cueT); subs(''); const v = TV.vid; if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.classList.remove('ready'); } const t = $('#tv'); if (t) t.classList.remove('play'); };
  const setBg = n => { const b = $('#bg'); if (!b || b.dataset.n === (n || '')) return; b.dataset.n = n || ''; b.innerHTML = n ? `<img src="art/${n}.webp" alt="">` : ''; };
  function fit() { const st = $('#stage'); requestAnimationFrame(() => { const k = st.firstElementChild; if (!k || /ftit/.test(k.className)) return; k.style.zoom = ''; const H = innerHeight * .9, h = k.scrollHeight; if (h > H) k.style.zoom = Math.max(.5, H / h).toFixed(3); }); }
  let lt = -1;
  EB.tvTick = () => { const r = T(), el = $('#clk'); if (!r || !el) return; const t = r.phase === 'closed' ? null : r.timer, l = EB.tLeft(t); el.textContent = t ? EB.fmt(l) : ''; el.className = 'clk' + (t && l <= 10000 ? ' low' : '') + (t && !t.run ? ' off' : ''); if (t && t.run && l > 0 && l <= 5000 && TV.on) { const s = Math.ceil(l / 1000); if (s !== lt) { lt = s; EB.Sound.tick(); } } };
  // 손글씨체를 미리 불러 두기
  const fonts = () => { const s = '가각간갈감강개거건걸검것게겠결경계고곡공과관괜교구국권귀그글금기긴길까깨꺼께끝나난날남낡내너네녹놀누눈는늘다단달당대더덮데도동된두뒤드든들등따때떨또뜨라락람랑래러럴럽런럼렇레려력련로록론료루류르른를름리린림마만말맞매먼며면명모목못무문물뭐미민바박반발밤방버벽별보복본봤부분불비빌빠사산살상새색생서석선설섭성세소속손쇠수순쉬스시신실싸쏟쓰씨아안않알았앞애야약양어언얼없었에여연열영예오온올옮와왔왜요우운울움웃원위유으은을음의이인일읽임입있자작잔잘잠장재저적전절점정제조졌좀종좋주죽준줄중지직진집짜쪽찍차참창찾처천철첫청초추출치친커코크큰타태터테토통투트틀파판편포표풀프피하한할함합해했행향허현혼화확환회후훔흐흰히'; [...(T().roles || []), T().wj, T().jw].filter(Boolean).forEach(r => { try { document.fonts.load(`40px '${r.hand}'`, s).catch(() => {}); } catch (e) {} }); };
  async function preload() {
    const L = (T().pre || []).slice(), n = L.length; if (!TV.fnt) { TV.fnt = 1; fonts(); } if (TV.pre || !n) { TV.load = 1; return; } TV.pre = 1; let k = 0;
    for (const f of L) { try { await EB.prefetch(f); } catch (e) {} k++; TV.load = k / n; const e = $('#load'); if (e) e.textContent = k < n ? `영상 받는 중 ${Math.round(TV.load * 100)}%` : '준비 끝'; }
  }
  function sub() {
    TV.unsub.forEach(u => { try { u(); } catch (e) {} }); Object.assign(TV, { room: null, sec: { cast: {} }, players: {}, key: '' }); const c = TV.code;
    TV.unsub = [EB.R(c).onSnapshot(s => {
      if (!s.exists) { $('#stage').innerHTML = `<div class="mid"><h2>방을 찾을 수 없어요</h2><p class="sub">방 코드 ${esc(c)}를 확인해 주세요.</p></div>`; return; }
      const x = s.data(); if (x.phase === 'closed' && /^[A-Z0-9]{5}$/.test(x.next || '') && x.next !== c) { TV.code = x.next; LS.set('eb.scr', TV.code); history.replaceState(null, '', '?screen#' + TV.code); return sub(); }
      TV.room = x; preload(); update(); EB.tvTick();
    }, e => { $('#stage').innerHTML = `<div class="mid"><h2>연결 오류</h2><p class="sub">${esc(EB.errText(e))}</p></div>`; }),
    EB.SEC(c).onSnapshot(s => { TV.sec = s.exists ? s.data() : { cast: {} }; update(); }, () => {}),
    EB.PC(c).onSnapshot(q => { const o = {}; q.docs.forEach(x => { o[x.id] = x.data(); }); TV.players = o; update(); }, () => {})];
  }
  EB.tvBoot = async function () {
    TV.code = EB.hash() || LS.get('eb.scr', '');
    if (!/^[A-Z0-9]{5}$/.test(TV.code || '')) { document.body.className = 'm-home'; $('#app').innerHTML = `<div class="home"><a class="back" href="./">← 처음 화면</a><div class="card"><h2>TV 화면 열기</h2><p class="mute">심판 휴대폰에 나온 방 코드를 넣어 주세요.</p><form class="stack" data-form="scr"><input name="code" maxlength="5" placeholder="방 코드 5자리" autocomplete="off" class="up" aria-label="방 코드"><button class="btn pri big">열기</button></form></div></div>`; return; }
    document.body.className = 'm-tv'; LS.set('eb.scr', TV.code); shell(); const b = await EB.waitBogem();
    if (!b.db) { $('#stage').innerHTML = '<div class="mid"><h2>연결할 수 없어요</h2><p class="sub">새로고침해 주세요.</p></div>'; return; }
    EB.db = b.db; EB.fb = b.fb; EB.uid = b.fb && b.fb.user && b.fb.user.uid; sub(); setInterval(EB.tvTick, 250);
  };
  addEventListener('resize', () => { if (EB.MODE === 'tv') fit(); });
  EB.H = EB.H || {};
  Object.assign(EB.H, {
    'tv-start': () => { TV.on = true; EB.Sound.init(); const s = $('#starter'); if (s) s.remove(); try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} TV.key = ''; update(); },
    'tv-mute': () => { EB.Sound.init(); EB.Sound.toggle(); if (TV.vid) TV.vid.muted = EB.Sound.muted; $('#mute').innerHTML = ico(EB.Sound.muted ? 'mute' : 'sound'); },
    'tv-full': () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} }
  });
})();
