# 아키텍처

앱 코드를 어디에 두고, 각 디렉터리가 무엇에 의존하는지를 정리한 문서다. React Native 하나로 만드는 이유는
[[ADR-005]], 저장소 · 네이티브 경계는 [[ADR-004]], 테스트 규칙은 [[ADR-006]] 에 있다.

## 지켜야 하는 규칙

- `features/*` 는 로컬 저장소와 네이티브 라이브러리를 직접 부르지 않고 `storage/` · `native/` 를 거친다
  ([[ADR-004]] 결정 1).
- `app/` 은 `storage/` 에서 타입만 가져온다. 저장된 값은 `features/` 의 함수나 스토어로 읽고 쓴다([[ADR-065]] 결정 8).
- 게임 수치(보스 목록 · 결정 가격 · 드랍 테이블)는 짐작해서 적지 않고 사용자 확인을 받아 넣는다([[ADR-019]]). 원본은 서버 표이고 앱
  번들에는 없다. 테스트 fixture 는 `packages/core/__fixtures__/game-data/` 에 있다.
- 화면은 `app/`, 기능의 상태와 로직은 `features/`, 공용 UI 는 `components/`, 타입은 `types/`, 범용 함수는
  `lib/` 에 둔다.
- 앱과 웹이 함께 쓰는 로직(`features/` · `lib/` · `storage/` · `nexon/` · `server/` · `native/` 의 포트)은 `packages/core` 에 둔다.
  core 는 플랫폼 패키지(`react-native` · `expo-*` 등)를 가져오지 않고, 플랫폼 기능은 포트로 받는다([[ADR-005]] 결정 8).
- 사용자가 눌러서 하는 저장은 저장소 함수를 `runManualSave` 로 감싸고, 그 안에서 부르는 저장소 함수마다 받은 세션을 넘긴다
  ([[ADR-579]] 결정 4). 서버가 받은 뒤에 기기에 남기려는 것이다. 세션을 넘기지 않은 저장소 함수가 기록 표에 쓰면 저장의 트랜잭션이
  끝나기를 기다리며 멈춘다. 절차는 `foundation/server-sync.md` 의 `손으로 적는 저장` 에 있다.
- 한 파일이 관심사를 둘 이상 다루면 나눈다. 줄 수는 기준이 아니다([[ADR-004]] 결정 7).
- 런타임 import 사이클을 만들지 않는다. 값은 정의한 파일에서 바로 가져온다([[ADR-005]] 결정 7).

## 디렉터리

저장소는 pnpm 작업 공간이다. 앱은 `apps/mobile` 에, 웹은 `apps/web` 에, 앱과 웹이 함께 쓰는 로직은 `packages/core` 에, 글자 계단 · 아이콘 좌표 · 스플래시 그림 · 보스 난이도 배지 색 · 고가 드롭의 오로라 색 · 고가 드롭 연출의 배경색과 아이템 자리 · 캐릭터 초상화의 치수와 호는 `packages/tokens` 에 있다. 저장소 루트에는 그 밖의 것
(문서 · 안내 사이트 · 저장소 스크립트)이 남는다. 루트에서 `pnpm install` 한 번으로 작업 공간 전체의 패키지를 깔고, `node_modules` 는
루트 하나에 모인다([[ADR-005]] 결정 4).

문서에 적는 소스 경로는 그 파일이 든 패키지의 소스 폴더 기준이다. 앱은 `apps/mobile/src`, core 는 `src` 가 없어 `packages/core` 자체다.
`app/` · `components/` · `hooks/` · `navigation/` 은 앱에, `features/` · `lib/` · `storage/` · `nexon/` · `server/` · `native/` · `types/` 는
대부분 core 에 있다. 같은 경로가 앱과 core 에 함께 있지 않아서 경로 하나로 파일 하나를 찾는다. 웹의 파일은 `apps/web/src/` 부터 적는다.
웹에도 `app/` · `components/` · `navigation/` · `storage/adapters/` 가 있어 앱의 경로와 겹치기 때문이다. tokens 는 폴더 없이 파일만 있어 `packages/tokens/typography.cjs` 처럼 적고,
패키지 밖의 파일은 저장소 루트 기준으로 적는다.

