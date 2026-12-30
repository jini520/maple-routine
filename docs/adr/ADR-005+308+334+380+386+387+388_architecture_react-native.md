# ADR-005+308+334+380+386+387+388 React Native 앱 하나로 만들고, 웹과 한 저장소에 둔다

> ⚪ 미구현
> 옛 번호: ADR-128 · ADR-154 · ADR-155
> 관련 소스: `package.json` · `pnpm-workspace.yaml` · `jest.config.js` · `tsconfig.json` · `apps/mobile/package.json` · `apps/mobile/app.json` · `apps/mobile/index.ts` · `apps/mobile/src/` · `apps/mobile/modules/capacitor-storage/` · `apps/mobile/src/storage/adapters/` · `packages/core/` · `packages/tokens/` · `apps/web/` · `ota/` · `apps/mobile/tailwind-v4-axes.cjs`

## 배경

이 앱은 처음에 Capacitor 로 만들었다. 웹뷰 하나에 화면 전체를 그리고, 그 위에 네이티브 기능을 붙이는
방식이다. 이 방식은 두 가지에서 한계에 부딪혔다.

- **광고를 콘텐츠 사이에 넣을 수 없었다.** 보스 카드 목록 전체가 웹뷰 안의 DOM 이라, 카드 3번과 4번 사이에
  네이티브 광고 뷰를 끼울 방법이 없었다. 쓸 수 있는 것은 전면광고와 위아래 고정 배너뿐이었다.
- **화면 전환을 직접 만들어야 했다.** iOS 식 push 전환과 가장자리 스와이프를 웹 코드로 흉내 내느라 천 줄
  가까운 코드가 생겼고, 그 부분을 고칠 때마다 비슷한 문제가 다시 나왔다.

옮기기를 망설인 것은 OTA 를 못 쓰게 될까 걱정해서였는데, 실제로는 문제가 없었다. React Native 번들은
Hermes 가 해석해 실행하는 코드다. 그래서 앱 스토어와 Play 정책이 인터프리터 코드 다운로드에 허용하는 예외에
웹뷰와 똑같이 해당된다.

## 결정

### 결정 1. 앱은 React Native(Expo · Hermes · Metro) 하나로 만든다

Android 와 iOS 를 같은 코드로 낸다. 화면 전환은 react-navigation 의 네이티브 스택이 맡고, OTA 는
`expo-updates` 로 이어 간다([[ADR-011]]).

Flutter 도 검토했지만 고르지 않았다. OTA 는 유료 서드파티(Shorebird)에 기대야 하고, 인라인 광고는
PlatformView 를 거쳐 성능이 떨어지며, 화면에 나오기 전에 노출이 집계돼 AdMob 계정이 정지될 위험이 있었다.
무엇보다 기존 TypeScript 코드를 하나도 다시 쓸 수 없었다.

### 결정 2. 기존 사용자 데이터는 옮기지 않고, Capacitor 가 쓰던 저장소를 그대로 연다

기존 데이터는 Capacitor 안이 아니라 OS 가 앱마다 내주는 표준 저장소에 있다. 그 저장소는 번들 ID
(`com.mapleroutine.app`)에 묶여 있어서, 같은 번들 ID 로 만든 React Native 앱이 그대로 읽을 수 있다.

| 저장소 | 위치 | 여는 코드 |
|---|---|---|
| Preferences (Android) | `CapacitorStorage` 라는 이름의 SharedPreferences 파일. 키에 접두사가 없다 | `apps/mobile/modules/capacitor-storage/` |
| Preferences (iOS) | `UserDefaults.standard`. 키 앞에 `CapacitorStorage.` 가 붙는다 | `apps/mobile/modules/capacitor-storage/` · `storage/adapters/capacitor-storage-keys.ts` |
| SQLite | `boss_profitSQLite.db`. 암호화하지 않은 표준 SQLite 파일. Android 는 앱의 `databases/`, iOS 는 앱 컨테이너의 `Documents/` | `storage/adapters/capacitor-sqlite-open.ts` · `rn-sqlite.ts` |

데이터를 한 번 복사해 옮기는 방법은 고르지 않았다. 옮기는 코드는 첫 실행에서 한 번에 성공해야 하는데,
프레임워크를 바꾸는 릴리스는 OTA 로 고칠 수도 없다. 같은 저장소를 열면 실패해도 데이터가 안 보일 뿐
원본은 그대로 남는다. 경로와 키를 정하는 규칙은 `persistence/capacitor-storage.md` 에 있다.

이 방법은 번들 ID 와 Android 업로드 키가 같아야 성립한다. 서명 키가 바뀌면 OS 가 업데이트가 아니라 새
설치로 처리해서 앱 데이터 디렉터리가 새로 만들어진다([[ADR-008]]).

### 결정 3. 이름에 `capacitor` 가 붙은 저장소 코드는 지우지 않는다

`apps/mobile/modules/capacitor-storage/` · `storage/adapters/capacitor-storage-keys.ts` · `capacitor-sqlite-open.ts` 의
`capacitor` 는 프레임워크가 아니라 기존 사용자 데이터가 있는 저장소의 이름이다. Capacitor 를 정리한다고
이 파일들을 지우면 기존 사용자의 데이터가 아무 오류 없이 읽히지 않게 된다.

