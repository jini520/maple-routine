# ADR-006+069+154+271+284+303+318 테스트 러너 · 검증 명령 · 네이티브 빌드 캐시

> 🟢 유효
> 옛 번호: ADR-156 · ADR-157 · ADR-179 정정 1
> 관련 소스: `jest.config.js` · `apps/mobile/jest.config.js` · `packages/core/jest.config.js` · `packages/core/.oxlintrc.json` · `apps/mobile/jest.setup.js` · `apps/mobile/jest.global-setup.js` · `apps/mobile/nativewind.config.js` · `apps/mobile/jest.resolver.js` · `apps/mobile/jest-extensions.d.ts` · `apps/mobile/babel.config.js` · `apps/mobile/.oxlintrc.json` · `.watchmanconfig` · `apps/mobile/ios/Podfile.properties.json` · `packages/core/storage/__tests__/fake-preferences.ts` · `packages/core/native/__tests__/fake-native-ports.ts`

## 배경

React Native 로 옮기는 동안 테스트 러너가 둘이었다. 화면 쪽은 `jest-expo`, 웹 시절에 쓴 로직 테스트는
vitest 였다. 앱이 하나로 합쳐진 뒤에도 러너가 둘이면 매처 · 목 API · 설정도 두 벌이고, 새 테스트를 쓸
때마다 어느 쪽에 둘지 골라야 했다.

옮기는 동안에는 컴포넌트마다 렌더 트리 스냅샷도 두었다. 화면을 하나씩 옮기다 다른 화면을 건드려도 알
수 있게 하려는 것이었는데, 옮기기가 끝난 뒤에는 비용만 들었다. 파일 경로가 바뀌어도 깨지고, diff 는
수천 줄이라 아무도 읽지 않고, 날짜를 담은 스냅샷은 주가 바뀌면 깨졌다.

## 결정

### 결정 1. 러너는 jest 하나다

`jest-expo` 프리셋 위에서 모든 테스트를 한 번에 돌린다. 파일 이름은 세 형태다.

| 이름 | 무엇 |
|---|---|
| `*.spec.ts(x)` | vitest 가 돌던 테스트에서 온 이름이다. RN 을 렌더하지 않는 로직에 붙였지만, 지금은 RN 을 렌더하는 것도 있다(2026-11-20 에 335개 중 25개) |
| `*.test.ts(x)` | RN 을 렌더하거나 RN 모듈을 목으로 바꾸는 것 |
| `*.test.mjs` | `scripts/` 의 ESM 배포 스크립트 |

`*.spec` 과 `*.test` 는 같은 환경(`jest-expo` 의 react-native)에서 돈다. 다른 환경에서 도는 것은 jsdom 스펙
여섯뿐이다(결정 5). 두 이름을 하나로 합치지 않은 것은 합치려면 파일 수백 개를 다시 건드려야 하기 때문이다.

`apps/mobile/jest.config.js` 의 `testMatch` 는 파일 이름으로 좁혀 둔다. 프리셋 기본값은 `__tests__` 안의 모든 파일을
테스트로 잡아서, 그 디렉터리에 둔 도우미 파일이 "테스트가 하나도 없다" 로 실패한다.

### 결정 2. vitest 에만 있던 기능 셋은 `apps/mobile/jest.setup.js` 가 만든다

빼 버리면 그 테스트들이 조용히 약해지므로 같은 동작을 jest 위에 만들었다.

- `expect(값, '메시지')`. jest 는 두 번째 인자를 아무 말 없이 버린다. 이 메시지는 `it.each` 안에서 어느
  항목이 틀렸는지 알려 주므로, 실패 메시지 앞에 붙여 주는 래퍼를 둔다.
- `toHaveBeenCalledOnce` · `toHaveBeenCalledExactlyOnceWith` 매처. 두 단언으로 나누면 한 번만 불렸는지를
  빼먹어도 통과한다.

타입은 `apps/mobile/jest-extensions.d.ts` 에 함께 적는다. 런타임만 고치면 tsc 가 실패한다.

