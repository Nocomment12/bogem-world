// 노코멘트 보겜 월드 공통 연결 모듈
// 게임 페이지에 두 가지를 같은 모양으로 넘겨줘요.
//   db: 방 데이터를 주고받는 저장소 (Firestore)
//   ai: 히든 워드 유사도처럼 AI가 필요한 게임용 (Gemini, Firebase AI Logic)
// 준비가 끝나면 window.bogem 에 { db, ai, error } 를 넣고 'bogem-ready' 이벤트를 보내요.
const V = "13.2.0";
const base = `https://www.gstatic.com/firebasejs/${V}/`;
const out = { db: null, ai: null, error: null };

try {
  const cfg = window.BOGEM_CONFIG || {};
  if (!cfg.firebase) throw new Error("nocfg");
  const { initializeApp } = await import(base + "firebase-app.js");
  const fs = await import(base + "firebase-firestore.js");
  const app = initializeApp(cfg.firebase);

  if (cfg.recaptchaSiteKey) {
    try {
      const ac = await import(base + "firebase-app-check.js");
      ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(cfg.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn("App Check", e); }
  }

  const store = fs.getFirestore(app);
  const snap = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
  const docRef = path => {
    const r = fs.doc(store, path);
    return {
      id: r.id, path,
      get: async () => snap(await fs.getDoc(r)),
      set: d => fs.setDoc(r, d),
      update: d => fs.updateDoc(r, d),
      delete: () => fs.deleteDoc(r),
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

  // AI는 App Check(reCAPTCHA 사이트 키)가 있어야 열려요. 키가 없으면 AI 없이(수동 판정) 진행돼요.
  if (cfg.recaptchaSiteKey) try {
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
