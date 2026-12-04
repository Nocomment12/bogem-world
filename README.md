# 답답해서 내가 직접 만든 보드게임 온라인 노코멘트 보겜 월드

친구끼리 링크 하나로 바로 하는 보드게임 모음. 가입 없이 각자 폰으로 해요.

## 구성

| 경로 | 내용 |
|---|---|
| `index.html` | 보겜 월드 첫 화면 (게임 진열대, 업데이트 기록) |
| `config.js` | 공통 설정: Firebase 설정값, reCAPTCHA 사이트 키, Gemini 모델 |
| `lib/bogem.js` | 공통 연결 모듈: 초대 코드 입장 + Firestore(방 데이터) + Gemini(AI) + App Check + 접속 기록 |
| `lib/chat.js` | 공통 방 채팅 (각자 플레이어 문서에 최근 30개 저장) |
| `hotel-ma/` | 호텔 체인 M&A (어콰이어 규칙) |
| `tiki/` | 티키 타워 (티키토플 규칙) |
| `one-more/` | 한 번만 더 (캔트스탑 규칙) |
| `sparrow/` | 참새와 용 (티츄 규칙, 동시 입력은 트랜잭션으로 처리) |
| `yacht/` | 요트 다이스 (세계 게임전집 51 규칙, 3D 주사위·효과음은 코드로 직접 그림·합성) |
| `fugitive/` | 탈주 42 (도망자 규칙, 2인 전용 추리 카드 게임) |
| `bull66/` | 황소 66 (젝스님트 규칙, 2~10명, 황소봇 포함) |
| `admin/` | 관리실 (관리자 비밀번호 필요) |

게임마다 Firestore 컬렉션을 따로 써요 (`hotel`, `tiki`, `onemore`, `sparrow`, `yacht`, `fugitive`, `bull`; 내린 히든 워드의 옛 방은 `hiddenword`에 남아 있어요). 새 게임은 새 폴더 + 새 컬렉션 이름 + `index.html`의 `GAMES` 목록에 한 줄 추가.

## 초대받은 사람만 입장

- 기기마다 자동으로 익명 로그인(Firebase Authentication의 ‘익명’ 사용 설정 필요)을 하고, 초대 코드를 한 번 입력해야 게임 서버를 쓸 수 있어요.
- `admin/`은 관리자 비밀번호를 아는 기기만 열려요. 친구별 초대 코드 만들기·끊기, 들어온 기기, 최근 접속·방 만들기·참여 기록을 봐요.
- 관리자 비밀번호는 아래 규칙의 자리에만 넣고, 이 저장소에는 올리지 않아요.

## Firestore 보안 규칙

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }
    function isAdmin() {
      return signedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid));
    }
    function isMember() {
      return signedIn() && (isAdmin() ||
        (exists(/databases/$(database)/documents/members/$(request.auth.uid)) &&
         get(/databases/$(database)/documents/members/$(request.auth.uid)).data.active == true));
    }
    function isGame(game) {
      return game.matches('^[a-z-]{2,20}$') && !(game in ['admins', 'members', 'invites', 'activity']);
    }

    match /{game}/{code} {
      allow read, write: if isGame(game) && code.matches('^[A-Z0-9]{5}$') && isMember();
      match /players/{pid} {
        allow list: if isGame(game) && code.matches('^[A-Z0-9]{5}$') && isMember();
        allow get, write: if isGame(game) && pid.matches('^p[a-z0-9]{10}$') && isMember();
      }
    }

    match /admins/{uid} {
      allow get: if signedIn() && request.auth.uid == uid;
      allow create: if signedIn() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['key', 'at'])
        && request.resource.data.key == '여기에-관리자-비밀번호';
      allow list, delete: if isAdmin();
    }

    match /invites/{code} {
      allow read, write: if isAdmin();
    }

    match /members/{uid} {
      allow get: if signedIn() && (request.auth.uid == uid || isAdmin());
      allow list, delete: if isAdmin();
      allow create: if signedIn() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['code', 'active', 'name', 'joined', 'seen', 'dev', 'visits', 'last'])
        && request.resource.data.active == true
        && request.resource.data.code is string
        && request.resource.data.code.matches('^[A-Z0-9]{8}$')
        && get(/databases/$(database)/documents/invites/$(request.resource.data.code)).data.active == true;
      allow update: if isAdmin() || (signedIn() && request.auth.uid == uid
        && resource.data.active == true
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name', 'seen', 'visits', 'last']));
    }

    match /activity/{id} {
      allow create: if isMember() && request.resource.data.uid == request.auth.uid
        && request.resource.data.keys().hasOnly(['uid', 'kind', 'game', 'room', 'name', 'at']);
      allow read, delete: if isAdmin();
    }
  }
}
```

비공식 팬메이드 사이트예요. 원작 게임·방송사와는 관계없어요.