`apps/mobile/jest.setup.js` 는 그 밖에 세 가지를 모든 테스트에 적용한다. 가짜 Preferences 와 아무것도 안 하는 네이티브
포트를 주입하고(포트가 없으면 앱을 렌더하기만 해도 던진다, [[ADR-004]] 결정 2), 앱 정보 · 앱 상태 · 모달 닫기 포트에는 앱의 RN
어댑터를 꽂는다. RN 의 jest 프리셋이 `Platform` · `AppState` 를 목으로 주므로 그 목을 바꾸던 테스트가 그대로 돈다. NativeWind 스타일을
등록하고, 매 테스트 뒤에 토스트 자동 소멸 타이머를 지운다. 토스트를 띄운 채 끝난 테스트가 실제
`setTimeout` 을 남기면 jest 가 끝나지 않기 때문이다.
`act()` 경고를 그 케이스의 실패로 만드는 일도 `apps/mobile/jest.setup.js` 가 한다(결정 14).

### 결정 3. 목 팩토리는 몇 번 불려도 같은 목을 돌려준다

jest 는 `jest.mock()` 팩토리가 바깥 변수를 참조하는 것을 막는다(이름이 `mock` 으로 시작하는 변수만
허용한다). 그래서 목 함수는 팩토리 안에서 만들고 `jest.requireMock(경로)` 로 꺼내 쓰거나, `mock` 으로
시작하는 변수를 팩토리 안에서 늦게 채운다.

`jest.resetModules()` 를 쓰는 스펙에서는 팩토리가 다시 불린다. 그때 새 목을 만들면 테스트가 들고 있던
목과 모듈이 쓰는 목이 서로 달라져서, 단언이 엉뚱한 목을 보게 된다. 그래서 팩토리는 같은 목을 돌려준다.

### 결정 4. 동적 `import()` 는 테스트에서만 `require` 로 바꾼다

`app/prehydrate.ts` 는 탭 스토어(`features/prehydrate.ts`)를 첫 렌더 뒤에 불러오려고 일부러 동적 `import()` 를 쓴다([[ADR-027]]).
jest 는 CommonJS 로 돌아서 네이티브 `import()` 를 만나면 실패한다.

소스를 바꿀 수 없으므로 `apps/mobile/babel.config.js` 가 테스트 환경(`api.env('test')`)에서만 `import(x)` 를
`Promise.resolve().then(() => require(x))` 로 바꾼다. 적용 대상은 저장소의 `src/` 절대 경로 아래 파일뿐이다.
`/src/` 를 포함하는 모든 경로로 잡으면 `node_modules/react-native/src/` 까지 바뀌어 `Unexpected token 'export'`
로 실패한다. `@babel/plugin-transform-modules-commonjs` 로는 안 된다. `babel-preset-expo` 가 동적 import 를
일부러 남기도록 설정하기 때문이다. Metro 는 이 변환을 거치지 않으므로 앱 번들에는 영향이 없다.

### 결정 5. DOM 에서 도는 스펙 여섯은 jsdom 환경에 둔다

`@jest-environment jsdom` 과 `@testing-library/react` 로 도는 스펙이 여섯 있다.

- `features/auth/__tests__/use-api-key-notice.spec.tsx`
- `features/boss-profit/__tests__/use-period-error-toast.spec.tsx`
- `features/notice/__tests__/use-notice-delivery.spec.tsx`
- `features/schedule-sync/__tests__/one-toast-per-round.spec.tsx`
- `features/schedule-sync/__tests__/use-sync-error-toast.spec.tsx`
- `hooks/__tests__/useCountUp.spec.tsx`

React Native 용 testing-library 로 옮겨 봤다가 되돌렸다. 그쪽 `render` 가 비동기라 케이스마다 `await` 이
붙고, `requestAnimationFrame` 을 손으로 돌리는 `useCountUp` 은 값이 맞지 않았다. 그래서 `react-dom` ·
`jsdom` · `@testing-library/react` 가 devDependency 로 남아 있다.

