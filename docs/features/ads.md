# 광고

앱과 웹의 광고는 따로 돈다. 앱은 AdMob SDK 를, 웹은 Google AdSense 의 광고 스크립트를 쓴다. core 의 `AdsPort` 는 앱의 전면광고를
위한 포트라 웹은 아무 일도 하지 않는 어댑터를 꽂는다.

## 앱

지금 앱에는 광고가 나오지 않는다. 전면광고는 없앴고 인라인 광고는 아직 만들지 않았다. 남아 있는 것은
광고 SDK, 광고 ID 설정, 개발 빌드에서 테스트 광고만 나가게 하는 판정이다. 왜 이렇게 두었는지는
[[ADR-014]] 에 있다.

### 관련 소스

| 파일 | 하는 일 |
|---|---|
| `native/ads.ts` | 광고 단위 ID 판정(`resolveInterstitialAdId`) · 테스트 광고 판정(`shouldUseTestAds`) |
| `native/adapters/rn-ads.ts` | `AdsPort` 구현. 환경 변수를 읽고 `react-native-google-mobile-ads` 를 부른다 |
| `native/adapters/ads-env.ts` | `__DEV__` 와 환경 변수를 테스트 광고 판정에 넘길 값으로 바꾼다 |
| `boot.ts` | `setAdsPort(rnAdsPort)` |
| `apps/mobile/app.config.js` | 광고 플러그인의 앱 ID 를 환경 변수 값으로 바꾼다 |
| `apps/mobile/android/app/src/main/AndroidManifest.xml` · `apps/mobile/ios/app/Info.plist` | 커밋된 앱 ID |
| `apps/mobile/.env.example` | 광고 환경 변수 목록 |
| `site/app-ads.txt` | AdMob 판매 권한 선언([[ADR-015]]) |

### 환경 변수

`apps/mobile/.env.example` 을 `apps/mobile/.env` 로 복사해 채운다. `apps/mobile/.env` 는 커밋하지 않는다.

| 환경 변수 | 값 | 비었을 때 |
|---|---|---|
| `EXPO_PUBLIC_ADS_APP_ID_ANDROID` | 안드로이드 앱 ID(`ca-app-pub-…~…`) | Google 테스트 앱 ID |
| `EXPO_PUBLIC_ADS_APP_ID_IOS` | iOS 앱 ID | Google 테스트 앱 ID |
| `EXPO_PUBLIC_ADS_INTERSTITIAL_ANDROID` | 안드로이드 광고 단위 ID(`ca-app-pub-…/…`) | 광고를 켜지 않는다 |
| `EXPO_PUBLIC_ADS_INTERSTITIAL_IOS` | iOS 광고 단위 ID | 광고를 켜지 않는다 |
| `EXPO_PUBLIC_ADS_TEST` | `1` 이면 테스트 광고 | 아래 표대로 |

앱 ID 는 네이티브 설정 파일에 들어가는 값이라 OTA 로 바꿀 수 없다. 바꾸려면 스토어 빌드를 새로 낸다.
릴리스 빌드는 반드시 `apps/mobile/.env` 를 채우고 만든다. 비우면 테스트 앱 ID 가 들어가고 OTA 지문도 달라진다.

### 어떤 빌드에 어떤 광고가 나가는가

| 빌드 | 광고 |
|---|---|
| 개발 번들(`__DEV__`) | 테스트 광고 |
| `EXPO_PUBLIC_ADS_TEST=1` 로 만든 빌드 | 테스트 광고 |
| `EXPO_PUBLIC_LIVE_UPDATE_CHANNEL=beta` 로 만든 빌드 | 테스트 광고 |
| 릴리스 빌드, 광고 단위 ID 있음 | 실제 광고 |
| 릴리스 빌드, 광고 단위 ID 없음 | 광고 없음 |

테스트 광고 빌드를 만들 때는 Metro 캐시를 비운다(`--clear` 또는 `--reset-cache`). 캐시가 남아 있으면 환경
변수를 바꿔도 실제 광고 번들이 나온다.

### 설정이 틀렸을 때

설정이 틀려도 화면에는 아무 표시가 없다.

| 잘못된 설정 | 결과 |
|---|---|
| 릴리스 빌드에 테스트 광고 단위 ID | 광고는 나오지만 수익이 0 |
| 광고 단위 ID 를 안 넣음 | 광고가 나오지 않는다 |
| 앱 ID 가 샘플 값 | 광고가 우리 계정으로 잡히지 않는다 |
| 앱 ID 칸에 광고 단위 ID 를 넣음 | SDK 초기화에서 앱이 죽는다 |

그래서 [[ADR-014]] 의 테스트 표에 있는 테스트들이 이 설정을 대신 확인한다.

### 광고를 다시 붙일 때

- SDK 초기화(`rnAdsPort.initialize()`)를 부를 위치를 정한다. `AppShell` 에 그 위치를 적은 주석이 있다.
- 화면 코드가 부를 함수를 `native/` 에 만든다. 화면은 광고 SDK 를 직접 import 하지 않는다.
- 전면광고를 다시 넣으려면 `interstitial-policy.test.ts` 와 [[ADR-014]] 결정 1 을 먼저 바꾼다.