### 결정 4. 저장소는 pnpm 작업 공간이고, 앱은 `apps/mobile` 에, 웹은 `apps/web` 에, 공용 로직은 `packages/core` 에, 공용 디자인 값은 `packages/tokens` 에 있다

앱(`app.json` · `index.ts` · `App.tsx` · `android/` · `ios/` · `modules/` · `patches/` · `src/` · 앱 설정)은 `apps/mobile` 에 있다.
앱과 웹이 함께 쓰는 로직은 `packages/core` 에, 글자 계단(`typography.cjs`) · 아이콘 좌표(`icon-paths.ts`) · 스플래시의 잎과 이름 글자(`splash-leaf.ts` ·
`splash-wordmark.ts`) · 보스 난이도 배지 색(`difficulty-badge.ts`) · 고가 드롭의 오로라 색(`aurora.ts`) · 고가 드롭 연출의 배경색과 아이템
자리(`drop-effect.ts`) · 남은 스케줄 퀘스트 이름표의 색(`quest-color.ts`) · 캐릭터 초상화의 치수와 호(`portrait-metrics.ts` ·
`portrait-arc.ts`)는 `packages/tokens` 에, 웹(Next.js)은 `apps/web` 에 있다(결정 8).
저장소 루트에는 그 밖의 것이 남는다. `docs/` · `site/` · `ota/` · `workers/` · `__tests__/`(저장소 규칙 테스트)와, 저장소 전체를 보는
스크립트(`scripts/adr-number.mjs` · `build-site.mjs` · `deploy-site.sh` · `deploy-web.sh` · `design-hash.mjs` · `probe-nexon-api.mjs`)다. 앱을 발행하고 그림을
만드는 스크립트는 `apps/mobile/scripts/` 에 있다. 결정 8 의 1번 PR 로 옮겼다.

패키지는 루트에서 `pnpm install` 한 번으로 작업 공간 전체를 깐다. 설치 설정은 모두 `pnpm-workspace.yaml` 에 있다.

- `nodeLinker: hoisted` 로 `node_modules` 를 npm 처럼 패키지를 끌어올린 평평한 폴더로 루트 하나에 만든다. RN 자동 연결 · Metro · Podfile 이 패키지를
  `node_modules` 아래 실제 폴더로 찾기 때문이다. `.npmrc` 에 두지 않는 이유는 npm(npx)이 모르는 설정이라며 부를 때마다 경고하기 때문이다.
- 패치는 `patchedDependencies` 로 적용한다. 패치 파일은 `apps/mobile/patches/` 에 있고 경로는 패키지 폴더 기준이다. pnpm 이 패치한
  패키지를 따로 저장해 두므로 설치한 폴더의 파일을 고쳐 쓰지 않는다. 새 패치는 `pnpm patch <패키지>@<버전>` 이 내준 사본을 고친 뒤
  `pnpm patch-commit --patches-dir apps/mobile/patches <사본 경로>` 로 적는다.
  `patch-commit` 은 파일을 `<패키지>@<버전>.patch` 로 만들고, `pnpm-workspace.yaml` 의 최상위 항목 순서를 바꾸고, `pnpm-lock.yaml` 에서
  패치와 관계없는 줄을 빼기도 한다. 파일 이름을 다른 패치와 같은 꼴(`react-native-svg+15.15.4.patch`)로 바꾸고 두 파일의 경로를
  그 이름으로 고친 뒤, 패치 말고 바뀐 순서와 줄은 되돌린다. 패치 가드 테스트가 패치 파일을 그 꼴의 앞부분으로 찾기 때문이다.
  마지막에 `pnpm install --frozen-lockfile` 이 통과하는지 본다.
- 설치 스크립트는 `onlyBuiltDependencies` 에 적은 것만 돌린다. 지금은 `@shopify/react-native-skia` 하나다. 설치 때 네이티브 라이브러리를
  정해진 폴더로 복사해서, 빼면 iOS · Android 빌드가 실패한다.
- `overrides` 에는 버전을 못박는 의존을 적는다. 지금은 reanimated 가 번들에 싣는 `semver` 하나를 7.8.5 로 못박았다. npm 의
  `package-lock.json` 을 `pnpm-lock.yaml` 로 옮길 때 pnpm 이 같은 범위의 여러 버전을 가장 새 것 하나로 합쳤는데, 앱 번들에 들어가는
  것 가운데 버전이 바뀐 것이 이것 하나였다. 번들 밖(빌드 · 개발 도구)에서 합쳐진 것은 앱이 싣는 것이 같아서 두었다.

import 경로에 alias 를 두지 않는다. 한 패키지 안에서는 상대 경로로 쓰고, 앱은 core 를 패키지 이름(`@maple-routine/core/<경로>`)으로
가져온다. 패키지 이름은 pnpm 이 `node_modules/@maple-routine/core` 에 `packages/core` 로 가는 링크를 두어 풀린다. 그래서 tsc · Metro ·
jest 가 같은 경로를 보고, 설정 사이에 경로 매핑이 어긋날 일이 없다.

도구는 모두 저장소 루트에서 돌린다.

