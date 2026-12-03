// 노코멘트 보겜 월드 공통 연결 모듈
// 게임 페이지에 두 가지를 같은 모양으로 넘겨줘요.
//   db: 방 데이터를 주고받는 저장소 (Firestore)
//   ai: 히든 워드 유사도처럼 AI가 필요한 게임용 (Gemini, Firebase AI Logic)
// 초대받은 기기만 들어올 수 있어요. 처음이면 초대 코드 입력 화면을 띄우고,
// 통과한 뒤에 window.bogem 에 { db, ai, error } 를 넣고 'bogem-ready' 이벤트를 보내요.
// 관리자 페이지는 window.BOGEM_ADMIN = true 로 열어서 입력 화면 없이 원본 도구(fb)를 받아요.
const V = "13.2.0";
const base = `https://www.gstatic.com/firebasejs/${V}/`;
const out = { db: null, ai: null, error: null, member: null, fb: null };
const ADMIN_PAGE = !!window.BOGEM_ADMIN;
const GAME_COLS = { hotel: 1, hiddenword: 1, tiki: 1, onemore: 1, sparrow: 1, yacht: 1 };

const pageKey = () => {
  const p = location.pathname;
  if (/\/hidden-word\/party/.test(p)) return "party";
  if (/\/hidden-word\//.test(p)) return "hiddenword";
  if (/\/hotel-ma\//.test(p)) return "hotel";
  if (/\/tiki\//.test(p)) return "tiki";
  if (/\/one-more\//.test(p)) return "onemore";
  if (/\/sparrow\//.test(p)) return "sparrow";
  if (/\/yacht\//.test(p)) return "yacht";
  return "hub";
};
const device = () => {
  const u = navigator.userAgent || "";
  const os = /iPhone|iPod/.test(u) ? "아이폰" : /iPad/.test(u) ? "아이패드" : /Android/.test(u) ? "안드로이드" : /Macintosh/.test(u) ? "맥" : /Windows/.test(u) ? "윈도우 PC" : "기타";
  const app = /KAKAOTALK/i.test(u) ? " · 카톡 안" : /Instagram/i.test(u) ? " · 인스타 안" : "";
  return os + app;
};
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

/* ---------- 초대 코드 입력 화면 ---------- */
const gate = (() => {
  let root = null, resolveFn = null, handler = null, modeFn = null;
  const css = `.bwg{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:#0b1410f2;font:16px/1.55 'Noto Sans KR',system-ui,sans-serif;color:#101412}
.bwg *{box-sizing:border-box}
.bwg-card{width:min(440px,100%);background:#fff;border-radius:20px;padding:26px 24px 22px;box-shadow:0 10px 0 #0b2a1e,0 24px 60px #0008;display:grid;gap:12px}
.bwg-k{font-size:13px;color:#5c6660}
.bwg h2{margin:0;font-family:'Black Han Sans','Noto Sans KR',sans-serif;font-weight:400;font-size:28px;line-height:1.15}
.bwg p{margin:0;font-size:15px;color:#3b443f}
.bwg form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:4px}
.bwg input{font:700 20px 'Noto Sans KR',sans-serif;letter-spacing:.18em;text-transform:uppercase;min-height:52px;border:2px solid #101412;border-radius:12px;padding:0 14px;width:100%;color:#101412;background:#fff}
.bwg input:focus{outline:3px solid #ffd23f;outline-offset:1px}
.bwg button{font:700 16px 'Noto Sans KR',sans-serif;min-height:52px;padding:0 18px;border-radius:12px;border:2px solid #101412;background:#ffd23f;color:#101412;box-shadow:0 3px 0 #101412;cursor:pointer;white-space:nowrap}
.bwg button:disabled{opacity:.5;cursor:wait}
.bwg-err{font-size:14px;color:#a3201a;background:#fdecea;border:1px solid #f3c6c2;border-radius:10px;padding:8px 12px}
.bwg-ok{font-size:15px;color:#0f5a2c;background:#e3f6ea;border:1px solid #b6e2c5;border-radius:10px;padding:10px 12px;font-weight:700}
.bwg-s{font-size:13px;color:#5c6660}
.bwg input[type=password]{text-transform:none;letter-spacing:.06em;font-size:18px}
.bwg .bwg-link{background:none;border:0;box-shadow:none;min-height:auto;padding:4px 0;font:500 14px 'Noto Sans KR',sans-serif;color:#1d5640;text-decoration:underline;justify-self:start;cursor:pointer}`;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function draw(st) {
    if (!root) {
      const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
      root = document.createElement("div"); root.className = "bwg"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "bwgT");
      document.body.appendChild(root);
      root.addEventListener("submit", e => { e.preventDefault(); const f = e.target, v = f.querySelector("input").value; if (handler) handler(v, f.dataset.mode || "code"); });
      root.addEventListener("click", e => { if (e.target.closest("[data-bwg=reload]")) location.reload(); const sw = e.target.closest("[data-bwg-mode]"); if (sw && modeFn) modeFn(sw.dataset.bwgMode); });
    }
    const owner = st.mode === "owner";
    const title = owner ? "보겜 월드 주인 확인" : st.kind === "revoked" ? "이 기기의 초대가 끝났어요" : st.kind === "setup" ? "입장 설정이 아직 안 끝났어요" : "초대받은 사람만 들어올 수 있어요";
    const lede = owner ? "관리자 비밀번호를 넣으면 이 기기(이 브라우저)는 초대 코드 없이 바로 들어와요." : st.kind === "revoked" ? "새 초대 코드를 받았다면 입력하세요." : st.kind === "setup" ? "보겜 월드 주인에게 알려 주세요. 잠시 뒤 다시 열어 보세요." : "노코멘트 보겜 월드는 초대 코드가 있어야 해요. 받은 코드를 입력하면 이 기기에서는 다음부터 바로 열려요.";
    const form = owner
      ? `<form data-mode="owner"><input type="password" name="pw" placeholder="관리자 비밀번호" autocomplete="current-password" aria-label="관리자 비밀번호"><button ${st.busy ? "disabled" : ""}>${st.busy ? "확인 중…" : "들어가기"}</button></form><button type="button" class="bwg-link" data-bwg-mode="code">← 초대 코드로 들어가기</button>`
      : `<form data-mode="code"><input name="code" maxlength="8" placeholder="초대 코드 8자리" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="초대 코드" value="${esc(st.code || "")}"><button ${st.busy ? "disabled" : ""}>${st.busy ? "확인 중…" : "들어가기"}</button></form><button type="button" class="bwg-link" data-bwg-mode="owner">보겜 월드 주인이에요 (관리자 비밀번호로 들어가기)</button>`;
    root.innerHTML = `<div class="bwg-card"><span class="bwg-k">노코멘트 보겜 월드</span><h2 id="bwgT">${title}</h2><p>${lede}</p>
      ${st.kind === "setup" ? `<button type="button" data-bwg="reload">다시 열기</button>` : form}
      ${st.err ? `<p class="bwg-err" role="alert">${esc(st.err)}</p>` : ""}${st.ok ? `<p class="bwg-ok" role="status">${esc(st.ok)}</p>` : ""}
      ${st.detail ? `<p class="bwg-s">${esc(st.detail)}</p>` : ""}</div>`;
    const inp = root.querySelector("input"); if (inp && !st.busy && !st.ok) inp.focus();
  }
  return {
    open(st, onCode, onMode) { handler = onCode; modeFn = onMode || null; window.bogemGate = true; window.dispatchEvent(new Event("bogem-gate")); draw(st); return new Promise(r => { resolveFn = r; }); },
    update(st) { draw(st); },
    close() { if (root) { root.remove(); root = null; } window.bogemGate = false; if (resolveFn) resolveFn(); resolveFn = null; }
  };
})();

try {
  const cfg = window.BOGEM_CONFIG || {};
  if (!cfg.firebase) throw new Error("nocfg");
  const { initializeApp } = await import(base + "firebase-app.js");
  const fs = await import(base + "firebase-firestore.js");
  const am = await import(base + "firebase-auth.js");
  const app = initializeApp(cfg.firebase);

  if (cfg.recaptchaSiteKey) {
    try {
      const ac = await import(base + "firebase-app-check.js");
      ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(cfg.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn("App Check", e); }
  }

  const store = fs.getFirestore(app);
  const auth = am.getAuth(app);

  /* ---------- 로그인(기기마다 자동 익명 계정) ---------- */
  let user = await new Promise(res => { const un = am.onAuthStateChanged(auth, u => { un(); res(u); }); });
  const signIn = async () => (await am.signInAnonymously(auth)).user;
  let setupErr = null;
  if (!user) { try { user = await signIn(); } catch (e) { setupErr = e; } }

  let rulesOld = false;
  const readStatus = async () => {
    let m = null, admin = false;
    try { const s = await fs.getDoc(fs.doc(store, "members/" + user.uid)); if (s.exists()) m = s.data(); rulesOld = false; } catch (e) { if (e.code !== "permission-denied") throw e; rulesOld = true; }
    if (!(m && m.active)) { try { admin = (await fs.getDoc(fs.doc(store, "admins/" + user.uid))).exists(); } catch (e) {} }
    return { m, admin };
  };

  if (!ADMIN_PAGE) {
    let st = { m: null, admin: false };
    if (!setupErr) { try { st = await readStatus(); } catch (e) { setupErr = e; } }
    const ok = () => (st.m && st.m.active) || st.admin;

    const params = new URLSearchParams(location.search);
    const urlCode = (params.get("invite") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (params.has("invite")) { params.delete("invite"); const q = params.toString(); history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash); }

    const redeem = async raw => {
      const code = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length !== 8) throw { msg: "초대 코드 8자리를 입력하세요." };
      if (st.m && !st.m.active) { await am.signOut(auth); user = await signIn(); st = { m: null, admin: false }; }
      const now = Date.now(), doc = { code, active: true, name: "", joined: now, seen: now, dev: device(), visits: 1, last: null };
      try { await fs.setDoc(fs.doc(store, "members/" + user.uid), doc); }
      catch (e) {
        if (e.code === "permission-denied") throw { msg: rulesOld ? "보겜 월드 서버 설정이 아직 끝나지 않았어요. 보겜 월드 주인에게 알려 주세요." : "코드가 맞지 않거나 이미 끝난 코드예요. 받은 코드를 다시 확인해 주세요." };
        throw { msg: "연결이 불안정해요. 잠시 후 다시 해 주세요." };
      }
      st.m = doc;
    };

    if (setupErr) {
      const c = String(setupErr.code || setupErr.message || "");
      await gate.open({ kind: "setup", detail: "주인이라면: Firebase 콘솔 → 보안 → Authentication → 로그인 방법에서 ‘익명’을 사용 설정하세요. (" + c + ")" }, null);
    } else if (!ok()) {
      let auto = null;
      if (urlCode) { try { await redeem(urlCode); } catch (e) { auto = e.msg; } }
      if (!ok()) {
        const kind = st.m && !st.m.active ? "revoked" : "code";
        let busy = false;
        const becomeAdmin = async pw => {
          pw = String(pw || "").trim();
          if (!pw) throw { msg: "관리자 비밀번호를 입력하세요." };
          try { await fs.setDoc(fs.doc(store, "admins/" + user.uid), { key: pw, at: Date.now() }); }
          catch (e) {
            if (e.code === "permission-denied") throw { msg: rulesOld ? "Firebase 보안 규칙이 아직 예전 버전이라 서버가 확인을 못 해요. Firestore Database → 규칙에 새 규칙을 붙여 넣고 ‘게시’한 뒤, 1분쯤 지나 다시 해 주세요." : "비밀번호가 맞지 않아요. 소문자·숫자·하이픈(-)까지 정확히 넣었는지 확인해 주세요." };
            throw { msg: "연결이 불안정해요. 잠시 후 다시 해 주세요." };
          }
          st.admin = true;
        };
        await gate.open({ kind, code: urlCode, err: auto }, async (v, mode) => {
          if (busy) return; busy = true; gate.update({ kind, mode, code: mode === "code" ? v : "", busy: true });
          try {
            if (mode === "owner") await becomeAdmin(v); else await redeem(v);
            gate.update({ kind, mode, ok: mode === "owner" ? "주인 확인 완료! 이 기기에서는 이제 바로 들어와요." : "환영해요! 이제 이 기기에서는 바로 들어올 수 있어요." });
            setTimeout(() => gate.close(), 1100);
          }
          catch (e) { busy = false; gate.update({ kind, mode, code: mode === "code" ? v : "", err: e.msg || "다시 시도해 주세요." }); }
        }, mode => { if (!busy) gate.update({ kind, mode }); });
      }
    }
    out.member = st.m ? { ...st.m, admin: st.admin } : (st.admin ? { admin: true } : null);
  }

  /* ---------- 접속·게임 기록 (관리자 페이지에서만 보여요) ---------- */
  const isMemberDoc = !!(out.member && out.member.active);
  const touch = data => { if (isMemberDoc) fs.updateDoc(fs.doc(store, "members/" + user.uid), data).catch(() => {}); };
  const logAct = (kind, game, room, name) => {
    if (ADMIN_PAGE || !out.member) return;
    fs.addDoc(fs.collection(store, "activity"), { uid: user.uid, kind, game, room: room || "", name: name || "", at: Date.now() }).catch(() => {});
  };
  if (!ADMIN_PAGE && out.member) {
    touch({ seen: Date.now(), visits: fs.increment(1) });
    const last = +(lsGet("bw.visitLog") || 0);
    if (Date.now() - last > 30 * 60 * 1000) { lsSet("bw.visitLog", String(Date.now())); logAct("visit", pageKey(), "", ""); }
    let beat = Date.now();
    const ping = () => { if (document.visibilityState === "visible" && Date.now() - beat > 60 * 1000) { beat = Date.now(); touch({ seen: beat }); } };
    setInterval(ping, 3 * 60 * 1000 + 5000);
    document.addEventListener("visibilitychange", ping);
  }
  const justMade = new Set();
  const onSet = (path, d) => {
    const p = path.split("/");
    if (!GAME_COLS[p[0]] || !d) return;
    if (p.length === 2 && d.phase === "lobby" && d.created && Date.now() - d.created < 15000) justMade.add(p[0] + "/" + p[1]);
    else if (p.length === 4 && p[2] === "players" && d.joined) {
      const kind = justMade.has(p[0] + "/" + p[1]) ? "create" : "join";
      logAct(kind, p[0], p[1], d.name);
      touch({ name: String(d.name || "").slice(0, 20), last: { game: p[0], room: p[1], at: Date.now() } });
    }
  };

  /* ---------- 게임 페이지가 쓰는 저장소 모양 ---------- */
  const snap = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
  const docRef = path => {
    const r = fs.doc(store, path);
    return {
      id: r.id, path,
      get: async () => snap(await fs.getDoc(r)),
      set: async d => { await fs.setDoc(r, d); try { onSet(path, d); } catch (e) {} },
      update: d => fs.updateDoc(r, d),
      delete: () => fs.deleteDoc(r),
      // 여러 사람이 동시에 써도 안전하게: 최신 내용을 읽고 fn(최신) 결과를 쓰기. 충돌하면 자동으로 다시 시도해요.
      tx: fn => fs.runTransaction(store, async t => { const s = await t.get(r); const nx = fn(s.exists() ? s.data() : null); if (nx) t.set(r, nx); return nx || null; }),
      onSnapshot: (next, err) => fs.onSnapshot(r, s => next(snap(s)), err)
    };
  };
  const colRef = path => {
    const c = fs.collection(store, path);
    return {
      path,
      doc: id => docRef(path + "/" + id),
      onSnapshot: (next, err) => fs.onSnapshot(c, q => next({ docs: q.docs.map(snap), size: q.size, empty: q.empty, metadata: q.metadata }), err)
    };
  };
  out.db = { doc: docRef, collection: colRef };
  out.fb = { app, fs, store, auth, am, user, setupErr: setupErr ? String(setupErr.code || setupErr.message) : null };

  // AI는 App Check(reCAPTCHA 사이트 키)가 있어야 열려요. 키가 없으면 AI 없이(수동 판정) 진행돼요.
  if (cfg.recaptchaSiteKey && !ADMIN_PAGE) try {
    const aiMod = await import(base + "firebase-ai.js");
    const ai = aiMod.getAI(app, { backend: new aiMod.GoogleAIBackend() });
    const models = (cfg.aiModels && cfg.aiModels.length ? cfg.aiModels : ["gemini-3.6-flash"]).slice();
    let idx = 0;
    const friendly = e => {
      const m = String((e && e.message) || e || "");
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(m)) return { code: "rate_limited", message: "AI 무료 사용량이 잠시 찼어요. 1분쯤 뒤에 다시 해 주세요." };
      if (/app.?check|attestation|recaptcha/i.test(m)) return { code: "ai_error", message: "AI 보안 설정(App Check)이 아직 안 끝났어요. 방장에게 알려 주세요." };
      if (/API has not been used|disabled|PERMISSION_DENIED|403/i.test(m)) return { code: "ai_error", message: "Firebase에서 AI 기능(AI Logic)이 아직 켜지지 않았어요." };
      return { code: "ai_error", message: "AI 계산 중 문제가 생겼어요. 다시 시도해 주세요." };
    };
    const call = async prompt => {
      for (;;) {
        const model = aiMod.getGenerativeModel(ai, { model: models[idx], generationConfig: { responseMimeType: "application/json", temperature: 0 } });
        try {
          const r = await model.generateContent(prompt);
          return { text: r.response.text(), truncated: false };
        } catch (e) {
          const m = String((e && e.message) || e);
          if (/404|not found|not supported|is not available/i.test(m) && idx < models.length - 1) { idx++; continue; }
          throw friendly(e);
        }
      }
    };
    const fn = async input => call(typeof input === "string" ? input : (input || []).map(x => x.content).join("\n\n"));
    fn.json = async input => {
      const t = (await fn(input)).text;
      const m = String(t).match(/\{[\s\S]*\}/);
      if (!m) throw { code: "parse", message: "AI 응답을 읽지 못했어요. 다시 시도해 주세요." };
      return JSON.parse(m[0]);
    };
    out.ai = fn;
  } catch (e) { console.warn("AI", e); }
} catch (e) {
  out.error = String((e && e.message) || e);
}

window.bogem = out;
window.dispatchEvent(new Event("bogem-ready"));