```
package.json · pnpm-workspace.yaml · pnpm-lock.yaml   작업 공간. 설치 설정(nodeLinker · 패치 · 설치 스크립트)은 pnpm-workspace.yaml
jest.config.js · tsconfig.json · eslint.config.mjs    저장소 전체의 테스트 · 타입 · 린트. 앱은 자기 설정을 따로 둔다
__tests__/        저장소 규칙 테스트(ADR · 소스 문체)
docs/             설계 문서
ota/              Capacitor 앱 사용자를 스토어로 보내는 매니페스트(ADR-005 결정 6)
scripts/          ADR 번호 받기 · 안내 사이트 빌드와 배포 · 웹 배포 · 디자인 기록의 소스 해시 · 넥슨 API 계측
workers/          Cloudflare Worker(OTA 매니페스트)
site/             안내 사이트(mapleroutine.store · info.mapleroutine.store)
apps/mobile/      앱
├── index.ts      진입점. 포트 주입 → 게임 데이터 덮어쓰기 → 스플래시 유지 → 백그라운드 핸들러 등록 → registerRootComponent
├── App.tsx       루트 컴포넌트
├── app.json · app.config.js · metro.config.js · babel.config.js · jest.config.js · tsconfig.json
├── modules/      로컬 Expo 모듈 셋(capacitor-storage · app-background · app-system-bars)
├── android/ · ios/  커밋된 네이티브 프로젝트. expo prebuild 를 돌리지 않는다
├── patches/      설치하면서 고쳐 쓰는 패키지의 패치(pnpm-workspace.yaml 의 patchedDependencies)
├── scripts/      에셋 목록 생성 · OTA 발행 · 앱 그림 만들기 · 디자인 기록 · 앱 디자인 시스템 아티팩트에 올릴 토큰(design-tokens.mjs)과 부품
│                 묶음 · 카드 만들기(design-system.mjs) · 앱 화면 캔버스에 올릴 화면 묶음 · 캔버스 화면 만들기(design-canvas.mjs)
├── design-system/  앱 디자인 시스템의 앱 부품 브라우저 판(parts/) · 카드(previews/) · react-native-svg 같은 RN 모듈의 DOM 대체 파일(shims/) · RN 기본 배치의 DOM 상자 · 그림 도움(image.tsx) · 테마 훅 · 그리는 기기(device.ts) · 데모 값과 게임 그림 준비(setup.ts) · 장면의 시각(clock.ts) · 앱 화면의 화면 판(screens/) · 앱 화면 캔버스의 페이지 표와 페이지 정의(canvas/)
└── src/
    ├── app/          화면. 기능별 디렉터리와 AppShell · prehydrate
    ├── navigation/   react-navigation 배선. 루트 스택 · 탭 · 라우트 표
    ├── features/     앱만 쓰는 기능 상태. 직업 테마 · 키보드 높이
    ├── components/   공용 UI. atoms · molecules · organisms · templates 네 단계
    ├── hooks/        화면이 같이 쓰는 훅
    ├── theme/        ThemeProvider · NativeWind 변수 · 글자 배율 범위
    ├── constants/    style(스타일 상수)
    ├── lib/          화면 치수 계산 · 직업 테마 · 테마 배경 그림 · 그림 자르기 배치
    ├── storage/      기기 저장소의 RN 어댑터(adapters/) · 직업 테마 저장
    ├── native/       네이티브 기능의 RN 어댑터(adapters/) · 인앱 브라우저 · 테마 색 포트
    ├── data/         직업 테마
    ├── assets/       그림. generated/ 에 커밋된 목록이 있다(ADR-009)
    ├── types/        직업 테마 타입
    ├── boot.ts       포트 주입(installPorts) · 게임 데이터 덮어쓰기(loadGameData)
    └── boot-splash.ts  첫 렌더까지 스플래시를 유지하는 실패 안전 타이머
apps/web/         웹(Next.js). 비로그인 홈(/) · 넥슨 로그인 마무리(/auth/nexon)와 앱 화면을 옮긴 페이지다. 페이지마다 그리는 것은 navigation.md 의 웹 주소 표가 가리키는 기능 문서에 있다(ADR-307)
├── next.config.ts  정적 내보내기(out/) · core 와 tokens 를 함께 컴파일 · Turbopack 루트
├── tailwind.config.cjs · postcss.config.mjs  Tailwind CSS v4. 글자 계단만 tokens 에서 읽고 나머지 테마는 globals.css
├── package.json · tsconfig.json · jest.config.js · eslint.config.mjs · .oxlintrc.json
├── .env.example  광고 환경 변수 목록. .env.local 로 복사해 채운다(features/ads.md)
├── deploy/       앱 박스 nginx 가 루트에서 웹을 내는 설정(mapleroutine-web.conf). 올리기는 루트 scripts/deploy-web.sh(pnpm deploy:web)
├── scripts/      빌드 · 개발 서버 앞에서 공지 · FAQ 를 서버에서 받아 .posts/posts.json 에 적기(fetch-posts.mjs) ·
│                 내보낸 파일 검사(check-export.mjs. pnpm build:web 이 빌드 뒤에 돌린다) · 웹 디자인 시스템 아티팩트에 올릴 부품 묶음 · 카드 ·
│                 토큰 만들기(design-system.mjs. 토큰은 design-tokens.mjs) · 올린 때의 해시 기록(design-record.json)
├── design-system/  웹 디자인 시스템의 미리보기 카드. previews/ 가 components/ 와 같은 경로의 카드 소스이고, demo.ts 가 카드의 데모 값,
│                 notices.ts 가 카드의 운영 공지, setup.ts 가 카드를 그리기 전에 거는 그림 주소 · 메이플 ID 이름이다. 웹 빌드에는 들지 않는다
├── public/       주소 그대로 내는 파일. landing/ 은 비로그인 홈의 그림이다
└── src/
    ├── app/          페이지(App Router). 폴더 경로가 주소이고, layout.tsx 가 모든 페이지의 틀 · 테마 스크립트 · 색을 건다.
    │                 web-shell.tsx 가 부팅 · 잠금 창 · 토스트 · 주소 막기를 맡고, onboarding/ 은 온보딩 창을, mvp-grade/ 는 MVP 등급
    │                 묻는 창을, resumable-task/ 는 작업 진행 · 이어서 하기 창을, inventory/ 는 인벤토리(넓은 폭은 떠 있는 창과 가방 단추, 1024 미만은 `/inventory` 페이지)와 상단 바의 얼굴을 세운다.
    │                 site-ads.tsx 가 광고 스크립트와 광고 자리를 놓고, ads.txt/ 가 빌드할 때 ads.txt 를 만든다
    ├── components/   공용 UI. 앱처럼 atoms · molecules · organisms · templates 네 단계
    ├── navigation/   상단 바의 메뉴 표와 주소로 지금 칸을 찾는 함수(menu.ts) · 로그인 상태로 주소를 막는 함수(access.ts) ·
    │                 넥슨 연동에서 돌아와 계정 관리 창을 여는 주소(settings-links.ts) · 그 주소의 꼬리를 읽고 지우는 훅(location-hash.ts) ·
    │                 좁은 폭에서 연 페이지와 창을 뒤로 가기로 닫는 훅(back-closes-page.ts · phone-pages.ts) ·
    │                 사용 로그에 적을 앱 화면 이름(usage-screens.ts) · 주소마다의 화면 종류(screen-kinds.ts) ·
    │                 공지 · 개발 노트 · 자주 묻는 질문 페이지의 주소(post-paths.ts)와 `[id]` 칸이 든 라우트 맞추기(route-pattern.ts)
    ├── theme/        첫 그림 전에 라이트 · 다크를 거는 스크립트
    ├── frame/        페이지 틀의 폭 구간(좁음 · 중간 · 넓음)과, 첫 그림 전에 그 구간을 `<html data-frame>` 에 거는 스크립트(frame-boot.ts) ·
    │                 지금 구간을 읽는 훅(use-frame.ts) · 구간마다의 튜토리얼 배치(use-tutorial-layout.ts)
    ├── features/     웹만 쓰는 기능. notices/(서버에서 받은 공지를 나눠 주는 자리 · 소식 창의 상태 · 그릴 글을 고르는 함수) ·
    │                 auth/(넥슨 로그인으로 탭을 보냈다 돌아오는 왕복) · session/(로그인 창 · 캐릭터 관리 창의 열림과 로그인 창의 단계 ·
    │                 브라우저가 저장소를 막았는지) ·
    │                 cashbook/(거래 내역의 `거래로 이동` 이 가계부에 넘기는 기록) · inventory/(인벤토리 창의 열림 · 접힘 · 옮긴 자리와
    │                 화면 안에 가둔 창의 자리) · ads/(광고 환경 변수 · 광고를 띄우는 페이지 · 여백 광고와 폭 구간마다의 맨 위 · 본문 끝 광고 크기) ·
    │                 usage-log/(웹의 방문 · 화면을 사용 로그에 적는 훅) · posts/(빌드할 때 받아 둔 공지 · FAQ 를 읽는 곳과 FAQ 페이지에 둘
    │                 묶음 고르기. 읽는 파일은 기기 저장소가 아니라 빌드 앞에서 scripts/fetch-posts.mjs 가 적은 것이고, 빌드할 때만 읽는다)
    ├── lib/          범용 함수와 훅. 꺾은선 경로(spark-path.ts) · 게임 데이터 그림의 주소(image-ref.ts) · 그림 자르기(image-crop.ts) ·
    │                 남은 시간 숫자(countdown.ts) · 쪽 나누기(paging.ts) · 일정 간격으로 도는 시계(use-now.ts) · 팝오버를 붙일 자리(use-popover-anchor.ts) ·
    │                 이름 칸 줄 나누기(name-lines.ts) · 스케줄러 판 목록 줄 나누기(schedule-lines.ts) · 화면 크기(use-viewport-size.ts)
    ├── storage/      기기 저장소의 웹 어댑터(adapters/). SQLite 는 전용 워커에서 OPFS 에 연다. 넥슨 로그인의 짝을 탭에 두는 곳(nexon-sign-in.ts) ·
    │                 이 사이트가 마지막으로 보인 시각을 탭끼리 함께 보는 곳(usage-seen-at.ts) · 브라우저가 저장소를 막았는지 보는 함수(storage-access.ts)
    ├── native/       네이티브 포트의 웹 어댑터(adapters/). 브라우저에 없는 기능은 아무 일도 하지 않는 포트(web-absent.ts)다
    ├── types/        타입을 내지 않는 패키지의 선언
    └── boot.ts       포트 주입(installPorts) · 게임 데이터 열기(startWebData) · 셸이 첫 렌더에서 부르는 한 번의 부팅(bootWebOnce)
packages/core/    앱과 웹이 함께 쓰는 로직. src 없이 폴더를 바로 둔다. 앱과 웹은 @maple-routine/core/<경로> 로 가져온다
├── package.json · tsconfig.json · jest.config.js · eslint.config.mjs · .oxlintrc.json
├── __tests__/    core 의 경계 검사(플랫폼 패키지 · 앱을 가져오지 않는지)
├── features/     기능별 상태(zustand 스토어)와 로직
├── lib/          범용 함수. 화면 상태를 갖지 않는다
├── constants/    domain(게임 규칙 상수) · links.ts(앱과 웹이 내보내는 바깥 주소) · tool-cards.ts(유틸리티 도구 카드) · release-notes.ts(개발 노트와 OTA 노트의 원본)
├── nexon/        넥슨 Open API 클라이언트와 응답 정규화
├── server/       우리 서버(api.mapleroutine.store/v1) 클라이언트
├── storage/      기기 저장소. ports.ts · sqlite/ 와 키마다의 읽고 쓰는 함수
├── native/       네이티브 기능의 포트(ports.ts)와 그 앞 함수
├── navigation/   하단바 그룹 표 · 라우트 이름 타입
├── types/        공용 타입
└── __fixtures__/ 테스트가 쓰는 게임 데이터 표와 그림 경로
packages/tokens/  앱과 웹이 함께 쓰는 디자인 값. @maple-routine/tokens/<파일> 로 가져온다
├── package.json
├── typography.cjs  글자 크기 · 줄 높이 · 굵기 표. 역할마다 고르는 표는 design-system/typography.md
├── icon-paths.ts   lucide 에 없는 그림 아이콘 여섯(단풍잎 · 배낭 · 카카오톡 · 수익 · 원 없는 물음표 · 튜토리얼의 손가락)의 좌표
├── clear-mark.ts  앱 스케줄러 타일의 `CLEAR` 글자 SVG 패스와 색. apps/mobile/scripts/make-clear-mark.py 가 만든다
├── splash-leaf.ts  스플래시의 모서리를 둥글린 단풍잎 경로. 앱 로그인 화면과 웹 로그인 창의 이름 묶음도 쓴다
├── splash-wordmark.ts  `메이플 루틴` 글자의 SVG 패스. apps/mobile/scripts/make-splash-wordmark.py 가 만든다. 웹 로고 · 로그인 창도 쓴다
├── difficulty-badge.ts  보스 난이도 배지의 칠 · 테두리 · 글자 색. 앱의 `Badge` 와 웹의 `DifficultyBadge` 가 같은 값을 읽는다
├── aurora.ts  고가 드롭의 오로라 · 금속 띠 색. 앱과 웹의 `HologramSheen` · `ValuableDropMark` · `AuroraText` 가 같은 값을 읽는다
├── drop-effect.ts  고가 드롭 연출의 배경색과 가운데 아이템 자리. 앱과 웹의 `DropEffectOverlay` 가 같은 값을 읽는다
├── quest-color.ts  남은 스케줄 퀘스트 이름표의 바탕색과 글자색. 컨텐츠 키마다 라이트 · 다크. 앱의 `ScheduleChecklist` 와 웹의 `RemainingScheduleWidget` 이 같은 값을 읽는다
└── portrait-metrics.ts · portrait-arc.ts  캐릭터 초상화의 치수와 링 · 글자 호 계산. 앱의 `CharacterPortrait` 와 웹의 `CharacterRail` 이 같은 값을 읽는다
```