jsdom 은 Node 의 `TextEncoder` 를 지우므로 `apps/mobile/jest.setup.js` 맨 앞에서 다시 채운다. NativeWind 등록이 그것을
쓴다.

### 결정 6. 렌더 트리 스냅샷을 쓰지 않는다

스냅샷으로는 무엇이 달라졌는지만 알 수 있고, 무엇이 맞는지는 알 수 없다. 맞는 값이 정해져 있으면 그 값을
직접 단언한다. 지금 저장소에는 `toMatchSnapshot` 과 `.snap` 파일이 하나도 없다.

### 결정 7. 값을 그대로 비교하는 테스트와 뻔한 테스트는 두지 않는다

다음 테스트는 지운다.

- 상수 · 설정 표 · 클래스 이름을 그대로 비교하는 테스트
- 화면에 문구나 요소가 뜨는지만 보는 테스트. 넘긴 값이 그대로 그려지는지만 보고, 조건에 따라 무엇이 바뀌는지는
  보지 않는 테스트다
- 식을 읽으면 바로 결과가 나오는 테스트. `1 + 1` 이 `2` 인지 보듯이, 구현을 그대로 옮겨 적은 기대값과 비교하는
  테스트다

이런 테스트는 실패해도 버그를 알려 주지 않는다. 문구나 상수를 고칠 때마다 함께 고쳐야 할 뿐이다.

남기는 것은 불변 조건 · 설계 판단 · 버그 재발 방지 · 배선(입력이 어느 인자로 가는가) · 플랫폼 문제 회피 ·
상태 전이를 지키는 테스트다. 화면 테스트도 조건에 따라 보이는 것이 바뀌는지, 누른 결과로 상태가 바뀌는지를
보면 남긴다. 남긴 테스트가 무엇을 지키는지는 ADR 의 테스트 표에 적는다([[ADR-003]] 결정 2).

### 결정 8. 작업 중에는 바꾼 범위만, 저장소 루트에서 돌린다

전체를 돌리면 스위트가 740 개 남짓이라 1분 남짓 걸린다. 그래서 작업 중에는 바꾼 디렉터리만 지정해 돌린다.
공용 상수나 유틸을 고쳤다면 그것을 쓰는 경로도 함께 넣는다.
배선 누락은 `pnpm typecheck` 이 전역으로 잡는다(결정 11).

```bash
pnpm exec jest packages/core/lib apps/mobile/src/app/utility
```

- 저장소 루트에서 돌린다. 루트 `jest.config.js` 가 앱 · core · 저장소 project 를 함께 돌려서, 경로 하나로 셋 다 고를 수 있다.
  core 의 project(`packages/core/jest.config.js`)는 앱의 설정을 그대로 가져와 `rootDir` · `roots` 만 core 로 바꾼다. core 의 테스트도
  jest-expo 프리셋과 앱의 setup 으로 돈다([[ADR-005]] 결정 8).
  앱 설정은 Tailwind 의 `content` 와 babel 옵션을 앱 폴더 기준의 절대 경로로 적어서, 어느 폴더에서 돌려도 스타일이 같다([[ADR-005]]
  결정 4). 스타일 단언이 한꺼번에 실패하고 "No utility classes were detected" 경고가 보이면 이 경로가 어긋난 것이다.
- 전체 실행(`pnpm test`)에서 테스트 몇 개가 "Test suite failed to run" 으로 실패하면 먼저 Node 버전을 본다.
  Node 24.14.0 은 V8 GC 크래시로 워커가 죽어 매번 다른 스위트가 실패한다. 개발 환경은 Node 26 이다.

### 결정 9. jest 도 앱과 같은 NativeWind native 프리셋으로 스타일을 컴파일한다

`apps/mobile/jest.global-setup.js` 가 `apps/mobile/global.css` 를 컴파일하기 전에 `process.env.NATIVEWIND_OS` 를 `ios`
(`apps/mobile/nativewind.config.js` 의 `JEST_NATIVEWIND_OS`)로 설정한다. Metro 는 플랫폼을 넘겨 주지만 jest 에서는 넘겨 주는 곳이 없어서,
그대로 두면 web 프리셋으로 컴파일된다.

