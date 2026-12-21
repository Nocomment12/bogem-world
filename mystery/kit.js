/* 죽은 자는 말이 없다 — 화면 조각들: 마크다운, 아이콘, 인물 초상, 현장 도면, 증거 카드, 소리 */
(function () {
  const MM = (window.MM = window.MM || {});
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  MM.esc = esc;
  const HANDS = { himelody: "'Hi Melody'", gaegu: "'Gaegu'", yeonsung: "'Yeon Sung'", gamja: "'Gamja Flower'", poorstory: "'Poor Story'", singleday: "'Single Day'", dokdo: "'East Sea Dokdo'", pen: "'Nanum Pen Script'" };
  const HAND_SCALE = { himelody: 1.25, gaegu: 1.12, yeonsung: 1.18, gamja: 1.2, poorstory: 1.18, singleday: 1.2, dokdo: 1.45, pen: 1.4 };
  const hand = k => `font-family:${HANDS[k] || HANDS.pen},cursive;font-size:${HAND_SCALE[k] || 1.3}em`;

  /* ---------- 안전한 작은 마크다운 ---------- */
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  MM.md = function (src) {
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
    mic: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7"/>',
    letter: '<rect x="3" y="6" width="18" height="13" rx="1.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3.2 4M16 6h3a3 3 0 0 1-3.2 4M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z"/>',
    pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M9.7 8.1l4.6 7.8"/>',
    flower: '<circle cx="12" cy="8.5" r="2"/><path d="M12 6.5C12 3.6 15.4 3.6 15.4 6.5M14 8.5c2.9 0 2.9 3.4 0 3.4M12 10.5c0 2.9-3.4 2.9-3.4 0M10 8.5c-2.9 0-2.9-3.4 0-3.4M12 11v10M12 17c-1.6-2.2-3.6-2.6-5-1.6M12 15c1.6-2.2 3.6-2.6 5-1.6"/>',
    camera: '<rect x="2.5" y="7" width="13.5" height="10" rx="2"/><path d="M16 10.2l5.5-3v9.6l-5.5-3"/><circle cx="6.5" cy="10.5" r="1"/>',
    key: '<circle cx="8" cy="8" r="4.2"/><path d="M11 11l9.5 9.5M16 16l2.2-2.2M18.6 18.6l1.6-1.6"/>',
    book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8 7h7M8 10h5"/>',
    folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
    whisper: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    vote: '<path d="M4 13l3-8h10l3 8v6H4z"/><path d="M4 13h16M9.5 9.5l2 2 3.5-4"/>',
    sound: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8.5 20.5h7M12 17v3.5"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    next: '<path d="M6 5l10 7-10 7z"/><path d="M19 5v14"/>',
    prev: '<path d="M18 5L8 12l10 7z"/><path d="M5 5v14"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.6 3-5.5 6-5.5s5.5 1.9 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.5.2 4.2 1.9 4.5 4.9"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    stack: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
  };
  MM.ico = (k, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`;

  /* ---------- 인물 초상 (실루엣 + 역광 + 상징) ---------- */
  let seq = 0;
  MM.portrait = function (role, opt) {
    opt = opt || {};
    const id = 'pt' + (++seq), c = role.color || '#999', fem = role.g === '여';
    const motif = ICON[role.motif] ? `<svg x="88" y="116" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[role.motif]}</svg>` : '';
    return `<svg class="portrait${opt.cls ? ' ' + opt.cls : ''}" viewBox="0 0 120 150" role="img" aria-label="${esc(role.name)}">
<defs><radialGradient id="${id}" cx="50%" cy="40%" r="68%"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset=".5" stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101219"/><stop offset="1" stop-color="#050609"/></linearGradient></defs>
<rect width="120" height="150" fill="url(#${id}f)"/><rect width="120" height="150" fill="url(#${id})"/>
${fem ? `<path d="M31 70C27 34 93 34 89 70l6 44c-14-9-56-9-70 0z" fill="#06070b"/>` : ''}
<path d="M12 150c2-30 23-45 48-45s46 15 48 45z" fill="#06070b" stroke="${c}" stroke-opacity=".6" stroke-width="1.3"/>
<path d="M51 94h18v16H51z" fill="#06070b"/>
<ellipse cx="60" cy="66" rx="20.5" ry="25" fill="#06070b" stroke="${c}" stroke-opacity=".6" stroke-width="1.3"/>
${fem ? `<path d="M38.5 64c1-24 42-25 43 0-6-10-14-14-21.5-14S44.5 54 38.5 64z" fill="#06070b"/>` : `<path d="M39.5 60c0-20 41-20 41 0-5-7-12-9-20.5-9s-15.5 2-20.5 9z" fill="#06070b"/>`}
${motif}</svg>`;
  };

  /* ---------- 현장 도면 ---------- */
  MM.floorPlan = function () {
    const L = 'rgba(178,208,255,.85)', F = 'rgba(178,208,255,.07)', T = '#dce8ff', Q = 'rgba(200,220,255,.62)';
    const room = (x, y, w, h, label, sub, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill || F}" stroke="${L}" stroke-width="2"/><text x="${x + w / 2}" y="${y + h / 2 - (sub ? 4 : -6)}" text-anchor="middle" fill="${T}" font-size="21" font-weight="700">${label}</text>${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 20}" text-anchor="middle" fill="${Q}" font-size="15">${sub}</text>` : ''}`;
    const stairs = (x, y, w, h, n) => Array.from({ length: n }, (_, i) => `<line x1="${x}" x2="${x + w}" y1="${y + (h / n) * i}" y2="${y + (h / n) * i}" stroke="${L}" stroke-width="1.4"/>`).join('') + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${L}" stroke-width="2"/>`;
    const door = (x, y, vertical) => vertical ? `<line x1="${x}" x2="${x}" y1="${y}" y2="${y + 36}" stroke="#0d1a33" stroke-width="7"/><path d="M${x} ${y}a36 36 0 0 1 36 36" fill="none" stroke="${Q}" stroke-width="1.3" stroke-dasharray="3 3"/>` : `<line x1="${x}" x2="${x + 40}" y1="${y}" y2="${y}" stroke="#0d1a33" stroke-width="7"/><path d="M${x} ${y}a40 40 0 0 1 40 -40" fill="none" stroke="${Q}" stroke-width="1.3" stroke-dasharray="3 3"/>`;
    return `<svg class="plan" viewBox="0 0 1000 600" role="img" aria-label="행사장 도면">
<rect width="1000" height="600" fill="#0c1830"/>
<g stroke="rgba(150,185,255,.08)">${Array.from({ length: 26 }, (_, i) => `<line x1="${i * 40}" x2="${i * 40}" y1="0" y2="600"/>`).join('')}${Array.from({ length: 16 }, (_, i) => `<line y1="${i * 40}" y2="${i * 40}" x1="0" x2="1000"/>`).join('')}</g>
<rect x="30" y="28" width="940" height="92" fill="rgba(178,208,255,.04)" stroke="${L}" stroke-width="1.5" stroke-dasharray="8 6"/>
<text x="50" y="62" fill="${T}" font-size="21" font-weight="700">건물 뒤 주차장</text><text x="50" y="88" fill="${Q}" font-size="15">눈이 소복이 쌓임 · 카메라 없음</text>
<g transform="translate(330 58)"><rect width="22" height="28" rx="3" fill="none" stroke="${L}" stroke-width="1.6"/><line x1="-3" x2="25" y1="0" y2="0" stroke="${L}" stroke-width="1.6"/><text x="32" y="19" fill="${Q}" font-size="14">쓰레기통</text></g>
<text x="40" y="160" fill="${T}" font-size="26" font-weight="800" letter-spacing="3">1F</text>
${room(40, 175, 170, 120, '창고', '주차장 쪽 문')}
<line x1="90" x2="130" y1="175" y2="175" stroke="#0c1830" stroke-width="7"/><path d="M90 175v-55" stroke="${Q}" stroke-width="1.3" stroke-dasharray="4 4"/>
${room(40, 295, 260, 250, '발표장', '무대 · 손님 테이블')}
${room(300, 175, 170, 160, '', '')}
${stairs(320, 215, 130, 100, 7)}
<text x="385" y="208" text-anchor="middle" fill="${T}" font-size="18" font-weight="700">실내 계단</text>
${room(300, 335, 170, 210, '바', '계단이 정면으로 보임')}
<path d="M385 378 L385 322" stroke="#ffd27a" stroke-width="2" stroke-dasharray="6 5" marker-end="url(#ar)"/>
<rect x="150" y="535" width="80" height="20" fill="#0c1830" stroke="${L}" stroke-width="2"/><text x="190" y="582" text-anchor="middle" fill="${T}" font-size="18" font-weight="700">정문</text>
<g transform="translate(240 512)"><rect width="26" height="14" rx="2" fill="none" stroke="#ff8a7a" stroke-width="1.8"/><path d="M26 7l10-6v12z" fill="none" stroke="#ff8a7a" stroke-width="1.8"/><text x="-2" y="-6" fill="#ffb3a8" font-size="13" font-weight="700">CCTV</text></g>
<text x="540" y="160" fill="${T}" font-size="26" font-weight="800" letter-spacing="3">2F</text>
<rect x="560" y="132" width="260" height="62" fill="rgba(178,208,255,.04)" stroke="${L}" stroke-width="2" stroke-dasharray="3 4"/><text x="690" y="170" text-anchor="middle" fill="${T}" font-size="19" font-weight="700">테라스</text>
${stairs(840, 58, 90, 120, 6)}
<text x="885" y="200" text-anchor="middle" fill="${T}" font-size="16" font-weight="700">바깥 계단</text><text x="885" y="220" text-anchor="middle" fill="${Q}" font-size="13">테라스 ↔ 주차장</text>
<path d="M820 163 H840" stroke="${L}" stroke-width="2"/>
<g transform="translate(856 38)"><rect width="58" height="14" fill="none" stroke="#ffd27a" stroke-width="1.8"/><path d="M6 0v14M16 0v14M26 0v14M36 0v14M46 0v14" stroke="#ffd27a" stroke-width="1"/></g><text x="930" y="49" fill="#ffd27a" font-size="13" font-weight="700">철문</text>
${room(560, 194, 410, 220, '원준 대기실', '오늘 밤 상담실')}
<rect x="620" y="232" width="110" height="48" fill="none" stroke="${L}" stroke-width="1.6"/><text x="675" y="262" text-anchor="middle" fill="${Q}" font-size="14">책상</text>
<rect x="840" y="330" width="100" height="44" rx="8" fill="none" stroke="${L}" stroke-width="1.6"/><text x="890" y="357" text-anchor="middle" fill="${Q}" font-size="14">소파</text>
<line x1="650" x2="700" y1="194" y2="194" stroke="#0c1830" stroke-width="7"/><text x="676" y="212" text-anchor="middle" fill="${Q}" font-size="12">테라스 문</text>
${room(560, 414, 230, 131, '실내 계단', '1층 바에서 보임')}
<line x1="610" x2="660" y1="414" y2="414" stroke="#0c1830" stroke-width="7"/>
<g transform="translate(700 430)"><rect width="26" height="22" rx="3" fill="none" stroke="#ffd27a" stroke-width="1.6"/><text x="34" y="17" fill="#ffd27a" font-size="13">대기 의자</text></g>
${room(790, 414, 180, 131, '화장실', '')}
<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ffd27a"/></marker></defs>
</svg>`;
  };

  /* ---------- 증거물 그림 ---------- */
  const ART = {
    trophy: `<path d="M78 22h44l10 70H68z" fill="rgba(200,230,255,.16)" stroke="#d8ecff" stroke-width="2"/><path d="M78 22l22 70M122 22l-22 70M86 50h28" stroke="rgba(216,236,255,.5)" stroke-width="1.2"/><rect x="60" y="92" width="80" height="16" rx="2" fill="#2a2620" stroke="#c9a44c" stroke-width="2"/><path d="M104 30c6 8 12 22 4 34-3 6 2 12 6 18" stroke="#8e1b13" stroke-width="7" fill="none" stroke-linecap="round" opacity=".85"/><path d="M116 34c3 6 2 10-1 14" stroke="#8e1b13" stroke-width="3" fill="none" opacity=".7"/>`,
    glass: `<path d="M66 30h68l-6 78H72z" fill="rgba(255,255,255,.06)" stroke="#e8e2d6" stroke-width="2"/><path d="M69 66h62l-3.4 42H72.4z" fill="#a8641f" opacity=".75"/><path d="M75 102h50" stroke="#fff8e8" stroke-width="5" stroke-dasharray="2 5" opacity=".9"/><path d="M72 66h56" stroke="#e8b06a" stroke-width="1.5"/><path d="M80 38v24" stroke="#fff" stroke-width="3" opacity=".25"/>`,
    pills: `<path d="M56 26h70l8 12v72H56z" fill="#efe7d6" stroke="#5b5247" stroke-width="2"/><path d="M56 26l10 12h68" fill="none" stroke="#5b5247" stroke-width="1.5"/><rect x="66" y="48" width="58" height="10" fill="#3b6ea8" opacity=".85"/><path d="M68 70h50M68 80h40" stroke="#7d7466" stroke-width="3"/><g transform="translate(118 78) rotate(-18)"><rect width="46" height="34" rx="4" fill="#d8dde2" stroke="#7c8790" stroke-width="1.5"/><circle cx="12" cy="11" r="5" fill="#fff" stroke="#9aa5ae"/><circle cx="34" cy="11" r="5" fill="none" stroke="#9aa5ae" stroke-dasharray="2 2"/><circle cx="12" cy="24" r="5" fill="none" stroke="#9aa5ae" stroke-dasharray="2 2"/><circle cx="34" cy="24" r="5" fill="#fff" stroke="#9aa5ae"/></g>`,
    passport: `<rect x="66" y="20" width="70" height="96" rx="6" fill="#16325e" stroke="#c9a44c" stroke-width="2"/><circle cx="101" cy="58" r="15" fill="none" stroke="#c9a44c" stroke-width="2"/><path d="M90 58h22M101 47v22" stroke="#c9a44c" stroke-width="1.5"/><path d="M84 86h34M88 96h26" stroke="#c9a44c" stroke-width="2.5"/>`,
    suv: `<path d="M24 92V70l22-22h70l26 22h28c8 0 10 6 10 12v10z" fill="#eceff2" stroke="#b6bec6" stroke-width="2"/><path d="M50 52h28v18H36zM84 52h30l20 18H84z" fill="#1d2633"/><circle cx="58" cy="94" r="13" fill="#1a1d22" stroke="#666" stroke-width="3"/><circle cx="146" cy="94" r="13" fill="#1a1d22" stroke="#666" stroke-width="3"/><circle cx="44" cy="62" r="6" fill="#f08a24"/><rect x="168" y="76" width="12" height="7" rx="2" fill="#fff6c8" stroke="#d6b84c"/><path d="M162 84h20" stroke="#fff" stroke-width="3" opacity=".9"/>`,
    stairs: `<path d="M30 112h28V94h28V76h28V58h28V40h28" fill="none" stroke="#d8e2ee" stroke-width="3"/><path d="M30 112h28V94h28V76h28V58h28V40h28v72H30z" fill="rgba(255,255,255,.06)"/><g fill="#f4f7fb" opacity=".9"><ellipse cx="70" cy="91" rx="5" ry="2.2"/><ellipse cx="99" cy="73" rx="5" ry="2.2"/><ellipse cx="128" cy="55" rx="5" ry="2.2"/><ellipse cx="156" cy="37" rx="5" ry="2.2"/></g><g fill="#3b4656"><path d="M66 88c3-1 6 0 7 2-2 1-5 1-7-2zM95 70c3-1 6 0 7 2-2 1-5 1-7-2zM124 52c3-1 6 0 7 2-2 1-5 1-7-2z"/></g><rect x="14" y="66" width="18" height="46" fill="none" stroke="#c9a44c" stroke-width="2"/><path d="M20 66v46M26 66v46" stroke="#c9a44c"/><path d="M12 82a6 6 0 0 1 12 0v4" fill="none" stroke="#e6d27a" stroke-width="2"/><rect x="10" y="86" width="16" height="12" rx="2" fill="#e6d27a"/>`,
    gloves: `<path d="M46 108V60c0-6 9-6 9 0V48c0-6 9-6 9 0v-4c0-6 9-6 9 0v6c0-6 9-6 9 0v34l9-10c5-5 11 1 7 6L84 108z" fill="#f2efe8" stroke="#a9a49a" stroke-width="1.6"/><path d="M58 70c6 4 12 3 18-2M64 92c4 2 9 1 12-3" stroke="#8e1b13" stroke-width="5" fill="none" stroke-linecap="round" opacity=".75"/><g transform="translate(110 46) rotate(8)"><rect width="34" height="26" fill="#f6f1e4"/><path d="M4 8h24M4 15h18" stroke="#8a8276" stroke-width="2"/></g><g transform="translate(128 80) rotate(-14)"><rect width="30" height="22" fill="#f6f1e4"/><path d="M4 8h20M4 14h14" stroke="#8a8276" stroke-width="2"/></g><g transform="translate(104 84) rotate(22)"><rect width="22" height="18" fill="#f6f1e4"/><path d="M3 7h14" stroke="#8a8276" stroke-width="2"/></g>`,
    shoes: `<path d="M24 96c2-14 10-22 22-24l14 10 24 4c8 2 10 6 10 10z" fill="#eceff2" stroke="#9aa3ad" stroke-width="2"/><path d="M30 96h64" stroke="#6b7480" stroke-width="5"/><path d="M38 80l6 4M46 76l6 5" stroke="#9aa3ad" stroke-width="2"/><path d="M118 96c10-2 18-24 26-34 4-5 10-4 12 2l6 18c2 6-2 12-10 12z" fill="#2a1f2b" stroke="#c9879d" stroke-width="2"/><path d="M154 92l2 14" stroke="#c9879d" stroke-width="3"/>`
  };
  const art = k => `<svg class="ev-art" viewBox="0 0 200 130" aria-hidden="true">${ART[k] || ''}</svg>`;

  /* ---------- 블랙박스 화면 ---------- */
  const blackbox = (b, big) => {
    const lb = b.labels || {};
    return `<svg class="bb" viewBox="0 0 640 360" role="img" aria-label="블랙박스 캡처">
<defs><radialGradient id="bbl" cx="78%" cy="18%" r="45%"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient></defs>
<rect width="640" height="360" fill="#0a0d12"/><rect width="640" height="360" fill="url(#bbl)"/>
<path d="M0 250 L640 220 L640 360 L0 360z" fill="#14181f"/><path d="M0 300 L640 262" stroke="#e8e0c0" stroke-width="3" stroke-dasharray="26 22" opacity=".55"/>
<path d="M500 40v170" stroke="#3a3f48" stroke-width="5"/><path d="M500 40h-34" stroke="#3a3f48" stroke-width="5"/><ellipse cx="462" cy="46" rx="14" ry="6" fill="#ffe3b0"/>
<g transform="translate(150 140)">
<path d="M0 98V66l34-38h168l46 38h44c12 0 16 8 16 18v14z" fill="#d9dde2" stroke="#9aa1a9" stroke-width="2"/>
<path d="M44 34h70v34H18zM124 34h76l40 34H124z" fill="#1a222d"/>
<circle cx="70" cy="100" r="22" fill="#111" stroke="#555" stroke-width="4"/><circle cx="244" cy="100" r="22" fill="#111" stroke="#555" stroke-width="4"/>
<circle cx="30" cy="50" r="7" fill="#f08a24"/>
<ellipse cx="160" cy="48" rx="11" ry="13" fill="#5d6571"/><path d="M146 68c2-8 26-8 28 0" fill="#5d6571"/>
<ellipse cx="84" cy="56" rx="11" ry="12" fill="#4a515c" transform="rotate(-28 84 56)"/><path d="M66 68c4-6 20-6 26 0" fill="#4a515c"/>
<path d="M296 78h12" stroke="#fff4c0" stroke-width="7"/><path d="M308 76l90-14v26z" fill="#fff4c0" opacity=".25"/>
</g>
<g font-family="'Nanum Gothic Coding',monospace" font-size="17" fill="#e8f0ff"><text x="18" y="30">${esc(b.stamp || '')}</text><text x="560" y="30" fill="#ff5148">● REC</text><text x="18" y="346" font-size="14" fill="#9fb0c4">FRONT CAM · 1080P</text></g>
<g font-family="'Noto Sans KR',sans-serif" font-size="15" font-weight="700">
<rect x="282" y="84" width="${lb.driver ? 140 : 0}" height="28" rx="4" fill="#ffd23f"/><text x="292" y="104" fill="#111">${esc(lb.driver || '')}</text><path d="M310 112L310 176" stroke="#ffd23f" stroke-width="2"/>
<rect x="40" y="98" width="${lb.passenger ? 232 : 0}" height="28" rx="4" fill="#ffd23f"/><text x="50" y="118" fill="#111">${esc(lb.passenger || '')}</text><path d="M200 126L232 188" stroke="#ffd23f" stroke-width="2"/>
<rect x="24" y="286" width="${lb.sticker ? 240 : 0}" height="28" rx="4" fill="#ffd23f"/><text x="34" y="306" fill="#111">${esc(lb.sticker || '')}</text><path d="M150 286L178 196" stroke="#ffd23f" stroke-width="2"/>
</g></svg>`;
  };

  /* ---------- 증거 카드 ---------- */
  const R = {};
  R.report = b => `<div class="ev-report"><div class="ev-report-h">${esc(b.head)}</div><dl>${b.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>${b.stamp ? `<span class="stamp">${esc(b.stamp)}</span>` : ''}</div>`;
  R.item = b => `<div class="ev-item"><div class="ev-felt">${art(b.art)}</div><div class="ev-tag"><span class="ev-tag-k">증거물</span>${b.lines.map(l => `<p>${esc(l)}</p>`).join('')}${b.quote ? `<div class="ev-scraps">${b.quote.map((q, i) => `<span style="--r:${[-4, 3, -2, 5][i % 4]}deg">${esc(q)}</span>`).join('')}</div>` : ''}${(b.notes || []).length ? `<ul>${b.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div></div>`;
  const bubbles = (msgs, photo) => msgs.map(m => m.day ? `<div class="bub-day">${esc(m.day)}</div>` : `<div class="bub ${m.me ? 'me' : 'them'}">${m.photo ? `<div class="bub-photo">${photo}</div>` : `<span>${esc(m.t)}</span>`}<i>${m.read ? '읽음 · ' : ''}${esc(m.at)}</i></div>`).join('');
  R.sms = b => `<div class="ev-phone"><div class="ph-top"><span>${esc(b.owner)}</span></div><div class="ph-head"><b>${esc(b.peer)}</b></div><div class="ph-body">${bubbles(b.msgs)}</div></div>`;
  R.chat = b => `<div class="ev-laptop"><div class="lt-bar"><i></i><i></i><i></i><span>메신저 — ${esc(b.peer)}</span></div><div class="lt-body">${bubbles(b.msgs, blackbox({ stamp: '2025-12-20 23:41:07', labels: {} }))}</div></div>`;
  R.letter = b => `<div class="ev-letter"><p class="ev-note">${esc(b.note || '')}</p><div class="scraps">${b.pieces.map((p, i) => `<span class="scrap" style="${hand(b.hand)};--r:${[-6, 4, -2, 7, -4, 3][i % 6]}deg;--x:${[0, 18, -10, 24, 4, -14][i % 6]}px">${esc(p)}</span>`).join('')}</div></div>`;
  R.guestbook = b => `<div class="ev-guest"><div class="gb-title">축하 방명록 · 노코멘트 월드 런칭 발표회</div>${b.entries.map((e, i) => `<div class="gb-e" style="--r:${[-1.2, .8, -.6, 1.1, -.9, .5, -.4][i % 7]}deg"><span style="${hand(e.hand)}">${esc(e.t)}</span><b style="${hand(e.hand)}">— ${esc(e.by)}</b></div>`).join('')}</div>`;
  R.diary = b => `<div class="ev-diary"><div class="dy-date" style="${hand(b.hand)}">${esc(b.date)}</div>${b.lines.map(l => `<div class="dy-l" style="${hand(b.hand)}">${esc(l)}</div>`).join('')}</div>`;
  R.receipt = b => `<div class="ev-receipt"><div class="rc-shop">${esc(b.shop)}</div><div class="rc-c">${esc(b.addr)}</div><div class="rc-c">${esc(b.at)}</div><div class="rc-hr"></div><div class="rc-row"><span>차량</span><span>${esc(b.car)}</span></div><div class="rc-hr"></div>${b.items.map(it => `<div class="rc-row"><span>${esc(it[0])}</span><span>${esc(it[1])}</span></div>`).join('')}<div class="rc-hr"></div><div class="rc-row rc-tot"><span>합계</span><span>${esc(b.total)}</span></div><div class="rc-row"><span>결제</span><span>${esc(b.pay)}</span></div><div class="rc-memo">※ ${esc(b.memo)}</div></div>`;
  R.bank = b => `<div class="ev-bank"><div class="bk-top">${esc(b.app)}</div>${b.rows.map(r => `<div class="bk-row"><div class="bk-l"><b>${esc(r.to)}</b><span>${esc(r.at)}</span><em>메모 · ${esc(r.memo)}</em></div><div class="bk-amt">-${esc(r.amt)}</div></div>`).join('')}</div>`;
  R.email = b => `<div class="ev-mail"><div class="ml-bar"><i></i><i></i><i></i><span>받은메일함</span></div><div class="ml-sub">${esc(b.subject)}</div><div class="ml-meta"><span>보낸 사람 · ${esc(b.from)}</span><span>받는 사람 · ${esc(b.to)}</span><span>${esc(b.at)}</span></div><table>${b.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</table></div>`;
  R.blackbox = b => `<div class="ev-bb">${blackbox(b, true)}</div>`;
  R.cctv = b => `<div class="ev-cctv"><div class="cc-h"><span>● ${esc(b.cam)}</span><span>12.18 (금)</span></div><table>${b.rows.map(r => `<tr class="${r[1] === '나감' ? 'out' : 'in'}"><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</table><div class="cc-n">${esc(b.note || '')}</div></div>`;
  R.table = b => `<div class="ev-table">${b.art ? art(b.art) : ''}<table><thead><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  R.checklist = b => `<div class="ev-clip"><div class="clip-top"></div><div class="clip-h">${esc(b.head)}</div>${b.rows.map(r => `<div class="clip-r"><span class="box ${r[0] ? 'on' : ''}">${r[0] ? '✓' : ''}</span><span style="${hand(b.hand)}">${esc(r[1])}</span></div>`).join('')}</div>`;
  R.search = b => `<div class="ev-search"><div class="sr-bar">${MM.ico('search')}<span>최근 검색</span></div>${b.rows.map(r => `<div class="sr-row">${MM.ico('clock')}<b>${esc(r[1])}</b><span>${esc(r[0])}</span></div>`).join('')}</div>`;
  R.doc = b => `<div class="ev-doc"><div class="dc-h">${esc(b.head)}</div><table>${b.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}<tr><th>서명</th><td class="dc-sign" style="${hand('dokdo')}">${esc(b.sign)}</td></tr></table>${b.memo ? `<div class="dc-memo" style="${hand(b.memoHand)}">${esc(b.memo)}</div>` : ''}</div>`;
  // Firestore는 배열 안의 배열을 못 담아서, 증거 본문은 JSON 문자열(bj)로 보내요
  MM.bodyOf = c => { if (c.body) return c.body; if (c._b) return c._b; try { c._b = c.bj ? JSON.parse(c.bj) : {}; } catch (e) { c._b = {}; } return c._b; };
  MM.clueBody = c => (R[c.kind] ? R[c.kind](MM.bodyOf(c)) : '');
  MM.clueCard = (c, opt) => {
    opt = opt || {};
    return `<article class="ev ev-k-${esc(c.kind)}${opt.cls ? ' ' + opt.cls : ''}" data-clue="${esc(c.id)}"><header class="ev-h"><span class="ev-no">증거 #${String(c.n).padStart(2, '0')}</span><h3>${esc(c.title)}</h3><span class="ev-from">${esc(c.from)}</span></header><div class="ev-b">${MM.clueBody(c)}</div></article>`;
  };
  const KIND_ICON = { report: 'folder', item: 'search', sms: 'whisper', chat: 'whisper', letter: 'letter', guestbook: 'book', diary: 'book', receipt: 'stack', bank: 'stack', email: 'letter', blackbox: 'camera', cctv: 'tv', table: 'users', checklist: 'check', search: 'search', doc: 'folder' };
  MM.clueThumb = (c, opt) => `<button class="thumb${opt && opt.on ? ' on' : ''}" data-act="${opt && opt.act ? opt.act : 'clue'}" data-v="${esc(c.id)}" aria-label="증거 ${c.n} ${esc(c.title)}"><span class="thumb-n">${String(c.n).padStart(2, '0')}</span>${MM.ico(KIND_ICON[c.kind] || 'search')}<span class="thumb-t">${esc(c.title)}</span></button>`;

  /* ---------- 소리 (진행 화면 전용, 전부 코드로 합성) ---------- */
  MM.Sound = (function () {
    let ctx = null, master = null, amb = null, muted = false;
    try { muted = localStorage.getItem('mm.mute') === '1'; } catch (e) {}
    const ok = () => ctx && ctx.state === 'running' && !muted;
    function init() {
      if (!ctx) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
        master = ctx.createGain(); master.gain.value = muted ? 0 : .9; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
    const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } return b; };
    const whiteBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    let WB = null;
    function startAmbient() {
      if (!ctx || amb) return;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(); n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .7;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg).connect(bp.frequency);
      const wg = ctx.createGain(); wg.gain.value = .22; n.connect(bp).connect(wg).connect(g);
      const glfo = ctx.createOscillator(), gg = ctx.createGain(); glfo.frequency.value = .045; gg.gain.value = .1; glfo.connect(gg).connect(wg.gain);
      const d1 = ctx.createOscillator(), d2 = ctx.createOscillator(), dg = ctx.createGain(); d1.frequency.value = 55; d2.frequency.value = 82.6; d1.type = d2.type = 'sine'; dg.gain.value = .05; d1.connect(dg); d2.connect(dg); dg.connect(g);
      [n, lfo, glfo, d1, d2].forEach(o => o.start());
      g.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
      amb = { g, stop: () => { g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5); } };
      const notes = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
      const bell = () => { if (!amb) return; if (ok()) tone(notes[Math.floor(Math.random() * notes.length)] / (Math.random() < .5 ? 2 : 1), .05, 5, 'sine', g); setTimeout(bell, 7000 + Math.random() * 9000); };
      setTimeout(bell, 5000);
    }
    function tone(f, v, dur, type, dest) {
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(dest || master); o.start(t); o.stop(t + dur + .05);
    }
    function noise(dur, v, freq, type) {
      if (!WB) WB = whiteBuf();
      const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = WB; f.type = type || 'highpass'; f.frequency.value = freq || 2000; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + .02);
    }
    const api = {
      init() { init(); startAmbient(); },
      get muted() { return muted; },
      toggle() { muted = !muted; try { localStorage.setItem('mm.mute', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : .9; },
      key() { if (ok()) noise(.03, .05 + Math.random() * .03, 3200 + Math.random() * 1500); },
      slap() { if (!ok()) return; noise(.18, .5, 600, 'lowpass'); tone(95, .35, .25, 'sine'); },
      boom() { if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 2.2); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.7, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + 3); o.connect(g).connect(master); o.start(t); o.stop(t + 3.1); noise(1.6, .25, 300, 'lowpass'); },
      tick() { if (ok()) tone(1400, .08, .05, 'square'); },
      flip() { if (ok()) { noise(.06, .2, 1500); tone(520, .06, .12); } },
      beat() { if (!ok()) return; tone(58, .8, .18); setTimeout(() => ok() && tone(52, .6, .22), 220); },
      chord() { if (!ok()) return; [146.8, 174.6, 220, 293.7].forEach((f, i) => setTimeout(() => ok() && tone(f, .16, 4.5, 'triangle'), i * 90)); noise(2.5, .2, 200, 'lowpass'); },
      chime() { if (!ok()) return; [659.3, 880].forEach((f, i) => setTimeout(() => ok() && tone(f, .12, 1.4), i * 140)); },
      end() { if (ok()) [392, 349.2, 293.7, 196].forEach((f, i) => setTimeout(() => ok() && tone(f, .14, 2.2, 'triangle'), i * 380)); }
    };
    return api;
  })();
})();