## 레이어

| 디렉터리 | 의존하는 것 | 하는 일 |
|---|---|---|
| `app/` | `features/` · `components/` · `hooks/` · `navigation/` | 화면을 그린다. `storage/` 에서는 타입만, 햅틱 같은 네이티브 기능은 `native/` 에서 가져온다 |
| `features/` | `storage/` · `native/` · `nexon/` · `server/` · `lib/` | 기능 상태와 흐름. 플랫폼 라이브러리를 모른다 |
| `storage/` · `native/` | 자기 `ports.ts` | 저장소 · 네이티브 기능을 감싼다. 포트와 그 앞 함수는 core 에, 플랫폼 라이브러리를 부르는 `adapters/rn-*` 는 앱에, `adapters/web-*` 는 웹에 있다 |
| `nexon/` · `server/` | `lib/` | 외부 API 를 감싼다. 응답을 앱 타입으로 정규화한다 |
| `lib/` · `types/` · `data/` | 없음 | 순수 함수 · 타입 · 정적 데이터 |

## 부팅 순서

`apps/mobile/index.ts` 가 모듈 최상위에서 이 순서로 부른다.

1. `installPorts()` 가 포트 스물다섯(저장소 셋 · 네이티브 스물둘)을 주입한다. 주입 전에 포트를 쓰면 던지므로 가장
   먼저 부른다([[ADR-004]] 결정 2). 손으로 적는 저장이 부를 동기화의 함수 셋도 여기서 꽂는다(`setManualSaveSync`). 꽂기 전의 저장은
   던진다.