web 과 native 는 같은 클래스를 다른 값으로 만든다. `invisible` 이 `visibility` 대 `opacity` 로, `shadow` 가
`box-shadow` 대 `elevation` 계열로, 리터럴 색이 `rgb(… / var(…))` 대 hex 로 달라진다. 클래스 이름이 같아 테스트는
통과하는데 앱은 다른 화면을 그리고, 테스트가 web 값을 기대값으로 굳히게 된다. `ios` 를 고른 것은 jest 의
`Platform.OS` 가 `ios` 라서, 코드 분기와 스타일이 같은 플랫폼을 보게 하려는 것이다.

두 플랫폼 사이에서 컴파일 결과가 다른 것은 Android 가 그림자에 `elevation` 을 더하는 것 하나뿐이다. 그래서 jest 를
플랫폼마다 두 번 돌리지 않고, 그 차이를 테스트 하나가 컴파일 결과로 직접 확인한다.

### 결정 10. jest 는 테스트가 있는 곳만 훑는다

project 마다 `roots` 를 둔다. 앱은 `apps/mobile/src` · `apps/mobile/scripts` 둘이고, core 는 `packages/core` 하나, 저장소 project 는 루트의
`__tests__` · `scripts` · `ota` 셋이다. 기본값은 각자의 폴더 전체인데, 그 아래에는 `apps/mobile/ios/build`(10만 파일)와 `.claude/worktrees`(20만 파일)가 있어 jest 가
시작할 때마다 33만 파일을 훑느라 10초를 썼다. 테스트가 있는 곳만 훑으면 0.4초다. 테스트 파일은 이 여섯 곳에만 있다.

`.claude/worktrees` 의 사본 테스트가 함께 돌던 문제도 같이 사라져서, 경로를 지정할 때
`--testPathIgnorePatterns` 를 붙일 필요가 없다. `modulePathIgnorePatterns` 로는 안 된다. 그것은 훑은 뒤에
거르는 것이라 10초가 그대로다(실측 10.2초).

### 결정 11. 타입 검사는 `tsgo` 로 한다(`pnpm typecheck`)

`@typescript/native-preview` 가 주는 `tsgo` 는 TypeScript 7 의 네이티브 컴파일러다. 같은 1,618 파일을 `tsc` 는
5.0초, `tsgo` 는 1.4초에 검사한다. 같은 오류를 잡는 것은 일부러 틀린 파일을 넣어 확인했다.

`typescript` 의존은 6 에 둔다. `typescript-eslint` 가 TypeScript 6 의 컴파일러 API 를 쓰는데(peer `<6.1.0`),
TypeScript 7 패키지는 그 API 를 내지 않는다. 6 과 7 을 alias 로 나란히 두는 공식 방법(`@typescript/typescript6`
의 `tsc6`)은 npm 이 `.bin/tsc` 를 6 의 것으로 이어서 `npx tsc` 가 어느 쪽인지 알 수 없게 되므로 쓰지 않았다.
`@typescript/native-preview` 는 7.0 정식 출시 전날 빌드(`7.0.0-dev.20260707.2`)에서 멈춘 패키지라 버전을
고정했다. `typescript-eslint` 가 7 을 받으면 `typescript` 를 7 로 올리고 이 패키지를 지운다. 그때부터
`tsc --noEmit` 이 네이티브다.

저장소 루트의 `pnpm typecheck` 가 루트 `tsconfig.json`(저장소 규칙 테스트) · `packages/core/tsconfig.json` · `apps/mobile/tsconfig.json` 을 `tsgo --noEmit` 으로 차례로 검사한다.
루트 `package.json` 은 지문 재료가 아니라 여기서 `tsgo` 를 부른다. 앱 `package.json` 의 `typecheck` 는 그대로 `tsc` 다. 앱의 `scripts` 는 지문
재료라 바꾸지 않는다(`release.md` 의 빌드하기 전에 2).

### 결정 12. 작업 중 린트는 oxlint, 최종 린트는 `pnpm lint`(ESLint)다