### 개인정보 처리방침

광고 SDK 를 넣으면서 생긴 스토어 요건이다. Play 정책은 스토어 등록정보와 앱 안 양쪽에 링크를 요구한다.
웹에는 `mapleroutine.store/privacy` 와 `info.mapleroutine.store/privacy` 에 같은 페이지로 올려 두었다([[ADR-015]]). 스토어
등록정보는 루트 주소다. 앱에서는 설정의 앱 정보 아래에 있는 개인정보 처리방침 행(`SettingsAboutScreen.tsx`)이 info 주소를
인앱 브라우저로 연다.

## 웹

웹은 공지 줄 아래와 양쪽 여백에 AdSense 디스플레이 광고를 싣는다. 폭이 1024 보다 좁은 틀은 맨 위와 본문 끝에 하나씩 싣는다. 게시자 ID 와 광고 단위 ID 를 넣고 빌드했을 때만 나오고, 넣지
않으면 광고가 없는 웹이다. 왜 이렇게 정했는지는 [[ADR-470]] 에 있다.

웹 광고가 모으는 정보와 맞춤 광고를 끄는 법은 개인정보 처리방침의 1-9 와 5장에 있다. 웹이 처리방침에 없는 것을 모으거나 다른
회사의 스크립트를 실으려면 처리방침을 먼저 고친다([[ADR-470]] 결정 6).

### 관련 소스

| 파일 | 하는 일 |
|---|---|
| `apps/web/src/features/ads/ad-config.ts` | 환경 변수에서 게시자 ID 와 자리마다의 광고 단위 ID 를 읽는다(`AD_CONFIG`). 광고 스크립트 주소와 `ads.txt` 내용을 만든다 |
| `apps/web/src/features/ads/ad-placement.ts` | 광고를 띄우는 페이지(`AD_PATHS`) · 띄우지 않는 페이지(`AD_FREE_PATHS`) · 창 폭에 맞는 여백 광고 크기(`marginAdWidth` · `railWidthAfter`) · 틀의 폭 구간에 맞는 맨 위 · 본문 끝 광고 크기(`topAdSlot` · `endAdSlot` · `adSizeAfter`) |
| `apps/web/src/components/atoms/AdUnit.tsx` | 크기를 못박은 광고 단위 하나. 붙을 때 광고를 한 번 요청한다 |
| `apps/web/src/app/site-ads.tsx` | 페이지마다 광고 스크립트 · 맨 위 광고 · 여백 광고 · 본문 끝 광고를 놓는다 |
| `apps/web/src/components/templates/PageFrame.tsx` | 공지 줄 아래 광고 자리(`banner`) · 여백 광고(`rails`) · 본문 끝 광고(`endBanner`)를 본문 판에 놓는다 |
| `apps/web/src/app/layout.tsx` | 광고 스크립트를 싣고 광고 자리를 틀에 넘긴다 |
| `apps/web/src/app/ads.txt/route.ts` | 빌드할 때 루트의 `ads.txt` 를 만든다 |
| `apps/web/scripts/check-export.mjs` | 내보낸 HTML 의 다른 출처 스크립트 가운데 광고를 띄우는 페이지(`AD_PAGES`)의 Google 광고 스크립트만 허락한다 |
| `scripts/deploy-web.sh` | `pnpm deploy:web`. 빌드한 `ads.txt` 에 판매자 줄이 없으면 올리지 않는다 |
| `apps/web/.env.example` | 광고 환경 변수 목록 |

### 환경 변수

`apps/web/.env.example` 을 `apps/web/.env.local` 로 복사해 채운다. `apps/web/.env.local` 은 커밋하지 않는다. 값은 빌드할 때 HTML 과
JS 에 들어가므로, 바꾸면 다시 빌드한다.

| 환경 변수 | 값 | 비었을 때 |
|---|---|---|
| `NEXT_PUBLIC_ADSENSE_CLIENT` | 게시자 ID(`ca-pub-` 와 숫자 16자리) | 어느 자리에도 광고가 없고, `ads.txt` 에 판매자를 적지 않는다 |
| `NEXT_PUBLIC_ADSENSE_SLOT_TOP` | 공지 줄 아래 광고 단위 ID(숫자). 폭이 1024 보다 좁은 틀의 맨 위 광고도 이 단위다 | 자리째 없다. 본문 위끝이 196 이다 |
| `NEXT_PUBLIC_ADSENSE_SLOT_LEFT` | 왼쪽 여백 광고 단위 ID | 왼쪽 여백 광고가 없다 |
| `NEXT_PUBLIC_ADSENSE_SLOT_RIGHT` | 오른쪽 여백 광고 단위 ID | 오른쪽 여백 광고가 없다 |
| `NEXT_PUBLIC_ADSENSE_SLOT_END` | 본문 끝 광고 단위 ID. 폭이 1024 보다 좁은 틀에서만 쓴다([[ADR-470]] 결정 8) | 본문 끝 광고가 없다 |