2. `loadGameData()` 가 기기 사본과 서버 응답으로 게임 데이터 표를 덮어쓴다. Preferences 를 읽으므로 포트 주입 뒤다.
   결과는 기다리지 않는다([[ADR-020]]). 1.1.0 기기 변환도 여기서 건다. 저장소를 건드리기 전에 기록 접근을 막고, 게임 데이터가
   준비되고 점검 잠금이 풀려 있으면 변환한 뒤 푼다([[ADR-286]] 결정 1).
3. `holdSplashUntilAppReady()` 가 첫 렌더까지 스플래시를 유지한다([[ADR-013]]).
4. FCM 백그라운드 메시지 핸들러 · notifee 백그라운드 이벤트 핸들러 · 백그라운드 태스크를 등록한다. OS 가 꺼진 앱을
   깨울 때 핸들러를 찾으려면 모듈 최상위에 있어야 한다([[ADR-056]] · [[ADR-057]]).
5. `registerRootComponent(App)`.

첫 렌더 뒤에는 `AppShell` 이 인증 · 진입 단계 · 테마 · 추적 모드 · 드롭 연출 설정을 저장소에서 읽어 오고, 탭이
그릴 것을 미리 받는 예열은 `app/prehydrate.ts` 가 동적 import 로 부른다([[ADR-027]]).

