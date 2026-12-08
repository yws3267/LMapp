# AI LifeMate 모바일 앱

Expo(React Native)로 만든 AI LifeMate 앱. 팀 백엔드(`/api/v1`)에 연결된다.
말로 일정·할 일을 등록하고, 겹치는 일정은 변경안으로 받아 **내가 승인**한다.
서버 없이 볼 때는 로그인 화면의 **예시 데이터로 둘러보기**를 누른다 (서버·AI 호출 없음).

| 화면 | 백엔드 API |
|---|---|
| 로그인 · 로그인 유지 | `POST /auth/login`, `GET /me` (저장된 토큰 확인, 401이면 로그아웃) |
| 홈 · 말로 입력 | `POST /assistant/interpret` → 확인 카드 → `/assistant/drafts/:id/execute` · `cancel` |
| 홈 · 다가오는 일정 / 할 일 | `GET /schedules?from&to`, `GET /todos`, `PATCH /todos/:id` |
| 변경안 (승인·거절·되돌리기) | `/replanning/proposals`, `/replanning/preview`, `.../approve` · `reject` · `undo` |
| 초대·알림 | `GET /invitations` (보기만), `/replanning/alerts` |
| 설정 | `/replanning/settings` |

## 실행

```bash
npm install
cp .env.example .env
npx expo start         # 휴대폰: Expo Go로 QR 코드
npx expo start --web   # PC 브라우저
```

`.env`의 `EXPO_PUBLIC_API_URL`에 서버 주소를 넣는다. 휴대폰에서는 `localhost` 대신 PC의 IP를 쓴다.

## 웹 배포 (GitHub Pages)

배포 주소: https://yws3267.github.io/LMapp/ — 서버 없이 **예시 데이터 모드**로만 동작한다.

```bash
EXPO_BASE_URL=/LMapp EXPO_PUBLIC_DEMO_ONLY=1 npx expo export --platform web --output-dir dist
touch dist/.nojekyll   # _expo 폴더가 무시되지 않게
```

`dist` 내용을 `gh-pages` 브랜치에 올리고, 저장소 Settings → Pages에서 `gh-pages` 브랜치를 고른다.

## 지금 범위

- 승인 버튼은 `pending` + `outcome: ready` + 변경 1건 이상 + 확인 기한 전일 때만 보인다.
- 되돌리면 다시 겹치거나 이미 시작된 일정이 있으면 서버가 막는다 (`REPLAN_007`).
- 초대 응답·개인 변경안 확인은 웹에서 한다. 앱은 목록만 보여준다.
- 화면을 여는 것만으로 AI를 부르지 않는다. 보내기·확인 버튼을 누를 때만 서버에 요청한다.

## 보안

- API 키는 앱에 넣지 않고 백엔드에서만 쓴다.
- 로그인 토큰은 `expo-secure-store`(기기 보안 저장소)에 저장한다. 웹 미리보기는 메모리에만 둔다(새로고침하면 다시 로그인).