| 명령 | 하는 일 |
|---|---|
| `pnpm typecheck` | 루트 `tsconfig.json`(저장소 규칙 테스트) · `packages/core/tsconfig.json` · `apps/mobile/tsconfig.json` · `apps/web/tsconfig.json` 을 `tsgo` 로 검사한다 |
| `pnpm test` | 루트 `jest.config.js` 가 project 넷을 돌린다. 앱(`apps/mobile/jest.config.js`) · 웹(`apps/web/jest.config.js`) · core(`packages/core/jest.config.js`) · 저장소(`__tests__/` · `scripts/` · `ota/`)다 |
| `pnpm lint` | `eslint .`. ESLint 는 파일마다 가장 가까운 설정을 써서 앱 · 웹 · core 의 파일은 그 패키지의 `eslint.config.mjs` 로, 나머지는 루트 설정으로 린트된다. oxlint 도 패키지마다 `.oxlintrc.json` 을 둔다 |
| `pnpm start` · `pnpm ios` · `pnpm android` | 앱의 같은 이름 스크립트(Expo CLI)를 부른다 |
| `pnpm web` · `pnpm build:web` | 웹의 개발 서버(`next dev`)와 정적 내보내기(`next build`, 결과는 `apps/web/out/`)를 부른다 |

앱의 설정은 jest 를 어느 폴더에서 돌려도 같은 결과가 나오게 앱 폴더를 기준으로 경로를 적는다. Tailwind 는 `content` 의 상대 경로를
실행한 폴더 기준으로 풀고, jest-expo 프리셋은 babel 설정을 실행한 폴더에서 찾는다. 둘 다 루트에서 돌리면 스타일이 통째로 비거나
NativeWind 변환이 빠져서, `tailwind.config.js` 의 `content` 와 `jest.config.js` 의 babel 옵션을 앱 폴더 기준의 절대 경로로 적었다.

경로가 든 `.gitignore` 줄은 그 `.gitignore` 가 있는 폴더를 기준으로 풀린다. 그래서 앱의 네이티브 파일(`android/keystore.properties`
등)은 `apps/mobile/.gitignore` 가 가리고, 저장소 어디에 있어도 가려야 하는 것(`node_modules` · `.env` · 비밀 키)은 루트 `.gitignore`
가 가린다.

### 결정 5. Tailwind v4 기준 치수는 값을 고정해 둔다

NativeWind 는 Tailwind v3 만 받는다. 그런데 화면 코드는 웹 시절 Tailwind v4 의 간격 · 컨테이너 · 모서리
값을 기준으로 쓰여 있다. `apps/mobile/tailwind-v4-axes.cjs` 가 그 세 축의 값(tailwindcss 4.3.3 의 `--spacing` 0.25rem,
`--container-*` 13개, `--radius-*` 8개)을 담고 있고, `apps/mobile/tailwind.config.js` 가 그것으로 v3 설정을 만든다.

예전에는 Capacitor 시절의 웹 앱이 설치한 v4 의 `theme.css` 를 읽어 왔다. 그 웹 앱을 걷어 읽어 올 원본이 없어져서
값을 파일에 고정했다. 지금의 웹(`apps/web`)도 Tailwind v4 를 깔지만, 앱의 `tailwind.config.js` 는 이 파일만 읽는다.

### 결정 6. Capacitor 앱 사용자는 `ota/latest.json` 의 플랫폼 목록으로 스토어에 보낸다

스토어 업데이트를 받지 않은 사용자는 아직 Capacitor 앱(번들 1.0.6)을 쓴다. 그 앱은 부팅할 때마다
GitHub Releases 의 `live-update-latest` 에 있는 `latest.json` 을 읽는다. 이 파일의 `storeRequiredPlatforms`
배열에 있는 플랫폼에서는 버전을 비교하기 전에 스토어 업데이트 모달을 먼저 띄운다. 그래서 버전을 올리지 않고 목록만
바꿔서 켜고 끌 수 있다.

지금 목록에는 `android` 만 있다. 바꿀 때는 `ota/latest.json` 을 고쳐 이 한 줄로 올린다.

```bash
gh release upload live-update-latest ota/latest.json --repo jini520/maple-routine --clobber
```

`ota/` 에는 세 가지만 남긴다.

| 파일 | 왜 남기나 |
|---|---|
| `ota/latest.json` | `url` · `checksum` · `size` 가 이미 올라간 `1.0.6.zip` 빌드에서만 나온 값이다. Capacitor 소스가 없어서 다시 만들 수 없다 |
| `ota/manifest-parser.ts` | 1.0.6 번들에 실린 매니페스트 파서를 그대로 복사한 것이다. 기기에서 도는 앱이 이 파일을 읽을 수 있는지 확인하려면, 지금 저장소의 코드가 아니라 1.0.6 에 멈춰 있는 그 코드로 검사해야 한다. 그래서 코드는 고치지 않는다. 주석은 동작과 관계가 없어 이 저장소의 주석 규칙을 따른다 |
| `ota/__tests__/latest.spec.ts` | 위 둘로 `latest.json` 을 검사한다 |

### 결정 7. 런타임 import 사이클을 만들지 않는다. 값은 정의한 파일에서 바로 가져온다

사이클은 대개 재수출을 거쳐 자기 자신으로 돌아올 때 생긴다. 어떤 파일이 이웃 모듈의 값을 쓰는데, 그 이웃의
`index` 나 상위 모듈이 다시 처음 파일을 부르는 경우다. 값을 정의한 파일을 직접 가리키면 이런 고리가 생기지
않는다.

Metro 는 사이클을 찾으면 `Require cycle: …` 경고를 내고, 그 경고가 콜드 스타트마다 LogBox 배너로 뜬다. 지금은
값이 함수 본문에서만 쓰여 동작은 멀쩡해도, 누가 그 값을 모듈 최상위로 옮기는 순간 `undefined` 가 된다.
`import type` 은 컴파일 때 지워지므로 사이클로 치지 않는다.