## 상태

| 무엇 | 어디 |
|---|---|
| 화면과 기능의 클라이언트 상태(선택 캐릭터 · 테마 · 인증 · 탭 · 필터) | `features/*/store.ts` 의 zustand 스토어 |
| 넥슨 · 우리 서버에서 받은 값(스케줄 · 캐릭터 기본 정보 · 캐릭터 목록 · 공지 · 시세 · 결산 · 직접 완료)과 기기에서 읽은 값(보스 수익 기간 · 가계부 줄 · 드롭 히스토리 · 직접 적은 완료 · 파티 약속) | `features/query/` 의 TanStack Query 캐시 하나. 결산과 직접 완료를 뺀 받은 값은 SQLite `query_cache` 에 저장하고, 데이터 모양을 바꾸면 그 종류의 번호(`features/query/persist.ts` 의 `QUERY_SHAPES`)를 올린다. DB 읽기 쿼리는 표의 판이 오르면 무효화된다(`features/query/invalidation.ts`, [[ADR-142]]). 같은 작업 안에서 오른 표는 한 번에 무효화하고, 안 보이는 화면의 쿼리는 구독을 끊어 다시 보일 때 읽는다. 스토어에는 화면 상태와 결산 · 직접 완료 · 공지 배너를 닫은 기록만 남는다 |
| 서버에 원본이 있는 게임 데이터 표 | `lib/game-data/` 의 표. `features/game-data/sync.ts` 가 받아 `storage/game-data-copy.ts`(SQLite)와 문서 디렉터리에 둔다([[ADR-020]]) |
| 기기에 남는 값 | `storage/`. 키와 스키마는 `persistence/` 문서에 있다 |

