// 노코멘트 보겜 월드 공통 설정
// 모든 게임이 이 파일 하나를 같이 써요. Firebase 콘솔에서 받은 값을 여기에만 넣으면 돼요.
window.BOGEM_CONFIG = {
  // Firebase 웹 앱 설정값 (firebaseConfig). 비밀번호가 아니라 원래 공개되는 값이에요.
  // 예: { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." }
  firebase: {
    apiKey: "AIzaSyB6XPoB0rzRtRbOZlyZFc0jloIEtpa8C_c",
    authDomain: "bogem-world.firebaseapp.com",
    projectId: "bogem-world",
    storageBucket: "bogem-world.firebasestorage.app",
    messagingSenderId: "127036298029",
    appId: "1:127036298029:web:ad8d37b5600986a78fb9a4"
  },

  // App Check용 Fraud Defense(reCAPTCHA Enterprise) 점수 기반 웹 키. 다른 사이트가 우리 Firebase를 쓰지 못하게 막아요.
  recaptchaSiteKey: "6LeuIDsuAAAAAECJq4gPGRmW-vGeQt8oQjOYJgYP"
};