### 결정 8. 저장소를 모노레포로 바꾸고 앱을 `apps/mobile` 로 옮긴다 (사용자 선택 2026-11-24 · 2026-11-27 · 2026-11-30)

웹을 Next.js 로 따로 만들고 로직은 앱과 함께 쓰기로 했다([[ADR-307]] 결정 1). 로직을 두 앱이 함께 쓰려면 패키지로 빼야 한다.
1번 PR(앱을 `apps/mobile` 로 옮기고 pnpm 으로 바꾸기) · 2번 PR(`packages/core` 를 빼기) · 3번 PR(`packages/tokens` 를 빼기) · 4번 PR(`apps/web`
시험 빌드)은 구현했고 지금 구조는 결정 4 에 있다.

모노레포는 git 저장소 하나 안에서 폴더마다 `package.json` 을 따로 두는 구조다. 브랜치 · PR · 이슈는 지금처럼 하나다. 앱과 웹이 로직을
한 트리에서 함께 고쳐야 같은 로직을 쓴다. 웹이 다른 저장소에 있으면 core 를 패키지로 내고 버전을 올려야 해서, 두 앱이 다른 버전의
로직을 쓰는 때가 생긴다. 동기화는 앱과 웹이 같은 표와 트리거를 써야 맞물리므로 그 어긋남이 특히 위험하다.

```
apps/mobile/      RN 앱. app.json · index.ts · ios/ · android/ · modules/ · 화면 · 저장소와 네이티브 어댑터
apps/web/         Next.js 웹
packages/core/    features · lib · storage · nexon · server · native 의 포트와 그 앞 함수, 이들이 쓰는 타입 · 상수
packages/tokens/  글자 계단(크기 · 줄 높이 · 굵기) · 아이콘 좌표 · 스플래시의 잎과 이름 글자 · 테마와 상관없는 고정색(보스 난이도 배지 · 고가 드롭).
                  테마 색은 앱(직업 테마)과 웹(라이트 · 다크)이 따로다
```

**서버 저장소(`maple-routine-server`)는 합치지 않는다**(사용자 선택 2026-11-27). 서버 main 은 운영 박스에 배포된 코드를, 앱 main 은 스토어
바이너리를 따라가서 브랜치 흐름이 다르다(서버에는 patch 가 없다, [[ADR-188]] 결정 9). 한 저장소에 넣으면 서버 핫픽스에도 앱 브랜치 규칙이
얽히고, 운영 박스가 앱 전체를 받아 빌드해야 한다. 합쳐서 얻는 것은 동기화 요청과 응답의 타입을 함께 쓰는 것뿐이다.

**패키지 관리자는 pnpm 이고, `nodeLinker: hoisted` 로 쓴다**(사용자 선택 2026-11-27). pnpm 은 패키지를 디스크마다 한 벌만 두고 같은
디스크의 워크트리에는 그 파일을 복제해 깐다. APFS 의 복제는 고치기 전까지 디스크를 따로 쓰지 않는다. 이 맥에서는 워크트리가 모두 외장
SSD 에 있어서([[ADR-188]] 결정 18) SSD 의 한 벌을 함께 쓴다. npm 은 워크트리마다 `node_modules` 를 통째로 내려받아 깔아서, 워크트리를
여럿 두는 이 저장소에서 디스크와 시간을 많이 쓴다(이 맥에서 `npm ci` 7분, `pnpm install` 23초).
`hoisted` 는 `node_modules` 를 npm 과 같은 모양으로 만든다. RN 자동 연결 · Metro · Podfile 이 npm 때와 같은 방법으로 패키지를 찾게
하려는 것이다. Turborepo 같은 작업 실행기는 두지 않는다. core 는 빌드하지 않고 TS 원본을 그대로 가져다 쓰므로 순서를 맞출 빌드 단계가 없다.

패키지와 도구는 이렇게 둔다.

- 앱과 웹은 core 를 패키지 이름(`@maple-routine/core/...`)으로 가져온다. pnpm 이 그 이름을 `packages/core` 폴더로 잇는다. 결정 4 의
  `alias 를 두지 않는다` 는 그대로다. 패키지 이름은 tsc · Metro · jest 가 모두 `node_modules` 에서 같은 방법으로 찾으므로 도구마다
  매핑을 적을 일이 없다. 한 패키지 안에서는 지금처럼 상대 경로로 쓴다.
