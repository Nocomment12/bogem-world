# 답답해서 내가 직접 만든 보드게임 온라인 노코멘트 보겜 월드

친구끼리 링크 하나로 바로 하는 보드게임 모음. 가입 없이 각자 폰으로 해요.

## 구성

| 경로 | 내용 |
|---|---|
| `index.html` | 보겜 월드 첫 화면 (게임 진열대, 업데이트 기록) |
| `config.js` | 공통 설정: Firebase 설정값, reCAPTCHA 사이트 키, Gemini 모델 |
| `lib/bogem.js` | 공통 연결 모듈: Firestore(방 데이터) + Gemini(AI) + App Check |
| `lib/chat.js` | 공통 방 채팅 (각자 플레이어 문서에 최근 30개 저장) |
| `hidden-word/` | 히든 워드 온라인, `party.html`은 한 화면 파티 모드 |
| `hotel-ma/` | 호텔 체인 M&A (어콰이어 규칙) |
| `tiki/` | 티키 타워 (티키토플 규칙) |
| `one-more/` | 한 번만 더 (캔트스탑 규칙) |

게임마다 Firestore 컬렉션을 따로 써요 (`hiddenword`, `hotel`, `tiki`, `onemore`). 새 게임은 새 폴더 + 새 컬렉션 이름 + `index.html`의 `GAMES` 목록에 한 줄 추가.

## Firestore 보안 규칙

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{game}/{code} {
      allow read, write: if game.matches('^[a-z-]{2,20}$') && code.matches('^[A-Z0-9]{5}$');
      match /players/{pid} {
        allow list: if game.matches('^[a-z-]{2,20}$') && code.matches('^[A-Z0-9]{5}$');
        allow get, write: if pid.matches('^p[a-z0-9]{10}$');
      }
    }
  }
}
```

비공식 팬메이드 사이트예요. 원작 게임·방송사와는 관계없어요.