작업 중에는 저장소 루트에서 `pnpm exec oxlint apps/mobile/src packages/core` 를 돌린다. `apps/mobile/.oxlintrc.json` 이 `apps/mobile/eslint.config.mjs` 와 같은 규칙을 켠다. core 는 `packages/core/.oxlintrc.json` 이 `packages/core/eslint.config.mjs` 와 같은 규칙(hooks 규칙 둘, 테스트 파일 예외)을 켠다. oxlint 는 파일마다 가장 가까운 설정을 쓴다. hooks 규칙 둘, `only-export-components`,
`react-native` 의 `Text` · `TextInput` 금지, 테스트 파일 예외다. 같은 소스에서 oxlint 는 0.9초, eslint 는 8.8초다.

eslint 를 최종으로 남기는 이유는 둘이다. 앱 `package.json` 의 `lint` 스크립트는 지문 재료라 바꾸지 않는다. oxlint 의 규칙은
eslint 규칙을 옮겨 적은 것이라 판정이 조금 다르다. 그래서 oxlint 가 더 잡는 규칙(`react/purity` ·
`react/immutability` · `no-unsafe-optional-chaining`)과 테스트 파일의 `only-export-components` 는 껐다. 둘의
결과가 다르면 어느 쪽을 믿을지 매번 가려야 한다. 같은 소스에서 둘의 결과는 같다.

### 결정 13. 네이티브 빌드 캐시를 켜 둔다: ccache · Gradle 빌드 캐시 · watchman

**iOS 는 ccache 다.** React 를 소스에서 빌드하므로(`apps/mobile/ios/Podfile.properties.json` 의
`ios.buildReactNativeFromSource`) 클린 빌드와 Debug · Release 전환마다 전부 다시 컴파일한다. 같은 파일의
`apple.ccacheEnabled` 를 켜면 `pod install` 이 Pods 프로젝트와 앱 프로젝트의 컴파일러를 ccache 래퍼로 바꾼다.
앱 프로젝트(`project.pbxproj`)에도 설정이 들어가서 iOS 지문이 바뀌었다(305c88e3 → 3e7719d3). 1.0.12 OTA 는
못박은 워크트리에서 발행하므로 영향이 없고, v1.0.13 스토어 바이너리에 이 지문이 실린다. 래퍼는
`CCACHE_BINARY`(`/opt/homebrew/bin/ccache`)를 그대로 실행하므로 ccache 가 없는 머신에서는 빌드가 안 된다.
`brew install ccache` 가 먼저다.

**Android 는 Gradle 빌드 캐시다.** `~/.gradle/gradle.properties` 에 `org.gradle.caching=true` 를 둔다. 저장소의
`apps/mobile/android/gradle.properties` 는 지문 재료라 사용자 설정에 두고, 사용자 설정도 빌드에 적용된다
(`./gradlew properties --property org.gradle.caching` 으로 확인). 개발 빌드는
`ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a` 를 앞에 붙여 ABI 하나만 굽는다. 실기기와 애플 실리콘
에뮬레이터가 모두 arm64 라서다. 릴리스는 `release.md` 대로 ABI 둘을 명시한다.

**파일 감시는 watchman 이다.** Metro 와 jest 가 파일 목록을 watchman 에서 받는다. 없으면 둘 다 시작할 때마다
저장소를 직접 훑는다. 저장소 루트의 `.watchmanconfig` 의 `ignore_dirs` 가 빌드 산출물(`apps/mobile/ios/build` · `apps/mobile/ios/Pods` ·
`apps/mobile/android/build` 등)을 뺀다. 경로는 저장소 루트 기준이다. Metro 가 작업 공간 루트를 지켜보기 때문이다. `.claude/worktrees` 는 `ignore_dirs` 에 없다. 이 맥에서 그 자리는 외장 SSD 로 가는
링크이고([[ADR-188]] 결정 18), watchman 은 링크를 따라 들어가지 않는다. 그래서 저장소 루트를 감시해도 워크트리 안은
훑지 않는다. 워크트리에서 jest 를 돌리면 watchman 이 그 워크트리의 실제 경로
(`/Volumes/MapleDev/maple-routine-worktrees/<이름>`)를 루트로 따로 감시한다(2026-11-28 `watchman watch-list` 로 확인).