- React 는 두 앱이 같은 버전 하나를 쓴다. 버전이 둘이면 core 의 훅이 앱마다 다른 React 를 불러 깨진다.
- `packages/core` 에는 플랫폼 라이브러리를 들이지 않는다. 웹 번들에 RN 이 딸려 오면 웹에서 돌지 않기 때문이다. core 의 소스는 core
  `package.json` 의 `dependencies` 에 적은 패키지만 가져온다. 2번 PR 에서 RN · Expo 를 직접 가져오던 곳은 이렇게 바꿨다.
  - `features` 와 `features/auth/nexon-login.ts` 가 `Platform` 으로 읽던 플랫폼 이름 · 앱 버전은 `AppInfoPort` 로 받는다. 앱 버전은 앱
    `package.json` 의 `version` 이라 core 가 읽을 수 없어서, 앱이 부팅 때 다른 포트와 함께 넣는다.
  - `features/query/app-focus.ts` · `features/usage-log` 가 쓰던 `AppState` 는 `AppStatePort` 로 받는다.
  - `server/friends-stream.ts` 의 `expo/fetch` 는 `StreamingFetchPort` 로 받는다. 응답 본문을 조각으로 읽는 fetch 가 RN 에는 Expo 의 것뿐이다.
  - iOS 의 열린 모달 닫기는 `ModalGatePort` 로 부른다. `features/live-update/store.ts` · `features/settings/cache-data.ts` ·
    `native/live-update.ts` 가 core 의 `native/modal-gate.ts` 를 부르고, 어느 모달이 떠 있는지는 화면이 쓰는 훅과 함께 앱
    `lib/native-modal-gate.ts` 가 든다.
  - `native/browser.ts` 에는 로그인 창(`openAuthSession`)만 남겼다. 링크를 여는 인앱 브라우저(`openInAppBrowser`)는 `Linking` 과 앱의
    테마 색을 읽어서 앱 `native/in-app-browser.ts` 로 옮겼다.
  - `constants/style` 은 화면만 쓰므로 앱에 남겼다.
- `native/` 는 둘로 나뉜다. `native/ports.ts` 와 그 앞 함수(`native/notifications.ts` 등, `features` 가 부르는 것)는 core 에, RN 구현인
  `native/adapters/` 는 `apps/mobile` 에 있다. 저장소도 같다. `storage/` 는 core 에, `storage/adapters/` 는 `apps/mobile` 에 있다.
- 화면 쪽 코드를 가져오던 로직 파일은 그 타입과 표를 core 로 옮겼다. 하단바 그룹 표(`navigation/bar-groups.ts`)와 라우트 이름 타입
  (`navigation/route-names.ts`)은 core 에 있고 앱 `navigation/routes.ts` 가 그 타입을 다시 내보낸다. 입력 카드가 주고받는 값의 타입은 core
  `types/input-card.ts` 에 있고, 앱의 `InputCard` 는 그 타입에 화면 스타일 프롭만 더한다. 글자 배율 값은 core
  `features/text-size/scale.ts` 가 들고, 화면 범위(`TextScaleScope`)는 앱 `theme/text-scale.ts` 에 있다.
- **직업 테마는 앱에 남긴다.** 색은 앱만 쓰는 것이라([[ADR-307]] 결정 1) `features/theme` · `storage/theme` · `lib/theme` ·
  `types/theme` 와 `data/job-themes.json` 은 `apps/mobile` 에 있다. 테마 색을 시스템 바에 거는 `ThemeAppearancePort` 도 테마 타입을
  쓰므로 앱 `native/theme-appearance-port.ts` 에 있고, core 의 `types/index.ts` 는 테마 타입을 다시 내보내지 않는다.
- **그림 표는 core 에, 앱 번들에 든 테마 배경 그림만 앱에 있다.** `lib/assets` 의 `asset-files` · `app-images` · `image-crops` ·
  `asset-lookup` 은 서버 표를 읽는 코드라 core 에 있다. 앱 번들의 테마 배경 그림(`assets/generated/themes`)을 찾는 함수는 앱
  `lib/assets/theme-backgrounds.ts` 에 있다. 자르기 값의 타입과 기본값은 core `lib/image-crop.ts` 에, 그 값을 RN 스타일로 바꾸는 계산은 앱
  `lib/image-crop-layout.ts` 에 있다.
- **화면 치수는 앱에 남긴다.** `lib` 의 `image-aspect` · `modal-metrics` · `modal-max-height` · `native-modal-gate` · `nativewind-interop` ·
  `number-pad-metrics` · `default-keyboard-height` · `safe-area` · `resolve-safe-area` · `screen-layout` · `resolve-screen-layout` ·
  `bottom-bar-metrics` · `fab-metrics` 와, 숫자 패드 치수로 키보드 높이를 정하는
  `features/input-card/keyboard-height.ts` 다.
- **core 는 `packages/core/<폴더>` 에 바로 둔다.** `src/` 와 `package.json` 의 `exports` 를 두지 않는다. `exports` 의 `./*` 패턴으로 `src/` 를
  가리키면 tsgo 가 확장자 없는 대상을 못 찾고, 확장자마다의 후보 배열을 주면 jest 가 첫 후보만 본다(2026-12-01 시험). 패키지 폴더를 바로
  가리키면 tsc · Metro · jest 가 확장자 · 폴더의 `index` · `.native` 접미사를 같은 규칙으로 찾는다. 그래서 앱은
  `@maple-routine/core/features/auth/store` 처럼 가져온다.