## 네이티브 기능

| 기능 | 라이브러리 | 감싸는 곳 |
|---|---|---|
| Key-Value 저장소 | 로컬 모듈 `apps/mobile/modules/capacitor-storage` | `storage/adapters/rn-preferences.ts` |
| SQLite | `@op-engineering/op-sqlite` | `storage/adapters/rn-sqlite.ts` |
| OTA | `expo-updates` | `native/adapters/rn-live-update.ts`([[ADR-011]]) |
| 로컬 알림 · 원격 푸시 | `@notifee/react-native` · `@react-native-firebase/messaging` | `native/adapters/rn-notifications.ts` · `rn-push.ts`([[ADR-056]]) |
| 광고 | `react-native-google-mobile-ads` | `native/adapters/rn-ads.ts`([[ADR-014]]) |
| 인앱 브라우저 | `expo-web-browser` | `native/adapters/rn-browser.ts` |
| 햅틱 | `expo-haptics` | `native/adapters/rn-haptics.ts` |
| 클립보드 | `expo-clipboard` | `native/adapters/rn-clipboard.ts`([[ADR-001]] 결정 12) |
| 앱 안 리뷰 요청 | `expo-store-review` | `native/adapters/rn-store-review.ts`([[ADR-052]] 결정 10) |
| uuid | `expo-crypto` | `native/adapters/rn-uuid.ts`([[ADR-074]] 결정 13) |
| 스플래시 · 상태바 · 시스템 바 · 키보드 · 뒤로 가기 · 색 모드 · 테마 표면 | Expo 모듈 · 로컬 모듈 `app-system-bars` · `app-background` | `native/adapters/rn-*.ts` |
| 이미지 내보내기 | `react-native-view-shot` · `expo-sharing` · `expo-media-library` · `expo-file-system` | 아직 없다. 바이너리에만 들어 있다([[ADR-004]] 결정 4) |