### 결정 14. `act()` 경고는 그 테스트의 실패다

React 가 `console.error` 로 내는 두 경고를 `apps/mobile/jest.setup.js` 가 모아 두었다가, 경고가 난 케이스가 끝날 때 던진다.
이 검사는 Testing Library 의 정리(언마운트) 뒤에 돈다. `apps/mobile/jest.setup.js` 맨 위에서 부르는 `react-native-css-interop/test`
가 Testing Library 를 불러서, 그 정리가 이 검사보다 먼저 등록되기 때문이다. 그래서 케이스 본문이 끝난 뒤 정리 전에 난
경고도 그 케이스의 실패로 나온다. 정리 뒤에 도는 테스트 파일의 `afterEach` 에서 난 경고는 다음 케이스의 실패로 나오고,
마지막 케이스의 것은 `afterAll` 이 던진다.

- `An update to … inside a test was not wrapped in act(...)`: 상태가 `act` 밖에서 바뀌었다. 테스트가 그 갱신을
  기다리지 않고 검사했거나, 테스트가 끝난 뒤에 갱신이 일어났다.
- `You seem to have overlapping act() calls`: 앞의 비동기 `act` 가 끝나기 전에 다음 `act` 를 열었다.

경고만 내고 통과하면 그 갱신이 검사에 들지 않는다. 그렇게 26개 파일에 경고가 쌓였고 새 경고가 그 사이에
묻혔다. 경고가 나는 자리에서 바로 던지지 않는 것은 React 가 렌더 도중에 경고를 내서, 거기서 던지면 다른
에러로 바뀌기 때문이다.

고칠 때는 기다릴 것을 기다리게 한다(`await act` · `findBy` · `waitFor`, 가짜 타이머는 `act` 안에서 진행).
대기 시간을 늘리거나 경고를 숨기지 않는다.

TanStack Query 의 구독자 알림은 `apps/mobile/jest.setup.js` 가 마이크로태스크로 낸다. 기본값 `setTimeout(0)` 이면 쿼리가 `act` 안에서
끝나도 화면이 그 `act` 뒤에 다시 그려져 경고가 되고, 가짜 타이머를 쓰는 파일에서는 알림이 오지 않는다.

### 결정 15. 힙이 512MB 를 넘은 워커는 다음 파일 전에 새 워커로 바꾼다

루트 `jest.config.js` 의 `workerIdleMemoryLimit` 가 `'512MB'` 다. 실행 전체에 걸리는 설정이라 project 가 아니라 루트 설정에 둔다. jest 는 워커가 테스트 파일 하나를 끝낼 때마다 그
워커의 힙을 재고, 한도를 넘었으면 그 워커를 끝내고 다음 파일을 새 워커에 맡긴다.

워커가 끝난 테스트 파일의 vm 컨텍스트를 놓아주지 않기 때문이다. jest 는 파일마다 컨텍스트를 새로 만든다. 그런데
V8 이 최근에 쓴 맵을 살려 두는 기능(retained maps)이 맵을 통해 그 컨텍스트까지 붙잡아서, 보통 GC 로는 풀리지 않는다.
워커에 `--retain-maps-for-n-gc=0` 을 주거나 메모리를 줄이는 GC(`gc({ flavor: 'last-resort' })`)를 돌리면 옛
컨텍스트가 곧바로 풀린다. 우리 설정 파일이 없는 `jest-environment-node` 에서도 같은 일이 생긴다. 이 저장소는
파일마다 React Native 와 NativeWind 를 올려서 컨텍스트 하나가 10~15MB 다.

한도가 없으면 전체 실행에서 워커 아홉의 힙이 끝날 때 각각 1.1~1.7GB 가 된다. 그러면 두 가지가 생긴다.