운영에 올릴 때는 게시자 ID 가 꼭 있어야 한다. 없으면 `pnpm deploy:web` 이 빌드한 뒤 멈춘다. `apps/web/.env.local` 이 없는 워크트리에서
올려 운영의 판매자 줄을 지우는 일을 막으려는 것이다([[ADR-470]] 결정 5).

꼴이 틀린 값은 어느 환경 변수인지 적고 빌드를 멈춘다. 광고 단위 ID 가 하나도 없으면 게시자 ID 가 있어도 광고 스크립트를 싣지 않는다.

### 어떤 빌드에 어떤 광고가 나가는가

| 빌드 | 광고 |
|---|---|
| 개발 서버(`pnpm web`) | 테스트 광고(`data-adtest="on"`). 실제 ID 를 넣어도 같다 |
| `pnpm build:web`, 광고 단위 ID 있음 | 실제 광고 |
| `pnpm build:web`, 게시자 ID 만 있음 | 광고 없음. `ads.txt` 에 판매자만 적는다. AdSense 심사를 받는 동안의 빌드다 |
| `pnpm build:web`, ID 없음 | 광고 없음 |

### 광고를 띄우는 자리

- **페이지:** `AD_PATHS` 에 적은 페이지에만 띄운다. 넥슨 로그인을 마무리하는 `/auth/nexon` 과 설정(`/settings/app`) · 보스 관리(`/boss/manage`),
  목록에 없는 주소(404 페이지)에는 광고 스크립트를 싣지 않는다. 창(모달) 안에는 광고가 없다. 공지 · 개발 노트 · FAQ 페이지는 목록 주소
  아래의 글 주소까지 모두 광고 페이지다(`features/settings.md` 의 `### 공지 · 개발 노트 · 자주 묻는 질문 페이지`). 새 페이지를 만들면 두 목록 가운데 한쪽에 적어야 하고,
  적지 않으면 `ad-placement.test.ts` 가 잡는다.
- **공지 줄 아래:** 공지 줄 아래 19 에 970×90 광고를 본문 가운데에 둔다. 본문은 그 아래 19 에서 시작해 위끝이 305 다. 광고를 띄우지
  않는 페이지도 같은 자리를 비워 둔다.
- **폭이 1024 보다 좁은 틀:** 중간 틀(600 ~ 1023)은 공지 줄 아래 19 와 본문 아래 48 에 728×90 을 둔다. 창이 776 보다 좁으면 본문
  폭에 728 이 들어가지 않아 둘 다 468×60 이다. 좁은 틀(600 미만)은 머리 아래 12 에 320×100, 본문 아래 48 에 300×250 을 둔다. 맨 위
  광고는 공지 줄 아래 광고 단위를 크기만 바꿔 쓰고, 본문 끝은 따로 광고 단위다. 본문 끝 자리는 광고를 띄우지 않는 페이지에 없다
  ([[ADR-470]] 결정 8).
- **양쪽 여백:** 본문 밖 24 에 세로 광고를 하나씩 둔다. 페이지를 내리면 화면 위 24 에 붙어 따라 내려오다가 본문 끝에서 멈춘다. 크기는
  스크롤 막대를 뺀 창 폭으로 정한다. 1848 이상은 300×600, 1568 이상은 160×600, 1488 이상은 120×600 이고 그보다 좁으면 없다.
  파티 스케줄(`/appointments`)에는 여백 광고가 없다.
- **크기를 정하는 때:** 페이지를 열 때 정한다. 창을 줄이거나 스크롤 막대가 생겨 들어가지 않으면(맨 위 · 본문 끝은 자리가 광고보다
  작아지면) 그 광고를 지우고, 창을 늘려도 다음
  페이지로 옮길 때까지 새로 만들지 않는다. 폭은 문서 요소(`<html>`)의 크기가 바뀔 때 다시 읽는다. 스크롤 막대가 생길 때는 창의
  `resize` 가 오지 않기 때문이다.
- **페이지를 옮길 때:** 광고 단위를 새로 만들어 광고를 다시 요청한다. 시간이 지났다고 광고를 바꾸지는 않는다.
- **채워지지 않을 때:** 자리를 접지 않고 비워 둔다. 광고 요청이 오류를 던져도 그 자리만 비고 페이지는 그대로다.

### 하이드레이션 경고

Google 광고 스크립트는 React 가 페이지를 붙이기 전에 돌아 `<head>` 에 스크립트 하나를 끼워 넣는다. React 는 그것을 `layout.tsx` 의
인라인 스크립트(로그인 표시 · 테마 · 틀의 폭 구간) 자리로 잡아 내용이 다르다고 경고한다. 그래서 세 인라인 스크립트에
`suppressHydrationWarning` 을 단다. 세 스크립트는 한 번 돌고 다시 그려지지 않아 짝이 어긋나도 동작은 같다.
