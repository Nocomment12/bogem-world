/* 시작: 주소에 따라 심판(?gm), TV(?screen), 플레이어 화면을 열고 공통 입력을 나눠 줘요 */
(function () {
  const EB = window.EB, { $ } = EB, p = new URLSearchParams(location.search);
  EB.MODE = p.has('gm') ? 'gm' : p.has('screen') ? 'tv' : 'ph';
  EB.tick = () => { const r = EB.MODE === 'gm' ? EB.GM.room : EB.MODE === 'ph' ? EB.PL.room : null, t = r && r.timer, l = EB.tLeft(t); document.querySelectorAll('[data-tm]').forEach(e => { e.textContent = t ? EB.fmt(l) : ''; e.classList.toggle('low', !!(t && l <= 10000)); }); };
  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || el.disabled || el.tagName === 'SELECT') return; const f = EB.H[el.dataset.act]; if (f) { e.preventDefault(); f(el.dataset.v, el); } });
  document.addEventListener('change', e => { if (e.target.dataset.act === 'gm-assign') EB.gmAssign(e.target.dataset.v, e.target.value); });
  document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, k = f.dataset.form; if (k === 'scr') { const c = String(f.code.value).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 5) { location.hash = c; location.reload(); } return; } if (EB.MODE === 'gm') EB.gmForm(k, f); else EB.phForm(k, f); });
  document.addEventListener('keydown', e => { if (EB.MODE === 'gm' && EB.GM.room && e.target === document.body && e.key === 'ArrowRight') { e.preventDefault(); EB.H['gm-go'](1); } });
  setInterval(EB.tick, 400);
  ({ gm: EB.gmBoot, tv: EB.tvBoot, ph: EB.phBoot })[EB.MODE]();
})();
