# Figma

Figma 의 부품과 화면 그림, 아티팩트 디자인 시스템의 토큰과 부품을 고칠 때 이 문서를 따른다. 왜 이렇게 정했는지는 [[ADR-086]] 에 있다. 시안은
Figma 에 그리지 않고 아티팩트에 그린다(`design-system.md` 의 `시안`).

코드가 원본이고 Figma 와 아티팩트는 사본이다. 사본과 코드가 다르면 사본을 코드에 맞춘다.

## 디자인 시스템 아티팩트

토큰(색 · 글자 · 간격 · 모서리)과 글꼴, 웹 부품, 앱 부품은 Figma 가 아니라 아래 두 아티팩트에 있다. 화면 그림은 Figma 에 있고, 옮긴
페이지는 화면 캔버스에도 있다.

| 아티팩트 | 담는 것 |
|---|---|
| [앱 디자인 시스템](https://claude.ai/artifact/CNafC8yboqATsuyXFtuWP8) | 직업 테마 여섯의 색, 글자 스타일, 간격, 모서리 토큰과 Pretendard 글꼴 파일 셋(400 · 600 · 700). 앱 부품의 브라우저 판을 묶은 `components/bundle.js` 와 부품 폴더마다의 카드. 지금은 atoms 16개 · molecules 34개 · organisms 31개 · templates 4개이고, atoms 의 아이콘이 99개(lucide 93 · 직접 그린 6)다. 혼테일 · 검은마법사의 테마 배경 그림은 묶음에 들어 있어, `ThemeBackdrop` 카드에서 그 테마를 고르면 보인다 |
| [웹 디자인 시스템](https://claude.ai/artifact/LF3mpXjgguafhjQYVXe8rq) | 라이트 · 다크의 색, 글자 스타일, 간격, 모서리 토큰과 Pretendard 가변 글꼴 파일. 웹 부품 전부를 묶은 `components/bundle.js` 와 두 페이지 이상이 쓰는 부품의 미리보기 카드 |
| [화면 캔버스](https://claude.ai/artifact/DU3JEGkAL22emoSUYnK1cu) | 앱 · 웹 화면의 그림. Figma 화면 페이지 하나가 캔버스 페이지 하나이고, 섹션 하나가 캔버스 화면 하나다. 앱은 `App/today` · `App/파티 스케줄` · `App/컨텐츠 스케줄러` · `App/보스 스케줄러` · `App/보스 수입` · `App/가계부` · `App/통계` · `App/인벤토리` · `App/유틸리티` · `App/더보기` · `App/진입` · `App/Modal` 을 옮겨 앱 페이지를 모두 옮겼다. 웹은 지금 `Web/today` · `Web/비로그인` · `Web/진입` · `Web/파티 스케줄` · `Web/컨텐츠 스케줄러` · `Web/보스 스케줄러` · `Web/보스 수입` · `Web/가계부` · `Web/거래 내역` · `Web/통계` · `Web/인벤토리` · `Web/더보기` · `Web/유틸리티` · `Web/Modal` 을 옮겨 웹 페이지를 모두 옮겼다. `Web/더보기` · `Web/유틸리티` 는 같은 종류의 섹션을 캔버스 화면 하나에 묶는다. 앱 · 웹 디자인 시스템이 설치되어 있다 |

- 토큰은 코드에서 만든 `tokens.json` 을 올린 것이다. 웹 부품 · 앱 부품의 브라우저 판과 카드도 코드에서 만든 묶음이다. 아티팩트 페이지에서 고치지 않는다. 다음에
  코드에서 다시 만들면 페이지에서 고친 값이 사라진다.
- 화면 캔버스에 설치한 앱 디자인 시스템(`project/ds/mapleapp/`)은 옮겨 온 사본이라, 앱 디자인 시스템을 다시 올려도 따라 바뀌지 않는다.
  그래서 앱 토큰이나 앱 디자인 시스템을 다시 올리면 바뀐 파일(`tokens.json` · `fonts/` · `components/bundle.js` · `bundle.css`)을 아티팩트
  MCP 의 `copy_file` 로 캔버스의 같은 경로에 다시 옮기고, 캔버스 색인의 `designSystems` 기록에서 `version` 과 `copiedAt` 을 고친다. 캔버스의
  색 고르개 · 글자 스타일과 캔버스에 끼우는 공용 부품이 그 사본을 읽기 때문이다. 화면 묶음은 공용 부품을 따로 묶어서 사본을 읽지 않는다.
  웹 디자인 시스템의 사본(`project/ds/mapleweb/`)도 같다. 웹 디자인 시스템을 다시 올리면 바뀐 파일(`tokens.json` · `fonts/` ·
  `components/bundle.js` · `bundle.css` · `components/lib/`)을 옮기고 `designSystems` 의 그 기록을 고친다. 웹 화면 CSS 는 그 사본의 글꼴을 싣는다.
- 아티팩트는 ASCII 테마 id 만 받아서 앱 테마에 id 를 붙였다(`mushmom` · `hontail` · `lete` · `ren` · `angelicbuster` · `blackmage`). 웹은
  `light` · `dark` 이고, 웹 CSS 가 다크를 고르는 `data-theme` 값과 같다.
- Figma 의 `Foundations` 페이지와 변수 · 텍스트 스타일은 더 고치지 않는다. 토큰을 바꾸면 Figma 부품의 색과 글자는 옛 값으로 남는다.
- 아티팩트의 `project/README.md` 는 코드에서 만들지 않고 아티팩트에서 직접 고친다. 목록 항목은 줄을 나누지 않고 한 줄로 쓴다. 들여 써서 이어
  쓴 줄을 아티팩트 페이지가 항목에서 떼어 따로 그리기 때문이다.

## 파일

| 파일 | 담는 것 |
|---|---|
| [`maple-routine`](https://www.figma.com/design/oq5yRBOIb81394vTeLMqrP/maple-routine) | 디자인 시스템과 지금 화면 그림 |
| `maple-dpm`(`rNOtv7t7itFeM2XeL3fgsN`) | 스토어 이미지와 홍보 사이트. 내보내는 법은 `docs/features/site.md` 에 있다 |
| `maple-routine 아이템 시세 카드 일러스트`(`AVHMhYmLYJSRCvXKIQET0q`) | 그림 후보 |

## 페이지

`maple-routine` 의 페이지다.

| 페이지 | 담는 것 |
|---|---|
| `Foundations` | 색 변수(테마 여섯이 모드) · 텍스트 스타일 · 모서리 · 간격 · 아이콘. 모두 아티팩트로 옮겨 더 고치지 않는다. 아이콘 묶음 `Icon set` 은 앱 디자인 시스템의 `Icon` 카드로 옮겼다 |
| `App/Atoms` · `App/Molecules` · `App/Organisms` · `App/Templates` | 앱 부품. 코드의 `components/` 계층과 같다. 모두 앱 디자인 시스템으로 옮겨 더 고치지 않는다 |
| `Web/Atoms` · `Web/Molecules` · `Web/Organisms` · `Web/Templates` | 웹 부품. 두 페이지 이상이 쓰는 것만 둔다. 한 화면만 쓰는 부품은 그 화면 페이지에 둔다. 웹 디자인 시스템 아티팩트로 옮겨 더 고치지 않는다 |
| `App/<화면>` · `Web/<화면>` | 화면 하나마다 페이지 하나. `<화면> · 부품` 섹션에 그 화면에서만 쓰는 부품, `<화면> · 화면` 섹션에 화면을 둔다 |
| `App/Modal` · `Web/Modal` | 앱과 웹에 뜨는 창 · 시트를 화면 묶음마다 한데 모은 목록. 앱은 테마 여섯, 웹은 라이트 · 다크로 나란히 놓는다. 부품을 새로 만들지 않고 각 화면 페이지의 부품 인스턴스만 놓는다. 창을 더하거나 고치면 화면 페이지의 부품을 고치고 이 목록에 그 인스턴스를 더한다 |

창 · 시트 부품은 그 화면 페이지의 `<화면> · 부품` 섹션 안에 하위 섹션으로 모은다. 앱은 `창 · 시트`, 웹은 `창 · 팝오버` 다. 부품 이름은
그 창을 여는 코드 경로(`auth/ApiKeyNoticeModal` · `settings/SettingsAccountsScreen · NoticeModal`)이고, 상태가 여럿이면 `상태=…` 변형으로
나눈다. 화면 틀에 놓인 창도 그 부품의 인스턴스다. 사본을 따로 그리면 부품을 고쳐도 화면과 목록이 따라오지 않기 때문이다.

## 이름

- 부품 이름, 변형 속성의 이름과 값은 코드 이름을 그대로 쓴다. `Button` 의 `variant=soft` · `size=sm` 이다.
- 부품 설명의 첫 줄은 코드 경로다(`components/atoms/Button`).
- 텍스트 스타일은 `mobile/sm/semibold` · `web/…` 처럼 플랫폼 묶음 뒤에 그 플랫폼 코드의 클래스를 쓴다. 글자는 모두 텍스트 스타일에 연결하고,
  노드에서 글꼴 · 크기 · 자간을 직접 덮어쓰지 않는다.
- 부품 코드가 크기 · 두께 말고 자간이나 줄 높이까지 바꾼 조합도 텍스트 스타일로 둔다(`mobile/chip-sm/bold-tracked` · `mobile/2xl/bold-tight` ·
  `mobile/9/normal-leading-3`). 노드에서 덮어쓰면 스타일 연결이 끊기기 때문이다. 이름 뒤쪽은 그 클래스(`tracking-[.03em]` · `tracking-[-.03em]` ·
  `leading-3`)를 줄인 말이다.
- `theme-vars.ts` 가 계산하는 파생 색(`cardBody` · `cardInset` · `control*` · `settlement*`)도 `Color` 컬렉션에 테마마다 값을 넣어 둔다. 어두운
  테마의 시트 · 팝오버 안에서 `bg` · `surface` 를 한 단계 밝히는 것은 변수로 두지 않고 그 부품의 설명에 적는다.
- 플랫폼마다 따로 두는 값(글자 · 간격 · 레이아웃 크기 · 부품 크기 단계)은 `mobile/` · `web/` 묶음으로 나누고, 함께 쓰는 값(아이콘 · 글꼴 · 모서리)은
  하나만 둔다. `Color`(직업 테마 여섯)는 앱 부품만 쓴다. 웹은 앱 테마를 쓰지 않고 라이트 · 다크만 둔다([[ADR-086]] 결정 6).

## 글꼴

Figma 의 글꼴은 Noto Sans KR 이고 Pretendard 로 바꾸지 않는다. Figma 서버가 Pretendard 를 불러오지 못해, 바꾸면 Claude 가 글자가 든 노드를
고칠 수 없다. `semibold` 는 Bold 로 그린다. 한글 모양은 Pretendard 와 거의 같고 영문 · 숫자 폭이 조금 다르므로, 말줄임 · 줄바꿈 같은 글자
폭 판단은 앱이나 웹 화면에서 한다.

## 구현한 시안 옮기기

시안은 이슈마다 아티팩트 디자인 캔버스에 그린다(`design-system.md` 의 `시안`). 구현하면 고른 모양을 이 파일로 옮긴다.

- 그 화면의 페이지(`App/<화면>` · `Web/<화면>`)의 부품과 화면을 고른 모양으로 바꾼다. 화면은 부품 인스턴스로 놓고, 부품을 떼어 내(detach)
  고치지 않는다. 떼어 내면 부품이 바뀌어도 따라가지 않는다.
- 한 화면만 쓰는 새 부품은 그 화면의 `<화면> · 부품` 섹션에 만들고, 창 · 시트면 `App/Modal` · `Web/Modal` 목록에도 인스턴스를 놓는다.
- 공용 부품은 Figma 에 그리지 않는다. 앱 부품(`apps/mobile/src/components/`)은 브라우저 판과 카드를 쓴 뒤 앱 디자인 시스템을, 두 페이지
  이상이 쓰는 웹 부품은 카드를 쓴 뒤 웹 디자인 시스템을 다시 올린다(`앱 디자인 시스템 다시 올리기` · `웹 디자인 시스템 다시 올리기`).
- 앱 화면은 같은 틀을 테마 여섯으로, 웹 화면은 라이트 · 다크로 놓는다. 앱은 틀마다 `Color` 컬렉션의 모드를 테마 하나로 고르고, 배경 그림이
  있는 테마(혼테일 · 검은마법사)는 `apps/mobile/src/assets/themes/` 의 그림을 깐다.
- 앱 화면의 머리 · 데모 캐릭터 그림의 방향은 `design-system.md` 의 `시안` 과 같게 그린다. Figma 에서는 `DataFreshness` 를 숨기지 않고
  불투명도 0 으로 둔다.

## 코드와 맞추기

부품(`apps/mobile/src/components/`)이나 토큰(`apps/mobile/src/data/job-themes.json` · `packages/tokens/typography.cjs` · `apps/mobile/tailwind-v4-axes.cjs`)의 코드를 바꾸면 같은 작업에서
그림도 맞춘다. 부품은 앱 디자인 시스템의 같은 부품을, 토큰은 앱 디자인 시스템 아티팩트의 `tokens.json` 을
맞춘다. 맞추지 않으면 정책 테스트가 실패한다.

1. 코드를 고친다.
2. 그림을 맞춘다. 부품은 브라우저 판을 코드에 맞추고 아래 `앱 디자인 시스템 다시 올리기` 대로 올린다. 토큰은 아래 `앱 토큰 다시
   올리기` 대로 코드에서 다시 만들어 올린다.
3. 기록 파일에 그 항목의 해시와 그림의 자리를 적는다(스크립트로).
4. 정책 테스트를 돌린다.

- 테스트는 아티팩트를 직접 읽지 못한다. 기록을 고치는 것이 `그림을 맞췄다` 는 확인이다. 그림을 고치지 않고 기록만 고치지 않는다.
- 주석만 고친 것은 해시가 그대로라 그림 작업이 필요 없다.
- 새 부품을 만들면 브라우저 판과 카드를 함께 쓰고 기록에 더한다. 부품을 지우면 브라우저 판과 카드를 지우고, 아티팩트에서 그 카드를
  걷은 뒤 기록에서 뺀다.
- 기록에 아직 안 옮긴 항목(`pending`)이 있으면 테스트가 실패한다.
- 웹은 기록 파일이 따로 있다. 웹 부품(`apps/web/src/components/`) · 카드(`apps/web/design-system/`) · 웹 토큰(`apps/web/src/app/globals.css` ·
  `apps/web/tailwind.config.cjs`)을 바꾸면 아래 `웹 디자인 시스템 다시 올리기` 대로 같은 작업에서 다시 올린다.

### 앱 토큰 다시 올리기

저장소 루트에서 돌린다. 폴더는 외장 SSD 의 임시 폴더로 준다.

```bash
node apps/mobile/scripts/design-tokens.mjs /Volumes/MapleDev/tmp/<세션 id>/design-app
```

준 폴더 아래 `project/tokens.json` 과 `project/fonts/` 가 생긴다. 그 파일을 아티팩트 MCP 의 `publish_files`(mode `patch`)로 앱 디자인
시스템의 같은 경로에 올린다. 마지막 호출에는 아티팩트의 `project/design-system.json` 을 바로 전에 다시 읽어 `lastChange` 만 고쳐 함께
올린다. 색인을 미리 읽어 두었다가 올리면 그사이 페이지에서 바뀐 것을 덮는다. 올렸으면 기록에 적는다.

```bash
node apps/mobile/scripts/design-record.mjs record Foundations tokens
```

### 앱 디자인 시스템 다시 올리기

앱 부품의 브라우저 판 · 카드 · 묶는 방법을 바꾸면 다시 올린다([[ADR-086]] 결정 14). 저장소 루트에서 돌린다. 폴더는 외장 SSD 의 임시
폴더로 준다.

```bash
node apps/mobile/scripts/design-system.mjs status
node apps/mobile/scripts/design-system.mjs build /Volumes/MapleDev/tmp/<세션 id>/design-app
```

`status` 는 올린 뒤 바뀐 항목을 알린다. `build` 는 준 폴더 아래 `project/` 에 앱 디자인 시스템의 같은 경로로 올릴 파일을 만든다. 토큰은
만들지 않는다. 토큰은 위 `앱 토큰 다시 올리기` 로 따로 올린다.

| 경로 | 담는 것 |
|---|---|
| `components/bundle.js` · `bundle.css` | 브라우저 판 전부의 묶음(전역 이름 `MapleApp`)과, 앱 Tailwind 설정으로 컴파일한 CSS |
| `components/lib/react.js` · `react-dom.js` | 앱과 같은 React 19. 아티팩트가 기본으로 싣는 React 18 대신 쓴다 |
| `components/index.d.ts` | 묶음이 내보내는 이름과 props. 부품 함수에는 앱 부품 폴더의 `<이름>Props` 를 옮겨 적고, context · 글자 같은 값은 그 값의 꼴로 적는다. 문서라 읽기만 한다 |
| `components/<부품>/preview.html` · `README.md` | 부품 폴더마다의 카드와 설명 |
| `game-images/` | 카드가 그리는 보스 · MVP 그림. 운영 서버에서 받아 `<폴더>/game-images-cache/` 에 두고 다음에는 다시 받지 않는다 |

`demo-images/` 의 데모 캐릭터 그림은 `build` 가 만들지 않는다. 웹 디자인 시스템의 `project/demo-images/` 에 있는 같은 그림을 아티팩트 MCP
의 `copy_file` 로 같은 경로에 옮겨 온다. 카드가 새 그림을 쓰면 그 그림만 더 옮긴다.

1. `project/` 의 파일을 아티팩트 MCP 의 `publish_files`(mode `patch`)로 올린다. 지운 부품의 카드는 `remove` 로 걷는다. mode `replace` 로
   올리지 않는다. `build` 가 만들지 않는 데모 그림이 지워진다.
2. 마지막 호출에는 `project/design-system.json` 을 바로 전에 다시 읽어 `namespace` 를 `MapleApp` 으로, `libraries` 를 `<폴더>/libraries.json`
   의 값으로, `lastChange` 를 고쳐 함께 올린다. 색인을 미리 읽어 두었다가 올리면 그사이 페이지에서 바뀐 것을 덮는다.
3. 아티팩트를 열어 바꾼 부품의 카드가 테마 여섯에서 그려지는지 본다.
4. 기록에 적는다. `Bundle` 과 아티팩트 부품을 가리키는 항목 전부에 지금 소스의 해시가 들어간다.

```bash
node apps/mobile/scripts/design-system.mjs record
```

- 브라우저 판은 `apps/mobile/design-system/parts/` 에 앱의 부품 폴더와 같은 경로(`atoms/Icon.tsx`)로 쓴다. 앱 부품과 같은 이름 · props 로
  내보내고, 다시 그릴 때 `className` 은 앱 코드의 것을 그대로 옮긴다.
- 그림이 SVG 뿐인 부품은 다시 그리지 않고 브라우저 판에서 앱의 부품 폴더를 그대로 내보낸다(`atoms/Icon` · `atoms/ProgressRing`). 묶을 때
  `react-native-svg` 와 `lib/nativewind-interop` 는 `apps/mobile/design-system/shims/` 의 DOM 대체 파일로 바뀐다.
- 다시 그릴 때 RN 의 `View` · `Pressable` 자리에는 `design-system/native.tsx` 의 상자를, 글자에는 브라우저 판 `atoms/Text` 를 쓴다. 상자는
  RN 의 기본 배치(세로 flex · 줄지 않음)를 `native.css` 에서 받아서, 앱에서 옮긴 클래스가 앱과 같은 자리에 놓인다. 상자는 스크롤 막대를
  그리지 않는다. RN 의 스크롤 표시는 내용 위에 겹쳐 폭을 차지하지 않는데, 브라우저의 막대는 폭을 차지해 안의 칸이 좁아지기 때문이다.
- 테마 값을 JS 로 읽는 자리(`definition.text` 등)는 `design-system/theme.ts` 의 `useThemeAppearance` 를 쓴다. 앱 훅과 같은 `{ definition }`
  을 주므로 앱의 계산 함수를 옮겨 적지 않고 가져다 쓴다. props 타입은 앱 부품에서 `import type` 으로 가져온다.
- 플랫폼마다 갈리는 모양은 iOS 26 유리가 없는 곳의 모양을 그리고, 움직이는 부품은 멈춘 한 장면을 그린다([[ADR-086]] 결정 14). 하단 바는
  안드로이드 바다. 누르거나 일이 일어나야 보이는 장면(펼친 고르개 · 오류 화면)은 브라우저 판에만 있는 시작 상태 props 로 그린다.
- 창 · 안전영역 · 하단 바로 자리를 정하는 부품은 한 기기(`design-system/device.ts`)를 그린다. Figma 앱 화면의 기기 프레임(390 × 844)인
  제스처 내비게이션 안드로이드 기기이고, 인셋은 0, 화면이 쓰는 안전영역은 앱처럼 안드로이드 하한(위 48 · 아래 34)을 단 값이다([[ADR-086]] 결정 14).
- 떠 있는 원의 자리 상자(`FabAnchor`)는 하단 바를 몰라서, 탭 화면 틀(`canvas/frame.tsx` 의 `TabScreen`)이 앱의 `useFabPlacement` 와
  같은 자리를 내린다. 바 위에 띄우지 않으면 원이 바의 오른쪽 칸을 덮는다. 바가 없는 카드 · 부품 칸에서는 상자 끝에서 뜨는 높이만큼 띄운다.
- 창 · 시트 · 팝오버 · 토스트처럼 화면 위에 뜨는 부품은 열린 장면을 카드 안에 그린다. 앱이 화면 맨 위에 다는 층은 카드의 장면 상자를
  덮는 층으로 바꾼다([[ADR-086]] 결정 14).
- 앱 부품 폴더가 내보내는 조각(호스트 · 렌즈 · 바닥 여백)도 같은 이름으로 내보낸다. 멈춘 장면에 보이지 않는 조각은 아무것도 그리지 않고,
  층을 다는 호스트는 자식을 그대로 그린다.
- RN 에만 있는 라이브러리로 그리는 부품은 브라우저의 방법으로 다시 그린다. 마스크는 CSS `mask-image` · `background-clip: text` 로,
  차트는 앱의 축 계산을 가져다 SVG 로, 휠 피커는 멈춘 열로, 말풍선은 열린 장면으로 그린다([[ADR-086]] 결정 14).
- 묶음은 게임 데이터 표가 fixture 로 시작하게 묶고, `design-system/setup.ts` 가 실릴 때 게임 그림 주소를 아티팩트의 `game-images/` 로
  돌린다. 그래서 보스 얼굴 · MVP 판 카드는 앱과 같은 조회 함수로 그림을 찾는다. 앱에 든 그림 파일(`src/assets/`)은 묶을 때 data URI 로 들어간다.
- 카드는 `apps/mobile/design-system/previews/` 에 같은 경로로 쓰고 `cards` 를 내보낸다. 키는 부품 폴더 이름 하나이고, 카드마다 높이와 그리는
  함수를 둔다. 그릴 폭(`width`)은 카드 문서가 내용 둘레에 두는 여백 16 을 포함하므로, 내용 폭을 `card.ts` 의 `cardWidth` 에 넣어 구한다.
  내용 폭을 그대로 적으면 카드 오른쪽이 여백만큼 잘린다. 카드의 값은 웹 카드와 같이 데모 데이터와 게임 데이터 fixture 에서 고른다([[ADR-086]] 결정 12). 그림 주소는
  `design-system/demo.ts` 의 데모 그림을 쓴다. 아티팩트는 밖의 그림 주소를 불러오지 않는다.
- 카드는 가져오는 모듈을 묶음과 함께 쓴다. 그래서 웹 카드처럼 이름으로만 가져온다(`import { X } from …`).
- 앱 클래스가 읽는 색 변수(`var(--color-primary)`)는 아티팩트 색 토큰(`color-primary`)이 테마마다 내는 변수와 이름이 같다. 그래서 카드가
  아티팩트의 테마 전환을 그대로 탄다.

### 앱 화면 캔버스 다시 올리기

앱 화면 코드(`apps/mobile/src/app/`)를 바꾸면 그 화면의 화면 판과 페이지 정의를 맞추고 다시 올린다([[ADR-086]] 결정 15). 저장소
루트에서 돌린다. 폴더는 외장 SSD 의 임시 폴더로 준다.

```bash
node apps/mobile/scripts/design-canvas.mjs status
node apps/mobile/scripts/design-canvas.mjs build /Volumes/MapleDev/tmp/<세션 id>/canvas
```

`status` 는 올린 뒤 바뀐 페이지를 알린다. `build` 는 준 폴더 아래 `project/` 에 화면 캔버스의 같은 경로로 올릴 파일을 만든다.

| 경로 | 담는 것 |
|---|---|
| `<캔버스 화면 id>.dc.html` | 캔버스 화면 하나. 화면 묶음의 `CanvasBoard` 에 캔버스 화면 id 를 넘겨 끼운다 |
| `app/js/screens.js` · `screens.css` | 화면 판 전부와 그것이 쓰는 공용 부품의 묶음(전역 이름 `MapleAppScreens`)과, 앱 Tailwind 설정으로 컴파일한 CSS. CSS 가 Pretendard 를 싣는다 |
| `app/game-images/` | 화면이 그리는 보스 · 아이템 · 지역 그림 |
| `app/app-images/` | 화면이 그리는 앱 그림 가운데 묶음에 넣지 않는 것(스플래시 그림). `apps/mobile/assets/` 의 같은 경로에서 옮긴다 |

`<폴더>/canvas-index.json` 에는 캔버스 색인(`canvas.json`)에 넣을 페이지 · 캔버스 화면 · 차례가 있다.

1. `app/demo-images/` 의 데모 캐릭터 그림은 `build` 가 만들지 않는다. 앱 디자인 시스템의 `project/demo-images/` 에서 아티팩트 MCP 의
   `copy_file` 로 옮겨 온다. 대표 캐릭터 동작 시트의 칸 그림(`adele-look-<행동 · 표정 값>.png`)은 캔버스에만 있다. Figma 시트에 넣어 둔
   아델의 칸 그림(152 × 152)을 한 번 내려받아 올린 것이다. 앱의 칸은 넥슨이 동작마다 주는 그림인데 캔버스는 그 주소를 불러오지 못한다.
2. `project/` 의 파일을 아티팩트 MCP 의 `publish_files`(mode `patch`)로 올린다. 없어진 캔버스 화면은 `remove` 로 걷는다. mode
   `replace` 로 올리지 않는다. `build` 가 만들지 않는 데모 그림이 지워진다.
3. 마지막 호출에는 `project/canvas.json` 을 바로 전에 다시 읽어 `merge` 로 합친 것을 함께 올린다. `merge` 는 앱 페이지 · 캔버스 화면만
   `canvas-index.json` 의 값으로 바꾸고, 웹 것(`web-` 로 시작)과 `designSystems` 는 남긴다.
```bash
node apps/mobile/scripts/design-canvas.mjs merge <받은 canvas.json> /Volumes/MapleDev/tmp/<세션 id>/canvas/canvas-index.json <폴더>/project/canvas.json
```

4. 캔버스를 열어 바꾼 페이지의 캔버스 화면이 테마마다 그려지는지 본다.
5. 기록에 적는다. `Canvas` 와 정의가 있는 페이지의 항목에 지금 소스의 해시가 들어간다.

```bash
node apps/mobile/scripts/design-canvas.mjs record
```

- 화면 판은 `apps/mobile/design-system/screens/` 에 앱과 같은 경로 · 이름 · props 로 쓴다. 다시 그리는 규칙은 공용 부품의 브라우저 판과 같다.
  공용 부품은 `design-system/parts/` 의 브라우저 판을 쓰고, 다른 화면 판은 같은 경로의 화면 판을 쓴다.
- 화면 판은 스토어 · 쿼리 · 내비게이션을 읽지 않는다. 장면의 값은 props 로 받고, 앱에 없는 props(열린 창 · 고른 탭 · 지금 시각)는 화면
  판에만 있는 시작 상태 props 로 받는다. 누르는 처리는 아무 일도 하지 않는다.
- 페이지 정의는 `apps/mobile/design-system/canvas/<파일>.tsx` 다. 섹션마다 캔버스 화면 하나를 적고, 장면마다 화면 판을 데모 값으로 그린다.
  한 섹션에 그린 테마 수가 다른 장면이 섞여 있으면 테마 수마다 캔버스 화면을 나눈다. 캔버스 화면은 모든 테마 줄이 모든 장면을 그리는 표다.
  값은 Figma 화면에 그려 둔 그대로이고, 게임 데이터의 이름은 fixture 에서 읽는다. 시각을 읽는 부품은 장면의 시각(`design-system/clock.ts`)으로 그린다.
- 탭 화면은 `canvas/frame.tsx` 의 `TabScreen` 에 넣어 배경 그림과 하단 바를 단다. 스크롤한 장면은 `ScrollAt` 으로 굴린다. 굴린 거리는
  Figma 프레임에서 잰 값이다.
- 화면이 하단 바 위 층에 그리는 것(＋ 와 그 스크림)은 `TabScreen` 이 하단 바 뒤에 깐 상자로 내보낸다. 앱이 포털로 바 뒤에 그리기 때문이다.
  화면 안에 그리면 뒤에 그리는 바 아래에 깔린다. 상세 · 추가 시트처럼 하단 바까지 덮는 창은 `TabScreen` 의 `overlay` 로 그린다.
- 부품 섹션은 코드의 화면 전용 부품을 칸 하나씩 그린다. Figma 가 부품 안의 조각을 따로 그린 것은 그 조각을 담은 부품을 Figma 변형의 상태로
  그린다. 시트 안에서 뜨는 확인 창은 화면 판이 창만 따로 내보내 창 · 시트 섹션에 그린다.
- 캔버스 화면 하나는 가로 · 세로 8000px 까지다. 넘으면 열을 나누어 캔버스 화면 여럿으로 둔다.
- 창 목록 페이지 `App/Modal`(`canvas/modal.tsx`)은 열이 테마 여섯이고 줄이 창 · 시트인 캔버스 화면(`layers`)이다. 칸을 다시 적지 않고
  각 페이지 정의가 내보낸 창 칸(`MODAL_ITEMS`)을 놓는다. 창을 더하거나 고치면 그 페이지 정의의 칸을 고치고, 화면 장면에만 그린 창이면
  그 페이지 정의의 `MODAL_ITEMS` 에도 더한다. 세로 8000px 를 넘는 섹션은 줄을 나누어 캔버스 화면 여럿으로 둔다.
- 캔버스는 화면 묶음을 제가 싣는 React 18 로 그린다. 그래서 화면 판과 공용 부품의 브라우저 판은 React 18 에 있는 것만 쓰고, 함수 부품은
  `ref` 를 props 로 받지 않는다. React 18 은 함수 부품에 단 `ref` 를 넘기지 않아 그 ref 가 늘 비고, React 19 로 그리는 테스트와 디자인
  시스템 아티팩트에서는 드러나지 않는다. 받아야 하면 `probeRef` 처럼 다른 이름의 props 로 받는다.

### 웹 화면 캔버스 다시 올리기

웹 화면 코드(`apps/web/src/app/` 과 페이지가 그리는 `src/components/` 의 부품)를 바꾸면 그 페이지 정의를 맞추고 다시 올린다
([[ADR-086]] 결정 15). 웹 부품을 바꾸면 웹 디자인 시스템과 함께, 그 부품을 그리는 웹 페이지도 다시 올린다. 저장소 루트에서 돌린다.

```bash
node apps/web/scripts/design-canvas.mjs status
node apps/web/scripts/design-canvas.mjs build /Volumes/MapleDev/tmp/<세션 id>/canvas-web
```

| 경로 | 담는 것 |
|---|---|
| `web-<캔버스 화면 id>.dc.html` | 웹 캔버스 화면 하나. 웹 화면 묶음의 `CanvasBoard` 에 캔버스 화면 id 를 넘겨 끼운다 |
| `web/js/screens.js` · `screens.css` | 페이지 정의 전부와 그것이 그리는 웹 부품의 묶음(전역 이름 `MapleWebScreens`)과, 웹 빌드와 같은 Tailwind 설정으로 컴파일한 CSS. CSS 가 칸 상자의 라이트 · 다크와 Pretendard 가변 글꼴을 싣는다 |
| `app/game-images/` | 웹 칸이 그리는 보스 · 아이템 그림. 앱과 함께 쓰는 폴더라 앱에 없는 그림만 새로 올라간다 |

1. `web/demo-images/` 의 데모 캐릭터 그림은 `build` 가 만들지 않는다. 웹 디자인 시스템의 `project/demo-images/` 에서 아티팩트 MCP 의
   `copy_file` 로 옮겨 온다.
2. `project/` 의 파일을 아티팩트 MCP 의 `publish_files`(mode `patch`)로 올린다. 없어진 웹 캔버스 화면은 `remove` 로 걷는다. 앱의 파일은
   건드리지 않는다.
3. 마지막 호출에는 `project/canvas.json` 을 바로 전에 다시 읽어 `merge` 로 합친 것을 함께 올린다. `merge` 는 웹 페이지 · 캔버스 화면
   (`web-` 로 시작)만 바꾸고 앱 것과 `designSystems` 는 남긴다. 웹 페이지는 앱 페이지 뒤에 선다. 넷째 인자는 캔버스의 `list_files`
   결과를 담은 파일이다. `merge` 가 웹 파일을 올린 뒤의 캔버스 파일 수를 세어, 한도(512개)를 넘으면 합치지 않고 멈춘다.

```bash
node apps/web/scripts/design-canvas.mjs merge <받은 canvas.json> /Volumes/MapleDev/tmp/<세션 id>/canvas-web/canvas-index.json <폴더>/project/canvas.json <list_files 결과 파일>
```

4. 캔버스를 열어 바꾼 페이지의 캔버스 화면이 라이트 · 다크로 그려지는지 본다.
5. 기록에 적는다. 웹 기록의 `Canvas` 와 정의가 있는 페이지의 항목에 지금 소스의 해시가 들어간다.

```bash
node apps/web/scripts/design-canvas.mjs record
```

- 웹은 화면 판을 따로 두지 않는다. 페이지 정의 `apps/web/design-system/canvas/<파일>.tsx` 가 웹 부품에 데모 값을 넣어 장면을 짠다.
  배선 파일(`src/app/**/*-host.tsx`)이 스토어 · 쿼리에서 만드는 뷰 모델은 페이지 정의가 데모 값으로 만든다. 값은 Figma 화면에 그려 둔
  그대로이고, Figma 와 웹 코드가 다르면 웹 코드를 따른다.
- 페이지 장면은 `canvas/frame.tsx` 의 `WebPage` 에 넣어 상단 바 · 공지 줄 · 바닥글과 인벤토리 가방을 단다. 비로그인 장면(`signedIn={false}`)은
  웹 셸처럼 상단 바에 `로그인` 단추를 두고 가방을 띄우지 않는다. 창 · 잠금 · 토스트 · 팝오버가 뜬 장면은 화면 한 장(1440×1006)으로
  자르고, 창의 제목 · 설명 · 단추 글은 배선(`*-host.tsx`)에 적힌 그대로 옮긴다. 부품이 스토어 · 쿼리를 직접 읽으면 그 읽기를 배선으로
  옮겨 props 로 받게 하고, 지금은 `useNowMs` 로 읽는다. 창의 단계와 팝오버는 `Pressed` 가 장면을 그린 뒤 단추를 눌러 연다. 웹 화면 CSS 는 `dvh` 를 칸의
  화면 높이(1006)로 센다. 캔버스에는 창이 없어서
  `canvas-page` 상자가 본문 최소 높이를 걷고 내용 높이로 그린다. 칸 높이는 Figma 프레임 높이에서 시작해, 같은 묶음을 그린 칸의 내용
  높이로 맞춘다. 캔버스의 칸은 다른 도메인이라 브라우저 도구로 잴 수 없어서, `project/` 와 같은 폴더 모양으로 묶음 · CSS · 글꼴을 놓은
  localhost 페이지에 그려 잰다.
- 칸의 테마는 `light` · `dark` 이고, 칸 상자(`ThemeScope`)가 `data-theme` 을 단다. 웹 화면 CSS 가 웹 CSS 의 `:root` 와 다크 블록을 칸
  상자에도 걸어 둔다.
- 웹 화면 묶음도 캔버스의 React 18 로 그린다. 웹 부품의 함수 부품은 `ref` 를 props 로 받지 않는다.
- 페이지가 맡는 `src/app/` 의 파일과 폴더는 `canvas/pages.json` 의 `owns` 에, 모든 페이지를 감싸는 배선(레이아웃 · 상단 바 · 공지 줄 ·
  바닥글 · 광고)은 `frame` 에 적는다. 광고는 광고 단위 ID 가 없는 빌드처럼 그리지 않는다. 캔버스 묶음에는 광고 환경 변수가 없기 때문이다.
- 창 목록 `Web/Modal` 은 각 페이지 정의가 내보낸 창 칸(페이지의 `modals`)을 놓는다. 그래서 그린 페이지를 `pages.json` 의 `draws` 에
  적어, 그 페이지가 바뀌면 `Web/Modal` 도 다시 올리게 한다.

### 웹 디자인 시스템 다시 올리기

저장소 루트에서 돌린다. 폴더는 외장 SSD 의 임시 폴더로 준다.

```bash
node apps/web/scripts/design-system.mjs status
node apps/web/scripts/design-system.mjs build /Volumes/MapleDev/tmp/<세션 id>/design-web
```

`status` 는 올린 뒤 바뀐 항목을 알린다. `build` 는 준 폴더 아래 `project/` 에 웹 디자인 시스템의 같은 경로로 올릴 파일을 만든다.

| 경로 | 담는 것 |
|---|---|
| `tokens.json` · `fonts/` | 웹 토큰과 Pretendard 가변 글꼴 |
| `components/bundle.js` · `bundle.css` · `index.d.ts` | 웹 부품 전부의 묶음, `globals.css` 를 웹 빌드와 같은 Tailwind 설정으로 컴파일한 CSS, 부품의 props 타입 |
| `components/lib/react.js` · `react-dom.js` | 웹이 쓰는 React 19. 아티팩트가 기본으로 싣는 React 18 대신 쓴다 |
| `components/<부품>/preview.html` · `README.md` | 두 페이지 이상이 쓰는 부품의 미리보기 카드와 props 설명 |
| `game-images/` | 카드가 그리는 보스 · 아이템 그림. 운영 서버에서 받아 `<폴더>/game-images-cache/` 에 두고 다음에는 다시 받지 않는다 |

1. `project/` 의 파일을 아티팩트 MCP 의 `publish_files`(mode `patch`)로 올린다. 한 번에 256 개까지라 나눠 올린다. 지운 부품의
   카드는 `remove` 로 걷는다.
2. 마지막 호출에는 `project/design-system.json` 을 바로 전에 다시 읽어 `libraries` 를 `<폴더>/libraries.json` 의 값으로, `lastChange`
   를 고쳐 함께 올린다. 색인을 미리 읽어 두었다가 올리면 그사이 페이지에서 바뀐 것을 덮는다.
3. 아티팩트를 열어 바꾼 부품의 카드가 그려지는지 본다.
4. 기록에 적는다. 지금 소스의 해시가 모든 항목에 들어간다.

```bash
node apps/web/scripts/design-system.mjs record
```

- mode `replace` 로 올리지 않는다. 데모 캐릭터 그림(`project/demo-images/`)은 Figma 화면에서 한 번 옮겨 올린 것이라 `build` 가 만들지
  않는다.
- 카드는 `apps/web/design-system/previews/` 에 부품 파일과 같은 경로(`molecules/BossIcon.tsx`)로 쓰고 `cards` 를 내보낸다. 키는 그 파일이
  내보내는 부품 이름을 같은 차례로 쓰고, 카드마다 높이와 그리는 함수를 둔다. 넓은 부품은 그릴 폭(`width`)을 주면 줄여서 보인다.
- 카드의 값은 `apps/web/design-system/demo.ts` 의 데모 캐릭터 · 메이플 ID · 드롭 가격 · 보관함 아이템 · 파티 인원, `notices.ts` 의 운영
  공지, 테스트 fixture 로 시작한 게임 데이터 표에서 고른다([[ADR-086]] 결정 12). 셋에 없는 기록 값은 지어 넣지 않고 사용자에게 묻는다.
- 카드는 가져오는 모듈을 묶음과 함께 쓴다. 묶음이 카드가 가져오는 모듈을 `__modules` 로 내보내고 카드 문서는 거기서 꺼낸다. 그래서 카드는
  이름으로만 가져온다(`import { X } from …`). `default` · `* as` 로 가져오면 `build` 가 멈춘다([[ADR-086]] 결정 11).
- 묶음은 `process.env` 를 빈 값으로 묶는다. 넥슨 개발자 키 같은 빌드 값이 아티팩트에 실리지 않게 하기 위해서다.

### 기록 파일과 스크립트

| 파일 | 하는 일 |
|---|---|
| `apps/mobile/scripts/design-record.json` | 항목마다 그림의 자리와 맞춘 때의 소스 해시. `artifact` 는 앱 디자인 시스템 아티팩트의 slug, `canvas` 는 앱 화면 캔버스 아티팩트의 slug 이고, `screens` 는 캔버스 페이지마다의 해시다 |
| `apps/mobile/scripts/design-record.mjs` | 해시를 계산하고 기록을 고치는 스크립트 |
| `apps/mobile/scripts/__tests__/design-record.test.mjs` | 정책 테스트. 부품 폴더와 기록 항목이 일대일인지, 맞춘 항목의 해시가 지금 소스와 같은지 본다 |
| `apps/mobile/scripts/app-tokens.ts` · `design-tokens.mjs` | 앱 코드에서 앱 디자인 시스템의 `tokens.json` 과 글꼴 파일을 만든다. `.mjs` 가 `.ts` 를 esbuild 로 묶어 돌린다 |
| `apps/mobile/scripts/design-system.mjs` | 앱 디자인 시스템에 올릴 묶음 · CSS · React · 카드를 만들고, `Bundle` 과 아티팩트 부품 항목의 해시를 기록에 적는다 |
| `apps/mobile/design-system/` | 앱 부품의 브라우저 판(`parts/`) · 카드(`previews/`) · RN 모듈의 DOM 대체 파일(`shims/`) · 카드 틀 · RN 기본 배치의 DOM 상자(`native.tsx` · `native.css`) · 그림 도움(`image.tsx`) · 테마 훅(`theme.ts` · `theme-ids.ts`) · 그리는 기기(`device.ts`) · 데모 값(`demo.ts`) · 장면의 시각(`clock.ts`) · 게임 그림과 데모 상태 준비(`setup.ts`) |
| `apps/mobile/scripts/__tests__/design-system.test.mjs` | 정책 테스트. 부품 폴더마다 브라우저 판이 있고 앱과 같은 이름으로 내보내는지, 브라우저 판마다 카드가 있고 기록이 그 부품을 가리키는지, 카드가 그려지는지, 묶음이 아티팩트 한도 안인지 본다 |
| `apps/mobile/scripts/design-canvas.mjs` | 화면 캔버스에 올릴 캔버스 화면 · 화면 묶음 · CSS 를 만들고, `Canvas` 와 페이지 항목의 해시를 기록에 적는다 |
| `apps/mobile/design-system/screens/` · `canvas/` | 앱 화면의 화면 판과, 페이지 표(`pages.json`) · 페이지 정의 · 캔버스 화면의 배치(`layout.ts`) · 테마 상자(`ThemeScope.tsx`) · 장면 틀(`frame.tsx`) |
| `apps/mobile/scripts/__tests__/design-canvas.test.mjs` | 정책 테스트. `src/app/` 의 파일마다 맡은 페이지가 있는지, 화면 판이 앱과 같은 경로 · 이름인지, 장면마다 그려지는지, 캔버스 화면이 한도 안인지, 탭 화면이 ＋ 스크림을 하단 바 뒤에 그리는지, 테마 상자가 토큰과 같은 색을 다는지, 묶음이 RN 을 싣지 않는지 본다 |
| `apps/web/scripts/design-record.json` | 웹 디자인 시스템을 올린 때의 해시. 항목은 웹 토큰(`Tokens`) · 묶는 방법(`Bundle`) · 웹 부품 파일(`atoms/Button`)이다. `artifact` 는 웹 디자인 시스템 아티팩트의 slug, `canvas` 는 화면 캔버스의 slug 이고, `screens` 는 웹 캔버스 페이지마다의 해시다 |
| `apps/web/scripts/design-system.mjs` | 웹 디자인 시스템에 올릴 파일을 만들고, 해시를 계산하고 기록을 고치는 스크립트 |
| `apps/web/scripts/design-tokens.mjs` | 웹 코드에서 웹 디자인 시스템의 `tokens.json` 을 만든다. `design-system.mjs` 가 부른다 |
| `apps/web/scripts/__tests__/design-system.test.mjs` | 정책 테스트. 올린 뒤 바뀐 항목이 없는지, 공용 부품마다 카드가 있고 그려지는지, 묶음이 아티팩트 한도 안인지 본다 |
| `apps/web/scripts/design-canvas.mjs` | 화면 캔버스에 올릴 웹 캔버스 화면 · 웹 화면 묶음 · CSS 를 만들고, 색인을 합치고, 웹 기록의 `Canvas` 와 페이지 항목의 해시를 적는다 |
| `apps/web/design-system/canvas/` | 웹 페이지 표(`pages.json`) · 페이지 정의 · 캔버스 화면의 배치(`layout.ts`) · 테마 상자(`ThemeScope.tsx`) · 페이지 틀(`frame.tsx`) |
| `apps/web/scripts/__tests__/design-canvas.test.mjs` | 정책 테스트. `src/app/` 의 파일마다 맡은 페이지가 있는지, 올린 뒤 바뀐 웹 페이지가 없는지, 장면마다 그려지는지, 칸 상자가 웹 토큰과 같은 색을 다는지, 묶음이 React 를 싣지 않는지 본다 |

- 항목은 부품 폴더마다 하나(`atoms/Button`)이고, 토큰 세 파일은 `Foundations` 한 항목, 앱 디자인 시스템의 묶는 방법은 `Bundle` 한 항목이다.
- 항목은 그림의 자리로 `part` 하나를 가진다. 앱 디자인 시스템의 카드 이름, 곧 부품 폴더 이름이다(`atoms/Icon` 은 `Icon`). `Foundations` 는
  `part: tokens` 로 그 아티팩트의 `tokens.json` 을, `Bundle` 은 `part: bundle` 로 `components/bundle.js` 를 가리킨다. Figma 노드 id(`node`)를
  가리키는 항목은 테스트가 막는다. Figma 의 부품은 더 고치지 않기 때문이다.
- 해시는 폴더 안의 `.ts` · `.tsx`(`__tests__` 와 `*.test.*` 제외)를 파일 경로 순서로 읽고, 주석과 공백을 걷은 토큰으로 계산한다.
  글자 안의 공백(`className` 등)은 그대로 둔다. 화면에 보이는 값이기 때문이다. `job-themes.json` 은 값만 본다. 아티팩트 부품 항목은
  `apps/mobile/design-system/` 의 브라우저 판과 카드도 본다. `Bundle` 은 `scripts/design-system.mjs` · `tailwind.config.js` ·
  `global.css` 와 `design-system/` 바로 아래 파일(카드 틀 · 아이콘 목록 · DOM 상자와 그 CSS · 그림 도움 · 테마 훅 · 그리는 기기 · 데모 값 · 게임 그림과 데모 상태 준비) ·
  `shims/` 를 본다.
- `atoms/Icon` 의 해시에는 폴더 밖의 `packages/tokens/icon-paths.ts` 도, `atoms/Badge` 의 해시에는 `packages/tokens/difficulty-badge.ts` 도,
  `molecules/AuroraText` · `organisms/HologramSheen` · `organisms/ValuableDropMark` 의 해시에는 `packages/tokens/aurora.ts` 도,
  `molecules/TimeWheel` 의 해시에는 `packages/core/lib/time-wheel-values.ts` 도, `molecules/DonutRing` 의 해시에는 `packages/core/lib/donut-paths.ts` 도 든다.
  단풍잎 · 가방 · 카카오톡 · 수익 · 원 없는 물음표 그림의 좌표, 난이도 배지 색, 고가 드롭의 오로라 색, 시각 휠의 시 · 분 값, 도넛 조각의 경로가 웹과 함께
  쓰려고 그 파일에 있어서, 폴더만 보면 값을 고쳐도 해시가 그대로다. 폴더 밖 파일은 `design-record.mjs` 의
  `SHARED_FILES` 에 적는다.
- 웹 기록의 해시는 앱과 같은 방법(`scripts/design-hash.mjs`)으로 계산한다. 부품 파일 항목은 그 파일과 카드 파일을, `Tokens` 는 `globals.css` ·
  `tailwind.config.cjs` 와 `packages/tokens/` 의 파일을, `Bundle` 은 `design-system.mjs` · `design-tokens.mjs` 와 `apps/web/design-system/` 바로
  아래 파일(데모 값 · 카드 틀)을 본다. 웹 부품이 쓰는 글자 계단 · 아이콘 좌표 · 배지 색이 `packages/tokens/` 에 있어서 함께 본다.
- 화면 캔버스의 항목은 `screens` 에 페이지 이름마다 하나(`App/today`)와, 캔버스를 만드는 방법 `Canvas` 하나다. `canvas` 는 화면 캔버스의
  slug 다. 페이지 항목의 해시는 `pages.json` 에서 그 페이지가 맡거나(`owns`) 쓰는(`uses`) 앱 소스, `src/app/` 밖에서 읽는(`reads`) 파일, 같은
  경로의 화면 판, 페이지 정의와, 칸을 놓는 다른 페이지(`draws`)의 항목 해시를 본다. `Canvas` 는 `design-canvas.mjs` 와 `canvas/` 의 페이지 정의 밖 파일, `Bundle` 이 보는 파일, 공용 부품의 브라우저 판을 본다. 정의가
  없는 페이지는 `pending` 이다.
- 웹 기록의 `screens` 는 웹 페이지마다 하나(`Web/today`)와 웹 캔버스를 만드는 방법 `Canvas` 하나다. 페이지 항목의 해시는 페이지 정의와
  `owns` 의 `src/app/` 파일과, 그 둘에서 상대 경로 가져오기로 닿는 `src/components/` 파일을 본다. `Canvas` 는 웹 `design-canvas.mjs` ·
  `design-system.mjs` · `canvas/` 의 페이지 정의 밖 파일 · `design-system/` 바로 아래 파일 · 웹 토큰 파일과, `frame` 의 배선과 거기서 닿는
  부품을 본다.
- 기록 파일을 `apps/mobile/src/components/` 에 두지 않는다. 그 바로 아래에는 계층 디렉터리만 둔다(`layer-dependencies.test.ts`). 해시를 계산하는
  함수를 스크립트와 테스트가 함께 써야 해서 셋을 `scripts/` 에 모았다.

저장소 루트에서 돌린다.

```bash
node apps/mobile/scripts/design-record.mjs record atoms/Button Button
```

그림을 맞춘 뒤 앱 디자인 시스템의 부품 이름과 함께 적는다. 지금 소스의 해시가 들어간다.
새 부품도 그림을 그린 뒤 이것으로 더한다.

```bash
node apps/mobile/scripts/design-record.mjs remove molecules/OldPart
```

지운 부품을 기록에서 뺀다. 아티팩트에서 그 카드를 걷은 뒤에 돌린다.

```bash
node apps/mobile/scripts/design-record.mjs status
```

항목 수와, 빠진 · 남은 · 안 옮긴 · 해시가 어긋난 항목을 알린다.

## Claude 가 Figma MCP 로 할 수 없는 것

| 일 | 대신 |
|---|---|
| Pretendard 로 그리기 | Noto Sans KR 로 그린다 |
| 라이브러리 게시 | 사람이 Figma 화면에서 한다. 다른 파일에서 부품을 가져다 쓰지 않으므로 지금은 필요 없다 |
| 이름 붙은 버전 저장 | 어느 코드에 맞췄는지는 기록 파일이 말한다 |
| 블러 · 애니메이션 옮기기 | 정지한 모양만 그린다. 움직임은 아티팩트로 본다 |