- 전체 실행 끝에 `A worker process has failed to exit gracefully` 경고가 뜬다. 메모리가 모자란 채로 워커 아홉이
  함께 끝나서 종료에 150~320ms 가 걸리고, 가끔 jest 가 기다리는 500ms 를 넘긴다. 남은 타이머나 핸들은 없었다.
  디렉터리만 돌리면 워커 하나가 받는 파일이 적어 뜨지 않는다.
- 전체 실행이 2분 안팎 걸린다. 한도를 두면 1분 남짓이다.

V8 플래그를 워커에 직접 주지 않는 이유는 셋이다. `NODE_OPTIONS` 는 이 플래그를 받지 않는다. 앱 `package.json` 의
`scripts` 는 지문 재료라 바꾸지 않는다(결정 11). 실행 중에 `v8.setFlagsFromString` 으로 바꾸면 Node 문서가 동작을
보장하지 않는다. 한도를 `1GB` 로 두어도 걸린 시간은 같아서 메모리를 덜 쓰는 `512MB` 를 골랐다.

### 결정 16. 실제 시계로 도는 타이머를 마운트하는 테스트는 가짜 타이머로 돈다

화면이 실제 시계로 도는 타이머를 마운트한 채 케이스가 끝나면, 부하가 걸렸을 때만 그 케이스가 실패한다. 케이스
본문이 끝나면 jest 가 정리(언마운트)하기 전에 매크로태스크를 한 번 넘긴다. 그사이 만기가 된 타이머는 `act` 밖에서
화면을 바꾸고, 결정 14 가 그것을 실패로 만든다. 부하가 없으면 케이스가 타이머보다 먼저 끝나서 드러나지 않는다.
실제 시각을 재는 판정도 같다. 누름 사이의 실제 시간이 부하로 벌어지면 결과가 바뀐다.

그런 테스트는 `jest.useFakeTimers()` 로 돌고, 시간이 지나야 하는 곳에서는 `act` 안에서 `jest.advanceTimersByTimeAsync`
로 가짜 시계를 넘긴다. 실제 시간을 정해진 길이만큼 기다려 타이머를 흘려보내지 않는다. 부하가 걸리면 타이머가 그 안에
끝난다는 보장이 없다.

2026-11-24 에 부하 아래에서 실패를 재현해 원인을 확정했다. 같은 원인을 가진 스위트는 전체 테스트를 한 번 더 돌려
찾았다. 케이스 본문이 끝난 뒤 언마운트하기 전에 1.1초 안에 만기가 되는 실제 타이머를 모두 흘려보내, `act()` 경고가
난 스위트를 모았다.

| 타이머 | 마운트하는 것 | 가짜 타이머로 도는 테스트 |
|---|---|---|
| 초기화 카운트다운의 1초 `setInterval` | today 의 `ResetCountdownWidget` | 앱 트리를 그리는 `apps/mobile/src/navigation/__tests__/` 의 `bar-in-layer-stack` · `layer-stack` · `RootNavigator` · `AppNavigation`, 격자를 그리는 `WidgetGrid` |
| 단계 흐림의 300ms 애니메이션 | `BottomSheet` 의 `StepVeil` | 단계를 바꾸는 `AppointmentSheet` · `SpendSheet` · `IncomeSheet`, `BottomSheet` 의 흐림 재질 케이스 |
| 더블 터치의 300ms 창 | `BottomBar` 가 `Date.now()` 로 잰다 | `bar-in-layer-stack` 의 더블 터치 케이스 |
| 탭 전환 끝의 32ms | `@react-navigation/bottom-tabs` 의 `BottomTabView` | `bar-in-layer-stack` 의 `settle` 이 가짜 시계를 16ms + 32ms 넘긴다. jest 의 네이티브 애니메이션 목이 16ms 뒤에 끝을 알리고, 그 뒤 탭 화면이 32ms 타이머를 건다 |

부하 없이 의심되는 테스트를 확인하려면 케이스 끝에 바쁜 대기를 넣어 이벤트 루프를 타이머 주기보다 길게 멈춰 본다.
타이머가 `act` 밖에서 울리면 그 케이스가 결정 14 로 실패한다.