## 런타임 import 사이클을 만들지 않는다

값은 그 값을 정의한 파일에서 바로 가져온다. 재수출(`index.ts`)을 거쳐 가져오면 자기 자신으로 돌아오는 고리가
생기기 쉽다. 타입만 필요할 때는 `import type` 이 빌드에서 지워지므로 재수출을 거쳐도 된다. 이유는 [[ADR-005]] 결정 7 에
있고, `apps/mobile/src/__tests__/require-cycle-policy.test.ts` 가 `apps/mobile/src/` 와 `packages/core` 전체를 한 그래프로 검사한다.

저장 실행기(`features/manual-save/run.ts`)는 동기화(`features/server-sync`)를 가져오지 않는다. 동기화는 받은 뒤 화면을 다시 읽히려고
화면 스토어들을 가져오고, 스토어들은 저장하려고 실행기를 가져온다. 그래서 실행기는 `features/manual-save/sync-slot.ts` 에 꽂힌 함수를
부르고, 앱과 웹의 `boot.ts` 가 동기화의 함수(`features/server-sync/manual-save-sync.ts`)를 꽂는다.

## 테스트

러너는 jest 하나다. `*.test.ts(x)` 는 RN 을 렌더하거나 RN 모듈을 목으로 바꾸는 테스트다. `*.spec.ts(x)` 는 vitest
시절의 이름이라 대부분 RN 을 렌더하지 않는 로직 테스트지만, RN 을 렌더하는 것도 있다. core 의 테스트도 앱과 같은 jest-expo
환경과 setup 으로 돈다. 웹의 테스트는 `next/jest` 로 Next 와 같은 변환을 써서 Node 환경에서 돈다. 작업 중에는 바꾼 경로만 저장소 루트에서 돌린다.

```bash
pnpm exec jest packages/core/lib apps/mobile/src/app/utility   # 테스트. 바꾼 경로만
pnpm typecheck                                                # 타입. 전역, 3초
pnpm exec oxlint apps/mobile/src apps/web/src packages/core   # 린트. 최종은 pnpm lint
```

규칙과 이유는 [[ADR-006]] 에 있다. 빌드 캐시(ccache · Gradle · watchman)는 `release.md` 의 빌드 캐시에 있다.
