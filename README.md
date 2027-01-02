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
| `mystery/` | 죽은 자는 말이 없다 (7인 머더 미스터리: TV 진행 화면 + 심판 조종 화면 + 각자 휴대폰 책자·증거·밀담·투표) |
| `eunbaek/` | 우린 앞으로 어떻게 살아가야 하는가 (7인 선택형 미스터리: TV 애니메이션과 진행 화면 + 심판 조종 화면 + 각자 휴대폰) |
| `admin/` | 관리실 (관리자 비밀번호 필요) |

게임마다 Firestore 컬렉션을 따로 써요 (`hotel`, `tiki`, `onemore`, `sparrow`, `yacht`, `fugitive`, `bull`, `mm`, `eb`; 내린 히든 워드의 옛 방은 `hiddenword`에 남아 있어요). 새 게임은 새 폴더 + 새 컬렉션 이름 + `index.html`의 `GAMES` 목록에 한 줄 추가.

## 죽은 자는 말이 없다 (머더 미스터리)

- 한 게임에 화면이 세 가지예요. 심판 휴대폰은 `mystery/?gm`(조종 화면), 노트북은 `mystery/?screen#방코드`(TV에 띄우는 진행 화면), 플레이어는 `mystery/#방코드` 또는 진행 화면의 QR.
- 시나리오(책자·증거·정답)는 `mystery/scenario.enc.json`에 암호화돼 있고, 심판 기기에서 시나리오 암호를 넣어야 풀려요. 평문 원고와 암호는 이 저장소에 올리지 않아요.
- 심판 기기가 역할을 배정하면 각자의 책자만 `mm-secret/{방}/roles/{역할}`에 올라가요. 규칙상 본인 기기와 심판만 읽을 수 있고, 투표(`mm-secret/{방}/votes`)도 마찬가지예요.
- 밀담은 `mm-whisper/{방}/t/{대화}`에 저장되고 두 사람만 읽어요. 진행 화면에는 누가 누구와 밀담 중인지만 보여요.

## 우린 앞으로 어떻게 살아가야 하는가 (선택형 미스터리)

- 화면은 머더 미스터리와 같은 세 가지예요. 심판 `eunbaek/?gm`, 진행 화면 `eunbaek/?screen#방코드`, 플레이어 `eunbaek/#방코드` 또는 QR. 자리가 비면 컴퓨터가 대신 골라서 혼자서도 끝까지 넘겨 볼 수 있어요.
- 대본은 `eunbaek/scenario.enc.json`에, 영상과 사진은 `eunbaek/media/*.bin`에 암호화돼 있어요. 파일마다 열쇠가 다르고 그 열쇠는 대본 안에 있어서, 심판이 장면을 넘길 때 그 장면의 열쇠만 화면으로 나가요. 평문 원고, 원본 영상, 암호는 이 저장소에 올리지 않아요.
- 밤의 결과와 엔딩은 심판 기기에서만 계산해요. 플레이어 휴대폰에는 본인이 알아야 할 결과만 가요.
- 공개 방은 `eb/{방}`, 비밀 공간은 머더 미스터리 규칙을 그대로 써요. 각자의 책자는 `mm-secret/{방}/roles/{역할}`(본인과 심판만), 선택은 `mm-secret/{방}/votes/{역할}`(본인이 쓰고 심판만 읽음), 심판의 계산 기록은 `mm-secret/{방}/roles/gm`(심판만), 밀담은 `mm-whisper/{방}/t/{대화}`(두 사람만). 그래서 이 게임 때문에 보안 규칙을 바꿀 필요는 없어요.
- 영상 속 인물은 VRoid Studio 샘플 모델에 옷과 색을 입혀 만들었고, 저장소에는 완성된 영상만 있어요. 배경, 소품, 소리는 코드로 만들었어요.
- 인물의 움직임은 카네기멜런대 모션 캡처 자료(mocap.cs.cmu.edu)를 캐릭터에 맞춰 옮긴 거예요. 이 자료는 미국 국립과학재단(NSF EIA-0196217) 지원으로 만들어졌고, 원본 동작 파일은 저장소에 올리지 않아요.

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
      return game.matches('^[a-z-]{2,20}$') && !(game in ['admins', 'members', 'invites', 'activity', 'mm-secret', 'mm-whisper']);
    }
    // 머더 미스터리: 누가 어떤 역할인지 (역할 → 기기 uid)
    function castOf(room) {
      return get(/databases/$(database)/documents/mm-secret/$(room)).data.cast;
    }
    function isCast(room, role) {
      return signedIn() && castOf(room).get(role, '') == request.auth.uid;
    }

    match /{game}/{code} {
      allow read, write: if isGame(game) && code.matches('^[A-Z0-9]{5}$') && isMember();
      match /players/{pid} {
        allow list: if isGame(game) && code.matches('^[A-Z0-9]{5}$') && isMember();
        allow get, write: if isGame(game) && pid.matches('^p[a-z0-9]{10}$') && isMember();
      }
    }

    // 머더 미스터리 비밀 공간: 역할 책자와 투표는 본인과 심판만, 밀담은 두 사람만 읽을 수 있어요
    match /mm-secret/{room} {
      allow read: if room.matches('^[A-Z0-9]{5}$') && isMember();
      allow write: if isAdmin();
      match /roles/{role} {
        allow read: if isAdmin() || isCast(room, role);
        allow write: if isAdmin();
      }
      match /votes/{role} {
        allow read: if isAdmin() || isCast(room, role);
        allow create, update: if isCast(room, role)
          && request.resource.data.keys().hasOnly(['to', 'at'])
          && request.resource.data.to is string;
        allow delete: if isAdmin();
      }
    }
    match /mm-whisper/{room}/t/{tid} {
      allow read: if isAdmin() || (signedIn() && request.auth.uid in resource.data.m);
      allow create: if isMember() && room.matches('^[A-Z0-9]{5}$')
        && request.resource.data.m is list && request.resource.data.m.size() == 2
        && request.resource.data.m[0] == request.auth.uid
        && request.resource.data.r is list && request.resource.data.r.size() == 2
        && isCast(room, request.resource.data.r[0])
        && castOf(room).get(request.resource.data.r[1], '') == request.resource.data.m[1];
      allow update: if signedIn() && request.auth.uid in resource.data.m
        && request.resource.data.m == resource.data.m
        && request.resource.data.r == resource.data.r;
      allow delete: if isAdmin();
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