## 테스트

| 파일 | 확인하는 것 |
|---|---|
| `apps/mobile/src/__tests__/nativewind-preset.test.ts` | 결정 9: jest 가 보는 스타일이 web 프리셋 산물이 아닌지, Android 만 그림자에 `elevation` 을 더하는지, 그 밖의 선언은 두 플랫폼이 같은지 본다. 달라지는 곳이 늘면 여기서 실패한다 |

결정 14 는 `apps/mobile/jest.setup.js` 가 모든 스위트에서 지킨다. 경고가 나면 그 케이스가 실패한다.

결정 16 은 결정 14 의 검사로 드러나지만, 부하가 걸려야 타이머가 `act` 밖에서 울린다. 그래서 부하 없는 실행이 통과해도
지켜졌다고 볼 수 없다. 확인하는 법은 결정 16 끝에 있다.

결정 1 ~ 8 · 10 ~ 13 · 15 를 따로 지키는 테스트는 없다. 결정 1 ~ 5 가 깨지면 해당 스위트가 실행 단계에서 실패해서 바로
드러난다. 결정 10 ~ 13 은 명령의 소요 시간이, 결정 15 는 워커의 메모리가 근거라 테스트로 지킬 값이 없다. 전체 실행
끝에 워커 강제 종료 경고가 다시 뜨면 결정 15 의 한도부터 본다.

## 번호 기록

- ADR-006 (2026-10-19): 옛 ADR-156 · 157 을 합쳐 처음 작성. 옛 ADR-156 결정 2(광고 모듈 삭제)는 끝난
  작업이라 옮기지 않았고, 결정 3(값만 비교하는 테스트도 남긴다)은 결정 7 로 바뀌었다. 옛 ADR-179 정정 1 은 결정 9 로 옮겼다
- ADR-069 (2026-10-20): 결정 7 의 삭제 대상을 넓혔다. 빈 상태만이 아니라 화면에 문구가 뜨는지만 보는 테스트 전부와,
  식에서 결과가 바로 보이는 계산 테스트를 지운다
- ADR-154 (2026-11-03): 결정 10 ~ 13 을 더했다. jest 시작 10초 · tsc 5초 · eslint 9초를 줄이고 네이티브 빌드 캐시를
  켰다. 결정 8 의 `--testPathIgnorePatterns` 를 걷었다
- ADR-271 (2026-11-20): 결정 1 을 고쳤다. `*.spec` 이 RN 을 렌더하지 않는 로직이라는 설명이 실제와 달랐다(335개 중 25개가 RN 을 렌더한다). 결정 4 의 동적 `import()` 위치와 결정 5 의 jsdom 스펙 수(다섯 → 여섯)를 실제에 맞췄다(#1122)
- ADR-284 (2026-11-21): 결정 14 를 더했다. `act()` 경고가 난 케이스를 실패로 만들고, 경고가 나던 26개 파일을 고쳤다(#1159)
- ADR-303 (2026-11-24): 결정 15 를 더했다. 워커가 테스트 파일의 vm 컨텍스트를 놓아주지 않아 힙이 1.7GB 까지 불고, 전체
  실행 끝에 워커가 강제 종료되던 것을 고쳤다(#1194). 결정 8 의 스위트 수 · 걸리는 시간 · 워커가 죽는 원인을 실제에 맞췄다
- ADR-318 (2026-11-24): 결정 16 을 더했다. 실제 시계의 타이머를 마운트한 테스트가 부하에서만 실패하던 것을 가짜 타이머로
  고쳤다(#1223). 결정 14 의 정리 순서 설명이 실제와 반대여서 바로잡았다
- (2026-11-28) 결정 13 에서 watchman 이 워크트리를 보는 설명을 실제에 맞췄다. `.claude/worktrees` 가 외장 SSD 로 가는 링크가
  되어, 저장소 루트의 감시는 워크트리 안을 훑지 않고 워크트리는 따로 감시된다(#1289)