- core 의 테스트는 코드와 함께 옮겼고, 앱의 jest 설정과 setup 을 그대로 쓴다(`packages/core/jest.config.js` 가 `apps/mobile/jest.config.js`
  를 읽는다). 2번 PR 은 동작을 바꾸지 않고 옮기는 것이라 그대로 두었다. 2026-12-19 에는 테스트 파일 456개 가운데 27개가
  RN(`react-native` · `@testing-library/react-native` · `@gorhom/portal`)을 가져와 훅을 그리거나 목으로 바꾸고, 14개가 앱의 파일(테스트
  도구 · 그림 경로 표 · 앱 `package.json` · 하단바 부품 · 라우트 표 · iOS 모달 닫기 · 직업 테마 표)을 가져온다. 겹치는 2개를 빼면 39개다.
  2번 PR 때는 412개 가운데 30개였다. 이 테스트들을 RN 없이 돌게 하고 core 의 jest 설정을 앱에서 떼는 일이 남았다(#1208).
- core 의 소스(테스트 밖)가 core `package.json` 밖의 패키지와 앱의 파일을 가져오지 않는지는 `packages/core/__tests__/package-boundary-policy.test.ts`
  가 import 를 읽어 본다. 타입 전용 import 도 센다. 웹이 타입을 검사할 때 RN 의 타입이 없기 때문이다.
- core 에 남은 플랫폼 접미사 파일은 `types/image-asset.native.ts` 하나다. 번들 그림의 참조가 Metro 에서는 에셋 id(`number`), 웹 번들러에서는
  주소(`string`)라 타입이 갈린다. 타입만 담아 번들에 실리는 코드가 없다. 위 테스트가 접미사 파일에 타입 밖의 문장이 없는지 본다.
- 루트와 앱에 무엇을 두는지, jest · 타입 검사 · 린트를 어떻게 돌리는지는 결정 4 에 있다. 패키지를 더하면 루트 `jest.config.js` 의
  `projects` 와 `pnpm typecheck` 에 그 패키지를 더한다. 저장소 규칙 테스트(`__tests__/`)는 패키지마다의 소스 폴더를 본다. `src` 가 있으면
  그 폴더(`apps/mobile/src`), 없으면 패키지 폴더(`packages/core`)다. 앱의 정책 테스트 가운데 로직을 보는 것(import 사이클 · 계층 경계 ·
  게임 데이터 표 · 광고 · 서버 주소 · Vite 전용 API)은 core 도 함께 훑는다.

옮긴 때와 순서는 이렇다.

- 옮기는 일은 develop 에서 했다(사용자 선택 2026-11-30, #1208). 처음에는 `release/1.1.0` 을 딴 직후로 정했는데, 1.1.0 출시
  계획이 정해지지 않아 그때를 기다리면 웹(#1206)을 시작할 수 없었다. 웹 코드는 `apps/web` 과 `packages/core` 가 있어야 쓸 수 있다.
- 옮긴 트리는 1.1.0 스토어 바이너리로 냈다(2026-12-17 게시). 옮기면서 두 플랫폼의 지문이 바뀌어, 옮긴 트리에서는 그때의 스토어
  바이너리(1.0.14)에 OTA 를 낼 수 없었다([[ADR-011]]). 바뀐 재료는 `node_modules` 경로의 깊이,
  `Podfile.lock` 의 상대 경로 255곳과 `project.pbxproj` 의 `REACT_NATIVE_PATH`(iOS), 앱 `.gitignore`, 패치 파일 형식, 앱 `package.json` 의
  `scripts` 다. 네이티브 모듈 폴더의 파일 내용은 두 플랫폼 모두 같다. develop 은 옮기기 전에 이미 네이티브가 바뀌어 있어서(op-sqlite
  메이저 버전 · 로컬 모듈 · 패치) 1.1.0 은 어차피 새 스토어 바이너리였다. 옮긴다고 바이너리가 하나 더 생기지는 않았다.
- 1.1.0 은 기기 간 동기화([[ADR-099]])와 옮기기를 한 바이너리에 실었다. 출시 뒤 문제가 나면 어느 쪽 탓인지 가리기 어려워서, 1번 PR
  에서 옮기기가 앱의 동작을 바꾸지 않았음을 앞뒤로 견줬다.
- 1.1.0 이 게시되기 전까지 main 은 옮기기 전 구조였고, main 의 핫픽스를 develop 으로 머지하면 git 이 이름이 바뀐 파일을 찾아 맞췄다.
  1.1.0 을 main 에 머지한 뒤로는 main 도 옮긴 구조다.
- PR 은 넷으로 나눴다. 한 PR 에 이동과 로직 변경을 섞으면 리뷰에서 무엇이 바뀌었는지 가려낼 수 없다.
  1. 동작은 그대로 두고 앱을 `apps/mobile` 로 옮기고 pnpm 으로 바꾼다. 구현했다(#1208). 앞뒤로 JS 번들에 든 모듈과 그 버전,
     `Podfile.lock` 의 pod 버전, `expo config --type introspect` 가 내는 Info.plist · AndroidManifest · entitlements 값을 견줘 같은 것을
     확인했다. 맥에서 iOS · Android 개발 빌드와 Release 설정 빌드도 돌렸다. 1.1.0 을 출시할 때 새 경로로 처음 돌리는 빌드의 문제를 미리
     찾으려는 것이다.
  2. `packages/core` 를 뺀다. 구현했다(#1208). 위의 플랫폼 라이브러리와 화면 코드에 기대던 곳을 포트 · core 의 타입으로 바꾸고, core 가
     플랫폼 라이브러리를 가져오지 않는지 보는 테스트를 더했다. 1번처럼 앞뒤 JS 번들의 모듈 · 버전을 견주고, JS 만 옮기므로 지문이
     그대로인지 확인했다.
  3. `packages/tokens` 를 뺀다. 구현했다(#1208). 글자 계단(`typography.cjs`)만 옮겼다. 역할마다 어느 칸을 고르는지는
     `foundation/design-system/typography.md` 의 역할표에 있다. 앱은 `tailwind.config.js` 가 `@maple-routine/tokens/typography.cjs` 로
     읽는다. 테마 색과 Tailwind v4 축(`tailwind-v4-axes.cjs`)은 앱에 둔다. 테마 색은 앱과 웹이 따로이고, 축은 NativeWind 가 쓰는 Tailwind v3 에 v4 값을
     옮겨 적은 파일이라 Tailwind v4 를 쓰는 웹에는 필요 없다. JS 만 옮기므로 앞뒤 번들 · 지문이 같은지 확인했다. 웹 상단 바와
     footer 를 만들면서(#1328) lucide 에 없는 그림 아이콘 셋의 좌표(`icon-paths.ts`)도 옮겼다. 웹은 `tailwind.config.cjs` 로 같은 글자
     계단을 읽는다. 웹 보스 수입 페이지를 만들면서(#1358) 테마와 상관없는 고정색인 보스 난이도 배지 색(`difficulty-badge.ts`) · 고가
     드롭의 오로라 색(`aurora.ts`) · 고가 드롭 연출의 배경색과 아이템 자리(`drop-effect.ts`)도 옮겼다. 웹 초상화 레일을 앱 레일 칸으로
     바꾸면서(#1733) 캐릭터 초상화의 치수와 호(`portrait-metrics.ts` · `portrait-arc.ts`)도 옮겼다.
  4. `apps/web` 시험 빌드. 구현했다(#1208). Next.js 16 의 정적 내보내기로 core 를 불러 첫 로딩 크기와 브라우저 SQLite 를 쟀다.
     고른 SQLite 와 잰 값은 [[ADR-307]] 결정 3 에 있다. 웹도 core 를 패키지 이름으로 가져오고, core 의 TS 원본은 Next 가
     `transpilePackages` 로 함께 컴파일한다. core 와 끌어올린 `node_modules` 가 `apps/web` 밖에 있어서 Turbopack 의 루트를 작업 공간
     루트로 둔다. 웹을 더해도 앱이 쓰는 패키지의 끌어올린 자리와 버전은 그대로였다(설치 앞뒤로 `node_modules` 의 패키지 목록을 견줌).
     웹의 의존(`next` · `sharp` · `@swc/helpers` 등)이 새로 깔릴 뿐이다.

## 테스트

| 파일 | 확인하는 것 |
|---|---|
| `apps/mobile/src/storage/adapters/__tests__/capacitor-storage-keys.test.ts` | 결정 2: iOS 키에 `CapacitorStorage.` 가 붙고 떼어지는지, 붙였다 뗀 키 목록이 원래와 같은지, 시스템이 같이 쓰는 `UserDefaults` 의 남의 키(접두사와 비슷한 키 포함)가 섞이지 않는지, Android 는 키를 그대로 두는지 본다 |
| `apps/mobile/src/storage/adapters/__tests__/capacitor-sqlite-open.test.ts` | 결정 2: 파일 이름이 `boss_profitSQLite.db` 인지, iOS 는 `Library/CapacitorDatabase` 가 아니라 `Documents` 인지, 암호화 키를 넘기지 않는지, `no-encryption` 이 아니면 던지는지 본다 |
| `apps/mobile/src/storage/adapters/__tests__/rn-preferences.test.ts` | 결정 2: 어댑터의 네 연산이 모두 같은 접두사 규칙으로 저장소를 읽고 쓰는지, `keys()` 가 앱 키만 돌려주는지 본다 |
| `apps/mobile/src/storage/adapters/__tests__/rn-sqlite.test.ts` | 결정 2: Capacitor 가 쓰던 파일 경로로 여는지 본다 |
| `apps/mobile/src/__tests__/tailwind-axes.test.ts` 의 `v4 축 파생` | 결정 5: 간격 값 · `max-w-2xs`(288) · 모서리 계단이 v4 값 그대로인지 본다 |
| `apps/mobile/src/__tests__/require-cycle-policy.test.ts` | 결정 7: Metro 가 번들하는 앱 `src/` 와 core 의 그래프에 런타임 import 사이클이 없는지, `@maple-routine/core/...` 를 풀어 그래프를 실제로 읽었는지 본다 |
| `ota/__tests__/latest.spec.ts` | 결정 6: `latest.json` 이 동결한 파서를 통과하는지(문자열로 와도), 목록에 `android` 만 있는지, `highlights` 에 스토어 이야기가 없는지(iOS 도 같은 문구를 읽는다), `url` · `checksum` · `size` 형식이 맞는지 본다 |
| `__tests__/adr-policy.test.ts` 의 `패키지마다의 소스 폴더를 실제로 찾았다` | 결정 4 · 8: 저장소 규칙 테스트가 `apps/` · `packages/` 아래 패키지마다의 소스 폴더를 찾는지, 그 가운데 `apps/mobile/src` 와 `packages/core` 가 있는지 본다 |
| `packages/core/__tests__/package-boundary-policy.test.ts` | 결정 8: core 의 소스가 core `package.json` 의 `dependencies` 밖의 패키지(타입 전용 포함)와 core 밖의 상대 경로를 가져오지 않는지, 플랫폼 접미사 파일이 타입만 담는지 본다 |
| `apps/mobile/src/__tests__/mask-policy.test.ts` · `svg-draw-patch-policy.test.ts` 의 `pnpm 이 설치하면서 패치를 적용한다` · 설치된 파일을 보는 테스트 | 결정 4: `pnpm-workspace.yaml` 의 `patchedDependencies` 가 앱의 패치 파일을 가리키는지, 실제로 깔린 파일에 패치가 걸렸는지 본다 |


## 열린 질문

- iOS 를 `storeRequiredPlatforms` 에 넣을지. App Store 에는 2026-08-21 부터 React Native 판이 게시돼 있지만
  목록에는 아직 `android` 만 있어서, 업데이트하지 않은 iOS 의 Capacitor 사용자는 스토어로 안내받지 못한다.

## 번호 기록

- ADR-005 (2026-10-19): 옛 ADR-128 · 154 · 155 를 합쳐 처음 작성. 옛 ADR-092(Vite 번들 분할)는 Metro 에서
  의미가 없어져 옮기지 않았다. 옛 ADR-155 결정 6(러너 둘)은 [[ADR-006]] 으로 대체됐다
- ADR-308 (2026-11-24): 결정 8 을 더했다. 웹을 Next.js 로 따로 만들고 로직을 앱과 함께 쓰기로 해서, 결정 4 의 저장소 구조를 모노레포로
  바꾼다(#1206 · #1208)
- ADR-334 (2026-11-27): 결정 8 에 서버 저장소를 합치지 않는 것, pnpm(`node-linker=hoisted`), 패키지 경계, 옮기는 때와 PR 순서를 더했다(#1208)
- ADR-380 (2026-11-30): 결정 8 의 옮기는 때를 `release/1.1.0` 을 딴 직후 · 1.1.1 바이너리에서 지금 develop · 1.1.0 바이너리로 바꿨다(사용자
  선택). 1.1.0 출시 계획이 정해지지 않아 웹을 시작할 수 없었다. 1번 PR 에서 앞뒤 번들 · pod 버전을 견주고 Release 설정 빌드를 돌리는 것을
  더했다(#1208)
- ADR-386 (2026-12-01): 결정 8 의 1번 PR 을 구현해 결정 4 를 옮긴 구조로 다시 썼다. 패치를 pnpm `patchedDependencies` 로, 설치
  스크립트를 `onlyBuiltDependencies` 로 옮기고 `nodeLinker` 를 `pnpm-workspace.yaml` 에 두었다. lock 을 옮길 때 번들의 `semver` 버전이
  바뀌어 7.8.5 로 못박았다(#1208)
- ADR-387 (2026-12-01): 결정 8 의 2 · 3번 PR 을 구현했다. 직업 테마 · 화면 치수 · 스타일 상수는 앱에 남기고, 앱 버전 · 앱 상태 · iOS 모달
  닫기 · 스트리밍 fetch 는 포트로 받고, 그림 표는 core 로 옮겼다. core 는 `src/` 와 `exports` 없이 패키지 폴더에 바로 둔다. 글자 계단은
  `packages/tokens` 로 옮기고 색 · Tailwind v4 축은 앱에 두었다. 결정 4 에 core · tokens 의 자리와 도구를 더했다(#1208)
- ADR-388 (2026-12-01): 결정 8 의 4번 PR 을 구현했다. `apps/web` 에 Next.js 시험 빌드를 두고, 결정 4 의 도구(타입 검사 · jest ·
  린트 · 웹 명령)에 웹을 더했다(#1208)
- (2026-12-08) 결정 4 의 패치를 적는 법에 `patch-commit` 이 바꾸는 파일 이름 · 설정 순서 · 잠금 파일을 되돌리는 것을 더했다(#1452)
- (2026-12-19) 결정 4 · 8 의 `packages/tokens` 목록에 보스 난이도 배지 색 · 고가 드롭의 오로라 색 · 고가 드롭 연출의 배경색과 아이템
  자리를 더했다. 웹 보스 수입 페이지(#1358)에서 옮긴 뒤 문서에 빠져 있었다. 결정 4 의 루트 스크립트 목록에 `design-hash.mjs` 를 더했다(#1644)
- (2026-12-19) 결정 5 의 `웹 앱이 없어진 지금` 을 고쳤다. 걷은 것은 Capacitor 시절의 웹 앱이고, 지금의 `apps/web` 은 Tailwind v4 를
  깐다(#1644)
- (2026-12-19) 결정 8 의 core 테스트 수를 다시 쟀다. RN 을 가져오는 27개와 앱의 파일을 가져오는 14개(겹침 2개)가 남았고, core 의 jest
  설정도 앱의 설정을 읽는다. 이 일이 남아 상태는 ⚪ 로 둔다(#1644)
- (2026-12-19) 결정 8 의 옮긴 때와 순서를 지난 일로 고쳤다. 1번 PR 을 머지한 뒤 작업 브랜치와 워크트리(`device-1015`)를 다시 까는
  절차와, 1.1.0 게시 전의 핫픽스 머지 안내를 걷었다. 둘 다 한 번 하고 끝난 일이고, 1.1.0 이 게시되어 main 도 옮긴 구조다(#1644)
- (2026-12-23) 결정 4 · 8 의 `packages/tokens` 목록에 캐릭터 초상화의 치수와 호(`portrait-metrics.ts` · `portrait-arc.ts`)를
  더했다. 웹 초상화 레일이 앱 레일과 같은 칸을 그리게 앱 부품 폴더에서 옮겼다(#1733)
- (2026-12-30) 결정 4 의 `packages/tokens` 목록에 남은 스케줄 퀘스트 이름표의 색(`quest-color.ts`)을 더했다(#1893)
