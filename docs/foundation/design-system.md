# 디자인 시스템

여러 화면이 함께 쓰는 부품과 화면 틀을 다룬다. 앱과 웹이 함께 따르는 규칙과 값은 앞쪽에 두고, 앱의 부품과 화면 틀은 `## 앱`, 웹의 것은
`## 웹` 에 나눠 적는다([[ADR-003]] 결정 11). 두 플랫폼은 그리는 라이브러리가 달라 부품 코드를 함께 쓰지 않고, 같은 모양을 각자 그린다.

## 디자인 작업 전에

**디자인을 고치거나 시안을 만들 때는 이 절을 먼저 읽는다.** 규칙이 문서에 없으면 화면마다 다른 값을 고르게 되고, 앱 전체를 다시 맞추는 일이 생긴다.

1. 아래 `디자인 원칙` 을 확인한다.
2. 글자는 [글자 체계](./design-system/typography.md) 의 역할표에서 고른다.
3. 부품은 `부품 목록` 에서 찾는다. 없으면 그 부품의 디자인부터 따로 정한다.
4. 시안이면 `시안` 절을 따른다. 시안은 아티팩트에 그린다. 디자인 시스템의 토큰과 부품, 화면 캔버스의 화면 그림을 고칠 때는 [디자인 아티팩트](./design-system/artifacts.md) 를 따른다.
5. 새 결정이 나면 코드보다 이 문서를 먼저 고친다.
6. 화면을 바꾸는 작업이면 파악 → 이슈 → 안 시안 → 확정 → ADR · 문서 → 테스트 → 구현 → 문서 재정리 → 리뷰 순서를 따른다([[ADR-188]] 결정 17). 앱과 웹을 함께 그리고 함께 고친다. 한쪽만 바꾸면 나머지 한쪽이 옛 모양으로 남는다.

| 규칙 문서 | 다루는 것 |
|---|---|
| [design-system/typography.md](./design-system/typography.md) | 글자 크기 · 두께 · 역할표 |
| [design-system/artifacts.md](./design-system/artifacts.md) | 디자인 시스템 · 화면 캔버스 아티팩트 · 창 목록 · Figma 파일 · 구현한 시안 옮기기 · 코드와 맞추기 · 앱 토큰 다시 올리기 · 앱 디자인 시스템 다시 올리기 · 앱 화면 캔버스 다시 올리기 · 웹 화면 캔버스 다시 올리기 · 웹 디자인 시스템 다시 올리기 |

색 · 간격 · 모서리 같은 규칙도 정리되는 대로 `design-system/` 아래에 같은 형식으로 더한다. 역할별로 고르는 표를 두고, 지키는 테스트를 함께 적는다.

## 디자인 원칙

모두 사용자가 지정한 원칙이다.

- **테두리와 구분선을 쓰지 않는다.** 면은 바탕색 차이 · 간격 · 그림자로 가른다. 난이도 배지는 예외다.
- **글자 겹침 · 말줄임 · 줄바꿈을 최대한 피한다.** 피할 수 없으면 배치를 바꾸거나 줄을 나눈다.
- **앱에 있는 부품으로만 만든다.** 새 부품이 필요하면 그 부품의 디자인부터 따로 정한다.
- **시킨 것만 넣는다.** 요청에 없는 숫자 · 장식 · 그림자 · 보조 정보를 더하지 않는다. 넣고 싶으면 먼저 묻는다.
- **폭을 같게 맞추면 가장 긴 내용에 맞춘 폭이다.** 넉넉한 고정값을 박지 않는다.
- **기능을 알려 주는 아이콘을 장식으로 바꾸지 않는다.** 새로고침 아이콘처럼 모양이 기능을 설명하는 것은 그대로 둔다.
- **난이도 배지는 정식 디자인이다.** `Badge` 의 값을 그대로 쓰고 배치만 바꾼다.
- **수입은 빨강 `rise-ink`, 지출은 파랑 `fall-ink` 다.** 진하기로 순위를 나타내는 한 색 표현도 그대로 둔다.
- **게임 연출의 색은 `apps/mobile/src/assets/` 의 그림을 분석해 뽑는다.** 웹에서 찾지 않는다.
- **누르는 동안 흐려지게 하지 않는다.** 카드 · 버튼 · 글자 링크 · 입력 칸 모두 같다. 아래 `누름 표시` 절에 있다.

옛 디자인을 따라 할 필요는 없다. 새 안이 낫다고 보면 옛 디자인을 바꾼다. 다만 `CharacterRail` 은 기존 모양을 그대로 쓴다.

## 왜 이렇게 만들었는가

다음 ADR 에 있다.

| ADR | 다루는 것 |
|---|---|
| [[ADR-060]] | 계층 규칙 · 기본 부품(버튼 · 배지 · 아이콘 · 세그먼트 · 스위치) · NativeWind 등록 |
| [[ADR-061]] | 빈 상태 · 로딩 · 실패 · 갱신 시각 줄 · 반복 모션 |
| [[ADR-062]] | 바텀시트 · 입력 카드 · 숫자 판 · 모달 · 팝오버 · 펼치는 ＋ |
| [[ADR-063]] | 화면 스크롤 셸 · 헤더 · 안전영역 · 글꼴과 글자 크기 · 화면 배율 |
| [[ADR-064]] | 당겨서 새로고침 · 갱신 진행률 |
| [[ADR-086]] | 앱 · 웹 디자인 시스템과 화면 캔버스 아티팩트. 코드가 원본이고 아티팩트는 사본이다. 웹까지 넓히고 글자 · 크기는 플랫폼마다 따로 둔다 |
| [[ADR-150]] | 모든 페이지의 FAQ |
| [[ADR-250]] | 누름 표시. 누르는 동안 흐려지지 않는다 |
| [[ADR-191]] | 화면 크기 구간 · 오른쪽 레일 화면 · 태블릿은 웹의 중간 · 넓은 폭 배치 |
| [[ADR-307]] | 웹의 기술(Next.js · Tailwind CSS v4 · Pretendard) · 주소 · 테마 |
| [[ADR-335]] | 웹 화면 디자인의 공통 규칙. 페이지 틀 · 상단 바 · footer · 모달 · 팝오버 · 커서. 페이지마다 정한 것은 페이지마다의 웹 ADR 이고, 목록은 이 ADR 의 배경에 있다 |

색 토큰과 테마 배경은 [[ADR-054]] · [[ADR-055]], 하단바와 화면 전환은 [[ADR-059]] 에 있다.

## 함께 쓰는 값

앱과 웹이 같은 값을 써야 하는 것은 `packages/tokens` 에 둔다. 한쪽에만 적으면 그쪽만 고쳐져 두 화면이 갈린다. 화면 색은 앱(직업 테마)과
웹(라이트 · 다크)이 따로라 여기 없다([[ADR-086]] 결정 6). 보스 난이도 배지 색 · 고가 드롭의 오로라 색 · 고가 드롭 연출의 배경색만 테마와 상관없는 색이라 여기 둔다.

| 파일 | 하는 일 |
|---|---|
| `packages/tokens/typography.cjs` | 글자 크기 · 줄 높이 · 굵기 표. 앱은 `apps/mobile/tailwind.config.js`, 웹은 `apps/web/tailwind.config.cjs` 가 Tailwind 의 글자 계단으로 읽는다. 어떤 역할에 어떤 값을 쓰는지는 [글자 체계](./design-system/typography.md) 에 있다 |
| `packages/tokens/icon-paths.ts` | lucide 에 없는 그림 아이콘 여섯(단풍잎 · 배낭 · 카카오톡 · 수익 · 원 없는 물음표 · 튜토리얼의 손가락)의 좌표. 앱의 `MapleLeaf` · `BackpackIcon` · `KakaoTalkIcon` · `ProfitIcon` · `QuestionMarkIcon` 과 웹의 `components/atoms/icons.tsx` 가 같은 좌표로 그린다. 손가락은 앱 `TutorialLayer` 와 웹 `TutorialScene` 이 그린다 |
| `packages/tokens/clear-mark.ts` | 앱 스케줄러 타일의 `CLEAR` 글자 패스와 색. Kalam 700 에서 `apps/mobile/scripts/make-clear-mark.py` 로 만든다([[ADR-580]] 결정 7) |
| `packages/tokens/splash-leaf.ts` · `splash-wordmark.ts` | 스플래시의 잎 경로와 `메이플 루틴` 글자 패스. 앱의 스플래시 · 로그인 화면과 웹 로그인 창의 이름 묶음(`NameLockup`)이 같은 그림을 그리고, 웹 로고(`BrandLogo`)도 같은 글자를 그린다 |
| `packages/tokens/difficulty-badge.ts` | 보스 난이도 배지(이지 · 노멀 · 하드 · 카오스 · 익스트림)의 칠 · 테두리 · 글자 · 글자 그림자 색. 앱의 `Badge` 와 웹의 `DifficultyBadge` 가 같은 값으로 그린다. 테마와 상관없이 같은 색이다 |
| `packages/tokens/aurora.ts` | 고가 드롭의 오로라 색(`AURORA`) · 오로라 글자 그라디언트(`AURORA_TEXT`) · 홀로그램 금속 띠 색(`HOLO_METAL`). 앱과 웹의 `HologramSheen` · `ValuableDropMark` · `AuroraText` 가 같은 값으로 그린다. 고가라는 뜻이 테마마다 다른 색이 되면 안 되어 테마와 상관없다 |
| `packages/tokens/drop-effect.ts` | 고가 드롭 연출의 배경(바탕색과 아래 청록 · 위 보라 타원 두 겹, `DROP_EFFECT_BACKDROP`)과 가운데 아이템의 자리 · 크기 · 빛기둥 바닥까지의 거리(`DROP_EFFECT_ITEM`). 앱과 웹의 `DropEffectOverlay` 가 같은 값으로 그린다([[ADR-092]] 결정 8) |
| `packages/tokens/quest-color.ts` | 남은 스케줄 퀘스트 이름표의 바탕색과 글자색(`questColorsOf`). 지역 아이콘의 색에 맞춘 값이라 직업 테마를 따르지 않고 라이트 · 다크만 가른다. 앱의 `ScheduleChecklist` 와 웹의 `RemainingScheduleWidget` 이 같은 값으로 그린다([[ADR-058]] 결정 19) |
| `packages/tokens/portrait-metrics.ts` · `portrait-arc.ts` | 캐릭터 초상화의 칸 · 얼굴 · 링 · 글자 치수(`PORTRAIT_RAIL` · `PORTRAIT_COMPACT` · `PORTRAIT_HEADER`)와 링 · 글자 호 계산. 앱의 `CharacterPortrait` 와 웹의 `CharacterRail` 이 같은 칸을 그린다([[ADR-031]] 결정 4 · [[ADR-335]] 결정 38) |

## 시안

시안을 만들 때 지키는 것이다(사용자 지정).

- **시안은 이슈마다 아티팩트 디자인 캔버스를 만들어 그린다**([[ADR-188]] 결정 17). 안이 여럿이면 처음부터 나란히 그려 고르게 하고, 안마다 지금 화면에서 무엇이 어떻게 바뀌는지는 채팅에 부품 이름 · 자리 · 크기 · 문구로 적는다. 아래 규칙은 캔버스의 모든 안에 지킨다.
- **지금 화면부터 베껴 놓는다.** 지금 화면 그림은 [화면 캔버스](https://claude.ai/artifact/DU3JEGkAL22emoSUYnK1cu) 의 화면 페이지(`App/<화면>` · `Web/<화면>`)에, 공용 부품의 그림은 앱 · 웹 디자인 시스템 아티팩트에 있다. 그것을 읽고 지금 모양을 캔버스에 먼저 놓은 뒤 바꾼다. 지금 모양을 모르고 그리면 버튼 모양 · 위치 · 문구 · 색이 실제와 다른 안이 나온다.
- **고르면 고르지 않은 안을 지운다.** 남아 있으면 다음 작업이 그것을 지금 디자인으로 읽는다. 구현하기 전의 ⚪ ADR 에는 캔버스 링크를 적어 구현하는 쪽이 찾게 한다.
- **구현하면 디자인 시스템과 화면 캔버스를 고른 모양으로 다시 올리고 이슈 캔버스를 지운다.** ADR 에 적은 이슈 캔버스 링크도 함께 걷는다. 이슈 캔버스가 남으면 어느 것이 지금 화면인지 헷갈리고, 지운 캔버스의 링크는 끊긴다. 올리는 법은 [디자인 아티팩트](./design-system/artifacts.md) 에 있다.

- **앱 부품을 베껴 그린다.** `apps/mobile/src/components/` 의 실제 부품과 `apps/mobile/src/assets/` 의 그림을 먼저 확인하고 그린다.
- **글자는 Pretendard 로 그린다.** 크기와 두께는 [글자 체계](./design-system/typography.md) 의 값을 쓴다.
- **시안은 변형이다.** 이미 정한 방식은 고정하고 모양만 여러 가지로 그린다. 방식을 새로 늘어놓지 않는다.
- **말한 것만 바꾼다.** 색 체계처럼 짚지 않은 요소는 그대로 둔다. 결과가 어색해 보여도 고치지 말고 말로 짚는다.
- **디자인 원칙과 역할표에는 말이 없어도 맞춘다.** 기존 디자인이 `디자인 원칙` 에 어긋나면 그대로 베끼지 않고 고쳐 그린다. 글자는 크기부터 고르지 않고 그 글자의 역할을 찾아 표의 값을 쓴다. 어긋난 모양을 그대로 그리면 고를 안이 전부 정책 밖이 되기 때문이다.
- **새 안을 물으면 기존 안에 더한다.** 지우는 것은 버리라는 말이 있을 때만이다.

웹 시안은 라이트 · 다크 둘을 나란히 놓는다. 모바일 폭은 본문만 앱의 폰 배치를 쓰고, 메뉴는 머리 오른쪽 끝의 ≡ 로 여는 오른쪽 서랍,
시트는 가운데 창으로 그린다([[ADR-335]] 결정 1 · 37, 사용자 지정). 넓은 화면은 앱의 단계 · 부품 · 동작을 그대로 둔 채 배치만 넓은 폭에
맞게 다시 놓는다. 웹은 앱의 직업 테마를 쓰지 않는다. 디자인 원칙(테두리 없음 등)과
앱 부품의 모양(세그먼트 · 버튼 · 스테퍼 등)은 웹에도 그대로 쓴다([[ADR-086]] 결정 6, 사용자 지정). 아래 테마 이야기는 앱 시안의 것이다.

앱 시안은 앱의 테마를 전부 함께 보여 준다. 같은 틀을 여섯 번 놓고 틀마다 테마 하나의 색을 넣는다. 지금은 `apps/mobile/src/data/job-themes.json` 의
여섯(머쉬맘 · 혼테일 · 레테 · 렌 · 엔젤릭버스터 · 검은마법사)이다. 테마가 늘면 시안에도 더한다.

테마마다 라이트 · 다크와 색이 달라서, 한 테마에서 괜찮던 대비가 다른 테마에서 깨질 수 있다.
고르기 전에 그것을 보이려고 전부 놓는다. 색은 추정하지 않고 `job-themes.json` 의 토큰 값을 그대로 쓴다.

배경 그림이 있는 테마(혼테일 · 검은마법사)는 그 그림을 깔고 그 위에 시안을 놓는다. 그림은
`apps/mobile/src/assets/themes/` 의 파일을 그대로 쓴다. 카드와 글자는 앱에서 그림 위에 보이므로, 색만 놓고
보면 그림 위에서의 대비를 확인할 수 없다.

앱 화면의 머리는 갱신 시각이 없어도 `DataFreshness` 의 줄(16)을 비워 둔 채 그린다. 앱은 값이 없어도 그 줄을 빈 채로 그려서, 줄을 빼면
시안의 머리가 앱보다 16 짧아지고 아래 내용이 모두 16 위로 올라간다.

데모 캐릭터 그림의 방향은 넥슨 그림과 견주어 읽는다. 넥슨 그림은 캐릭터가 왼쪽을 보고, 데모 얼굴 그림 `face_*` 도 같다. 데모 전신
그림 `figure_*` 은 넥슨 그림을 좌우로 뒤집어 둔 그림이라 오른쪽을 본다. 그래서 코드가 넥슨 그림을 뒤집는 화면(today 대표 캐릭터)은
`figure_*` 을 그대로 놓고, 뒤집지 않는 화면(통계 단상)은 시안에서 뒤집어 놓는다. 시안이 `figure_*` 을 뒤집은 것을 보고 코드에서도
뒤집으면 시안과 반대 방향이 된다. 통계 단상이 그렇게 구현된 적이 있다(#1369).

낮은 화면에서 어떻게 보이는지 다루는 시안이면 아래 세 기기를 함께 그린다(사용자 지정). 셋 다 키보드가
올라오면 남는 높이가 작아서, 큰 화면에서 들어가던 것이 여기서 넘친다.

| 기기 | 화면 | 앱이 쓰는 크기 | 키보드 높이(한글 · 영문 / 숫자 패드) |
|---|---|---|---|
| 갤럭시 Z 폴드8 | 외부 화면 1248×1972 · 428ppi | 약 447×706dp. 화면 배율을 실제 밀도로 다시 계산한 값이다 | 아직 모른다(#759) |
| 아이폰 듀오 | 외부 화면 1398×2034 · 460ppi | 466×678pt(@3x) | 304.7 / 269.7pt |
| 아이폰 SE 2 | 750×1334 | 375×667pt | 260.5 / 235.5pt |

키보드 높이는 iOS 시뮬레이터(SE 2 는 27.0, 듀오는 27.1)에서 잰 값이다. 키보드 윗변부터 화면 바닥까지이고, 추천 단어 줄이 들어 있다.
듀오 외부 화면에는 위쪽 상태바가 없고, 오른쪽에 폭 약 84pt 의 세로 레일(시계 · 버튼)이 있다. 그래서 Safari 의 웹 화면 폭은 382 다.
네이티브 앱에는 창을 466×678 그대로 주고, 레일은 오른쪽 안전영역 84 로 넘긴다. 위쪽 안전영역은 0, 아래쪽은 34 다(iOS 27.1 시뮬레이터, 2026-11-10).
시계와 와이파이 표시는 레일 위쪽(x 398 ~ 438, y 87 ~ 151)에서 앱 화면 위에 그려진다.

## 앱

### 계층

| 디렉터리 | 들어가는 것 |
|---|---|
| `components/atoms/` | 상태가 없고 도메인을 모르는 부품. `atoms/index.ts` 배럴로 내보낸다 |
| `components/molecules/` | atoms 만 조합하는 부품. 다른 molecule 을 쓰지 않는다 |
| `components/organisms/` | 다른 molecule 을 조합하거나 열고 닫기 · 선택 · 애니메이션을 관리하는 부품 |
| `components/templates/` | 화면 셸(스크롤 · 헤더 · 배경) |

위 계층은 아래 계층만 가져다 쓴다. `components/__tests__/layer-dependencies.test.ts` 가 검사한다.

### 부품 목록

#### atoms

| 부품 | 하는 일 |
|---|---|
| `Text` · `TextInput` | 글자와 입력 칸. 글꼴, 앱 글자 크기 배수, 입력 칸의 기본 상자를 채운다. 고정 칸의 글자는 `maxScale` 로 배수를 제한한다. 입력 칸에 `maxBytes` 를 주면 그 바이트를 넘는 입력을 칸에서 되돌린다. `react-native` 의 `Text` · `TextInput` 은 이 둘만 가져온다 |
| `PressableCell` · `CellButton` | 칸 상자 전체를 누르는 자리로 만드는 누르개와 그 안의 값 누르개. 상자를 누르면 안의 `CellButton` 을 누른 것과 같고, `onPress` 를 준 상자는 그것을 부른다(입력 칸에 초점 주기). 상자는 스크린 리더에 안 읽힌다([[ADR-060]] 결정 22) |
| `Button` | 외형만 갖는 버튼. 변형은 `primary` · `text` · `soft` · `dangerText`, 크기는 `sm` · `md`(기본). `busy` 면 라벨을 가리고 스피너를 겹친다. 옅은 테마 바탕의 버튼은 `soft` 하나이고 글자는 테마색이다. 본문색 글자를 얹지 않는다([[ADR-060]] 결정 4) |
| `Badge` | 상태 · 난이도 배지. 크기는 `xs` · `sm` · `md`, 아이콘을 받는다. 시세 등락은 `rise`(빨강) · `fall`(파랑) · `muted`(같음) |
| `Card` | 카드 껍데기(반경 14 · 표면색). 테두리는 없다([[ADR-060]] 결정 16) |
| `IconBadge` | 옅은 원 안에 아이콘 하나를 둔 배지. 지름 32 · 40 · 48 · 64, 아이콘은 지름의 절반 · 선 1.75. 대기 중이면 스피너, 빈 상태는 단풍잎([[ADR-060]] 결정 20) |
| `HeaderButton` | 화면 머리의 뒤로 · 설정 원(지름 36, 누르는 자리는 원 밖까지 44). iOS 26 이상은 하단바와 같은 유리, 그 밖은 하단바와 같은 판에 그림자. 뒤로 기호는 iOS 가 SF Symbols `chevron.backward`, 안드로이드가 lucide `chevron-left` 이고, 설정은 두 플랫폼 모두 앱 톱니(`GearIcon`)다. 누르면 `tapFeedback()` 을 내고, 누르는 동안 유리는 시스템 반응으로 부풀고, 판은 1.07 배(하단바 ← 원의 절반)로 커지며 누름 바탕이 깔린다([[ADR-060]] 결정 21) |
| `CheckBox` | 체크박스 네모. 꺼진 상자는 글자색 14% 로 채운다. 그림 카드(`IllustratedCard`) 위에서는 `onMedia` 로 카드 글자색을 쓴다. 그림 카드는 라이트 테마에서도 바탕이 어두워 화면 글자색으로 채우면 꺼진 상자가 묻힌다 |
| `Switch` | 스위치. 크기 `sm` · `lg`. iOS 는 시스템 스위치를 줄여 쓴다 |
| `ProgressBar` | 결정형 진행률 바. 두께 기본(`h-1.5`) · `thin`(`h-1`) |
| `ProgressRing` | 진행률 링. 캐릭터 초상화가 쓴다([[ADR-031]]) |
| `Skeleton` | 결과가 들어올 곳과 같은 크기의 회색 펄스 상자 |
| `DiskCachedImage` | 주소로 받는 그림. `expo-image` 의 디스크 캐시에 남기고, 못 받으면 3초 뒤에 한 번 · 그 뒤로는 앱이 포그라운드로 돌아올 때 다시 받는다. 넥슨 캐릭터 그림을 그리는 곳이 쓴다([[ADR-463]] 결정 16) |
| `Spinner` | 트랙 있는 링 하나. 크기만 쓰는 곳마다 다르고(버튼 안 16 · 모달 18~20 · 영역과 화면 24 · 32), 버튼 안에서는 트랙도 라벨 색의 30% 다([[ADR-061]] 결정 13) |
| `AnimatedNumber` | 값이 바뀌면 목표까지 굴러가는 숫자 |
| `DoneShade` | 그림을 검정 42% 로 덮고 가운데에 흰 체크를 놓는 층. 감싸는 상자가 모서리를 자른다. today 의 끝낸 보스 · 퀘스트와 보스 고르기의 고른 타일이 쓴다([[ADR-058]] 결정 19 · [[ADR-051]] 결정 8) |
| `Icon` | 커스텀 아이콘(`ProfitIcon` · `GearIcon` · `MapleLeaf` · `BackpackIcon` · `QuestionMarkIcon`)과 lucide 아이콘 등록(`lucide.ts`). `KakaoTalkIcon` 은 카카오 공식 파일 그대로라 색을 받지 않는다. 상표 변형이 금지돼서다([[ADR-052]] 결정 9) |

#### molecules

| 부품 | 하는 일 |
|---|---|
| `EmptyState` | 빈 상태. 크기 `page` · `inline` |
| `LoadingState` | 목록이나 카드가 들어올 곳의 대기 카드 |
| `ErrorState` · `StaleBanner` | 실패 상태 · 낡은 목록 위의 실패 배너 |
| `InfoStrip` | 화면 머리글 아래의 안내 띠(결산 · 넥슨 점검 · 직접 완료). 아이콘 · 두 줄 문구 · 닫기, 색 묶음은 `settlement` · `primary`([[ADR-061]] 결정 14) |
| `DataFreshness` | 제목 아래 `hh:mm:ss 기준` 줄. 하루 한 번 나오는 값은 시각 대신 값의 날짜(`11/14 기준`)를 적는다 |
| `UnavailableBadge` | 값 대신 보이는 `조회 불가` 알약 |
| `Segment` | 테두리 없는 세그먼트(크기 `sm` 26 · `md` 28 · 화면 헤더 탭 `lg` 32. 스케줄러 그룹의 머리 탭은 `md`). `fill` 이면 조각이 트랙 폭을 똑같이 나눈다 |
| `Fab` · `FabAnchor` · `FabCountBadge` | 떠 있는 ＋ 의 원(지름 56 · `bg-primary` · 바깥 뷰의 그림자 · 누를 때 촉각) · 홀로 뜨는 ＋ 의 위치 상자(`stacked` 면 ＋ 바로 위) · 원 오른쪽 위의 빨간 건수 배지(9 를 넘으면 `9+`). 하단바 위 슬롯은 부르는 쪽이 감싼다([[ADR-062]] 결정 18) |
| `Popover` | `PopoverLayer` · `AnchoredPopover` · 상자 네 변 어디에나 붙는 꼬리 `PopoverCaret`([[ADR-062]] 결정 9) |
| `ModalHeader` | 가운데 모달의 머리 줄. 왼쪽 40 원 배지 옆에 제목 · 설명([[ADR-062]] 결정 8) |
| `InsetRow` | 가운데 모달의 `card-inset` 칸 한 줄. 앞 표시 · 이름 · 값([[ADR-062]] 결정 8) |
| `InsetNote` | 가운데 모달의 `card-inset` 칸에 든 설명 문단. `text-xs` 흐린 색([[ADR-017]] 결정 8) |
| `NumberPad` | 짧은 화면에서 숫자 칸이 쓰는 앱 판 |
| `AmountFigure` | 시트의 큰 숫자. 칠 수 없다 |
| `MemoField` | 시트의 메모 칸. 비어 있으면 `메모 추가` 칸, 적으면 `메모` 라벨 아래 본문 전체. 누르면 부르는 쪽이 여러 줄 입력 카드를 연다([[ADR-051]] 결정 14 · [[ADR-048]] 결정 19). `onPress` 가 없으면 누를 수 없는 읽기 전용이다([[ADR-228]] 결정 7) |
| `SearchField` | 목록을 좁히는 입력 칸. 돋보기와 한 줄 입력이 선 `card-inset` 칸이고, 칸 카드 안 칸과 높이 · 바탕이 같다([[ADR-228]] 결정 9) |
| `BackButton` | 화면 머리의 뒤로. `HeaderButton` 의 뒤로 원에 이름 `뒤로` 를 붙인 것이고, 크기는 하나다([[ADR-060]] 결정 21) |
| `CalendarGrid` · `DateSelect` · `TimeWheel` | 달력 격자 · 날짜 선택 버튼 · 시각 휠. `DateSelect` 의 `readOnly` 는 화살표를 빼고 누르지 못하게 한 바꿀 수 없는 날짜다([[ADR-228]] 결정 9) |
| `PartyShareSummary` | 분배 요약 줄([[ADR-038]]) |
| `Stepper` | `−` · 숫자 · `+` 고르개. 크기 `sm` · `md`. 색은 세그먼트와 같아 어디에 놓여도 같다([[ADR-060]] 결정 14). 값이 바뀌면 `selectionFeedback()` 햅틱을 낸다([[ADR-059]] 결정 10) |
| `BossPortrait` · `CharacterAvatar` · `UnknownCharacterFace` | 보스 얼굴 · 캐릭터 얼굴 원. 링을 두른 초상화(캐릭터 레일 · 보스 수입 카드 머리) 말고는 머리를 원 밖으로 그린다(오버 프레임, [[ADR-219]] 결정 12 · 13). `UnknownCharacterFace` 는 그림을 모르는 캐릭터의 얼굴이다. 남색 원에 흰 실루엣이다 |
| `CharacterName` | 폭이 정해진 칸에 적는 캐릭터 이름. 칸을 넘으면 기기에서 잰 폭으로 두 줄로 나눈다. 회차의 캐릭터 칸과 `CharacterGroupLabel` 이 쓴다([[ADR-051]] 결정 16) |
| `GroupHeader` | 목록 묶음 위의 제목 줄. 묶음 이름(`text-xs font-bold`), 6 띄운 흐린 수(`text-xs`), 줄 오른쪽 끝에 붙일 것(시즌 배지). 수가 없으면 이름만 선다. 컨텐츠 · 보스 스케줄러와 두 관리 화면이 쓴다([[ADR-035]] 결정 2) |
| `DonutRing` | 비중 도넛. 조각 사이 틈 · 둥근 모서리, 조각이 없으면 회색 링. 조각 경로는 웹 도넛과 같은 core `lib/donut-paths.ts` 이고, 조각 색은 `donut-steps.ts` 가 테마 `primary` 로 만드는 다섯 단계([[ADR-074]] 결정 6) |
| `SparkLine` | 눈금 없는 작은 꺾은선과 옅은 채움 · 끝 점. 값이 둘 미만이면 가운데 평평한 선. MASPI 카드 · 시세 줄 · today 위젯([[ADR-071]] 결정 13) |
| `DifficultyExpander` | 난이도를 고르는 곳 모두가 쓰는 고르개. 고른 난이도 배지가 펼쳐져 모든 난이도가 된다. 오른쪽 끝에 붙으면 `align="end"` 로 왼쪽으로 펼치고 화살표도 왼쪽에 선다. 펼친 줄 뒤에 바탕을 깔지 않는다([[ADR-074]] 결정 8, [[ADR-093]] 결정 2 · 3) |
| `FadedIllustration` · `IllustratedCard` | 카드 안 일러스트와 베일 · 그림을 까는 카드 껍데기. 카드 안 글자의 색 기준을 그림 위 색(`media-*`)으로 바꾼다 |
| `MvpGradeGrid` · `MvpPlate` | MVP 등급 고르기 · 등급 명패([[ADR-050]]) |
| `NexonLoginButton` | 넥슨 로그인 버튼([[ADR-025]]) |
| `ApiKeyLoginButton` | 넥슨 로그인 입구가 꺼졌을 때 넥슨 버튼 자리에 서는 `API 키로 로그인`. 넥슨 버튼과 같은 비율 · 모서리 6 · 열쇠 아이콘에 테마 `primary` 바탕이다([[ADR-025]] 결정 9) |
| `AuroraText` | 오로라 그라디언트 글자([[ADR-092]]) |
| `PeriodStepper` | 기간 이동 줄. 다섯 화면이 함께 쓴다([[ADR-092]] 결정 10). 태블릿에서는 폭 400 에서 멈춘다([[ADR-191]] 결정 1) |

#### organisms

| 부품 | 하는 일 |
|---|---|
| `BottomSheet` · `SheetActionButton` | 바텀시트 껍데기. 상단 시트를 뒤집은 떠 있는 모양이고, 다크에서 안쪽 표면을 한 칸 올린다. `SheetActionButton` 은 바닥 줄의 주 버튼이고, 시트 아래 곡률에 맞춘 알약이다. `busy` 면 글자를 가리고 스피너를 겹친다 |
| `TopSheet` | 위에서 내려오는 떠 있는 시트. 끌면 늘어났다 돌아오고, 치는 칸을 직접 품는다([[ADR-062]] 결정 15) |
| `InputCard` | 키보드 위에 뜨는 입력 카드. `InputCardHost` 는 앱 셸에 한 번만 둔다. 패널은 `ModalSurface` 이고, 값 칸은 `card-inset` 바탕에 커서가 보일 때만 테마색 그림자가 번진다([[ADR-062]] 결정 17). `unitKey` 를 넘기면 금액 단위 세그먼트(`기본` · `만` · `억`)가 선다([[ADR-082]] 결정 13). `multiline` 이면 세 줄로 열려 네 줄까지 자라는 글자 칸이다([[ADR-091]] 결정 14). `suggestions` 를 넘기면 값 칸과 버튼 줄 사이에 높이가 정해진 아이템 목록(세 줄 반)이 서고, `pickOnly` 면 목록의 이름만 받는다([[ADR-209]] 결정 9). `pickOnly` 가 아니고 맞는 아이템이 없으면 `‘친 글자’ 직접 입력` 한 줄이 서고 누르면 `입력` 과 같다([[ADR-048]] 결정 18). 숫자 칸에 `min` 을 넘기면 그보다 적은 값에서 `입력` 이 안 눌린다([[ADR-049]] 결정 17) |
| `BossPicker` | 보스 고르기의 본문 · 선택 줄 · 난이도 팝오버. 파티 스케줄과 주간 보스 수입 계산기가 쓴다([[ADR-051]] 결정 13) |
| `Modal` · `NoticeModal` | 가운데 모달(테두리 없는 패널 `Modal.Card` · 껍데기 `ModalSurface`) · 알림 모달 틀([[ADR-062]] 결정 8). `NoticeModal` 은 `icon` 을 비우면 배지 없이 제목만 선다. 아래 칸이 무엇을 다루는지 보여 주는 확인(인벤토리 삭제)이 쓴다([[ADR-209]] 결정 11). 닫을 수 있는 모달은 모두 오른쪽 위 닫기 X 를 둔다. `NoticeModal` 은 `onClose` 를 받으면 X 를 세우고, 잠금은 `onClose` 를 넘기지 않는다. 물러나기만 하는 길(`나중에` · `취소`)은 글자 버튼이 아니라 이 X 다 |
| `LoadingModal` · `TaskProgressModal` · `TaskResumeModal` | 불러오는 중 모달 · 오래 걸리는 작업 진행률 · 이어서 하기([[ADR-023]]) |
| `CalendarPopover` · `TimePopover` | 날짜 · 시각 팝오버. 달력의 `확인` 이 저장이면 `busy` 로 스피너를 그리고 받은 뒤에 닫는다 |
| `SelectField` · `AccountSelect` · `WidgetSelect` | 드롭다운 · 메이플 ID 드롭다운 · 위젯 제목 줄 드롭다운. 자리 재기와 목록 오버레이는 `SelectField` 하나가 쥐고, 나머지 둘은 그 위에 칸과 줄 모양만 얹는다([[ADR-062]] 결정 19). 보기가 많으면 `SelectField` 의 `listMaxHeight` 로 목록 높이에 상한을 두고 나머지는 스크롤시킨다(가계부 HEXA 지출의 코어 목록). 드롭다운은 위로 열리면 펼치는 움직임과 그림자도 뒤집어, 칸에 닿는 쪽에서부터 펼쳐지고 그림자는 칸에서 먼 쪽으로 진다([[ADR-062]] 결정 9) |
| `SelectChevron` | 드롭다운 칸 끝의 화살표. 열리면 뒤집힌다. 칸 내용을 직접 그리는 드롭다운도 끝에 이것을 둔다 |
| `FaqSheet` · `FaqButton` | 설명용 바텀시트 · 화면 머리 제목 옆에서 그 화면의 FAQ 시트를 여는 물음표. 진입 전 화면(로그인 · 캐릭터 설정 · MVP 등급 둘)은 같은 부품의 글자 모양 `자주 묻는 질문` 을 쓴다. 글자 모양은 진입 전 화면에서만 쓴다. 묶음에 문항이 없으면 아무것도 그리지 않는다([[ADR-150]]) |
| `SpeedDial` | 펼치는 ＋. ＋ 는 `Fab` 이다. `beneath` 로 준 원은 펼친 메뉴의 스크림 아래에 깔린다 |
| `Toast` | 토스트와 쌓기(`ToastStack`). 테두리 없이 그림자로 뜨고, 남은 시간은 닫기 버튼 둘레의 `TimerRing` 이 보인다. 같은 토스트는 한 장만 뜬다([[ADR-061]] 결정 11 · 12). 하단 바 위에 쌓이고, 시트 · 가운데 창 · 입력 카드가 열려 있는 동안은 위 안전영역 아래 8 에 쌓인다(`place` · `modal`, [[ADR-579]] 결정 9) |
| `ErrorBoundary` | 렌더 예외 폴백([[ADR-022]]) |
| `BottomBar` | 하단바와 바 위 슬롯(`BottomBarOverlay`)([[ADR-059]]) |
| `CharacterPortrait` · `CharacterRail` · `CharacterRow` · `CharacterManage` · `CharacterUnavailableNotice` | 캐릭터 초상화 · 레일 · 행 · 관리 격자 · 조회 불가 안내([[ADR-029]] · [[ADR-031]]) |
| `PartySizeModal` · `FeeRow` | 파티 인원 모달 · 수수료 줄([[ADR-038]] · [[ADR-050]]) |
| `DropEffectOverlay` | 고가 드롭 연출([[ADR-045]]) |
| `HologramSheen` | 고가 드롭 카드 · 보스 행 전면에 깔리는 오로라 금속빛. 금속 띠와 오로라 띠가 5초 경로를 따라 엇갈려 흐른다([[ADR-092]] 결정 2) |
| `BossRingPortrait` | 보스 초상에 난이도 배지와 같은 색의 고리를 두르고 아래에 난이도 배지를 걸친 것. 난이도가 없으면 같은 자리에 초상만 그린다. 파티 스케줄 캐릭터 칸 · 스케줄 시트의 보스 목록 · 보스 고르기의 선택 줄 · 통계 보스별 수입 타일 · today 남은 보스 · 가계부 결정석 줄([[ADR-051]] 결정 16) |
| `CharacterGroupLabel` | 캐릭터 카드 왼쪽의 얼굴 · 이름 열. 폭 40 을 넘는 이름은 두 줄로 나눈다. 파티 스케줄 시트의 보스 목록 · 보스 고르기의 선택 줄이 쓴다([[ADR-051]] 결정 7) |
| `ValuableDropMark` | 고가 드롭 표시. 그림 셋과 나머지 `+N`([[ADR-092]]) |

#### templates

| 부품 | 하는 일 |
|---|---|
| `ScreenScroll` | 탭 화면과 하위 페이지의 스크롤 셸. 안전영역 페이드 · 하단 인셋 · 당겨서 새로고침을 맡는다 |
| `EntryScroll` | 앱 진입 전 화면의 셸. 헤더 줄과 고정 액션 바가 있다. 헤더 줄 오른쪽 끝에 FAQ 입구를 받는다 |
| `PageHeader` · `PageHeaderTitleRow` | 헤더 셸 · 제목 줄과 갱신 시각 줄 |
| `ThemeBackdrop` | 화면마다 함께 그리는 배경 이미지([[ADR-055]]) |

### 관련 소스

| 파일 | 하는 일 |
|---|---|
| `lib/nativewind-interop.ts` | 써드파티 컴포넌트의 `className` 등록(`Svg` · `LinearGradient` · `AnimatedView` · `withIconInterop`) |
| `components/atoms/Text/font-scaling.ts` · `app-font.ts` | 글자 크기 · 줄 높이에 앱 배수 곱하기 · 글꼴 이름과 기본 글자 스타일 |
| `lib/text-size.ts` · `features/text-size/scale.ts` · `theme/text-scale.ts` | 글자 크기 네 단계와 배수 · 지금 배수를 담는 한 칸 저장소 · 그 칸에 상한을 걸어 읽는 훅(`useTextScale`) |
| `lib/resolve-screen-layout.ts` · `lib/screen-layout.ts` | 화면 크기 구간과 콘텐츠 폭의 계산(`resolveScreenLayout`) · 창을 읽어 그 값을 내는 훅(`useScreenLayout`)과 탭 화면마다 그 값을 내리는 감싸개(`ScreenLayoutProvider`) · iOS 의 창 크기를 앱 맨 바깥 화면이 놓인 크기로 맞추는 함수(`syncWindowSize`) |
| `lib/resolve-safe-area.ts` · `lib/safe-area.ts` | 화면이 쓰는 위아래 안전영역 값의 계산(안드로이드 하한 48 · 34, 오른쪽 레일 화면의 위쪽 + 24) · 인셋을 읽어 그 값을 내는 훅 |
| `lib/image-aspect.ts` · `lib/image-crop-layout.ts` | 이미지 두 축 지정 · 크롭 배치 |
| `lib/modal-max-height.ts` · `lib/modal-metrics.ts` · `lib/number-pad-metrics.ts` · `lib/default-keyboard-height.ts` · `lib/place-dropdown.ts` · `lib/popover-anchor.ts` | 모달 상한 · 화면 위 층의 창 높이 · 숫자 판 치수와 판정 · 첫 실행 키보드 높이 · 드롭다운과 팝오버 위치 · 꼬리 위치 |
| `lib/shadow.ts` · `lib/fab-metrics.ts` · `hooks/useFabPlacement.ts` | `boxShadow` 변환 · 떠 있는 원의 치수 · 그림자 · 위치 계산 · 탭 화면에서 위치를 내는 훅 |
| `hooks/useLoopedValue.ts` · `useSlidingThumb.ts` · `usePopoverPlacement.ts` · `usePullRefresh.ts` | 반복 모션 · 세그먼트 상자 · 팝오버 위치 · 당긴 회차 |
| `features/refresh/freshness.ts` | 갱신 시각(`useRealtimeFetchedAt`). 스케줄 회차 쿼리의 `dataUpdatedAt` 과 오늘 강화 쿼리의 시각 중 늦은 쪽 |
| `features/refresh/progress.ts` | 갱신 진행률(`useRefreshProgress`) |
| `features/input-card/store.ts` · `keyboard-height.ts` · `storage/keyboard-height.ts` | 입력 카드 열기 · 기기 키보드 높이 저장 |
| `features/input-card/use-card-press.ts` | 입력 카드의 버튼이 저장의 서버 답을 기다리는 동안 누른 버튼과 결과(`done` · `rejected` · `failed`)를 드는 훅. 앱 카드와 웹 가격 단계가 같이 쓴다 |
| `lib/open-overlays.ts` | 열려 있는 시트 · 가운데 창의 장부(`useOpenOverlay` · `useOpenOverlays`). 토스트가 설 자리를 고르는 데 쓴다 |
| `features/manual-save/use-save-wait.ts` · `copy.ts` | 저장을 기다리는 조작이 쓰는 훅(`useSaveWait`)과 실패하면 알리는 함수(`saveSettled` · `failWithToast`), 문구가 따로 없는 저장의 실패 문구 `저장하지 못했습니다` |
| `features/input-card/meso-unit.ts` · `storage/meso-unit.ts` | 금액 칸마다 고른 단위 기억 |
| `theme/ThemeProvider.tsx` | 앱 루트 바탕색 |
| `apps/mobile/android/.../AppFeatureFlags.kt` | 안드로이드 RN 플래그(`enablePreparedTextLayout` 켜기 · `enableFontScaleChangesUpdatingLayout` 끄기) |
| `apps/mobile/android/.../PhysicalDensity.kt` | 안드로이드 화면 배율을 실제 밀도로 다시 계산 |

### 화면 틀

| 항목 | 동작 |
|---|---|
| 스크롤 | 화면마다 `ScreenScroll` 하나. 헤더도 함께 스크롤되고 고정 영역이 없다. 화면 아래의 저장 · 적용 버튼 바(`SettingsActionBar` · `EntryScroll` 의 `footer`)만 예외다([[ADR-063]] 결정 1) |
| 헤더 | 제목 줄 + 갱신 시각 줄 + 다른 페이지로 가는 것. 주기 · 필터 탭은 제목 덩어리 오른쪽(`trailing`). 뒤로 · 설정 원(36)이 서는 제목 줄은 36 이다 |
| 간격 | 헤더와 콘텐츠, 블록끼리 `gap-2`(8). 헤더는 아래 여백이 없다 |
| 상단 안전영역 | 헤더가 패딩으로 차지한다. `ScreenScroll` 은 헤더를 반드시 받는다 |
| 안전영역 페이드 | 위는 상단 안전영역에서, 아래는 하단바 캡슐의 한가운데에서 콘텐츠가 투명해진다 |
| 하단 인셋 | 탭 화면은 하단바 몫까지 콘텐츠 여백. 안드로이드 하위 페이지와 버튼 줄 없는 진입 화면은 내비 바 위에서 스크롤 상자가 끝난다 |
| 글자 크기 | 시스템 배수는 끈다. 앱 설정의 배수(0.9 · 1.0 · 1.1 · 1.2)를 모든 글자의 크기와 줄 높이에 곱한다. 배수는 콘텐츠 폭 ÷ 360 을 넘지 않는다 |
| 화면 배율 | 안드로이드 1dp 의 실제 길이를 아이폰 17 Pro 의 1pt(1인치에 153.33)에 맞춘다. 시스템 확대는 따르되 화면 폭이 320 보다 좁아지지 않는다. 모든 화면은 폭 320 에서 깨지지 않아야 한다 |
| 글꼴 | Pretendard. 굵기는 400 · 600 · 700 |

### 화면 크기

화면 크기 구간은 `lib/resolve-screen-layout.ts` 의 `resolveScreenLayout` 하나가 정한다. 화면마다 따로 판정하면 기준이 갈리기
때문이다. 왜 이렇게 나눴는지는 [[ADR-191]] 에 있다.

| 구간 | 조건 | 기기 | 콘텐츠 폭 | 하단바 |
|---|---|---|---|---|
| `side-rail` | iOS 이고 오른쪽 안전영역이 0 보다 크다. 화면 크기는 보지 않는다. 안드로이드의 옆 안전영역은 화면 구멍 자리라 판정에 안 쓴다 | 아이폰 듀오 외부 화면(창 466) · 안쪽 화면(가로 951). 둘 다 오른쪽 안전영역 84 | 창 폭 − 오른쪽 안전영역 | 오른쪽 안전영역에 세로 막대로 선다 |
| `wide` | 콘텐츠 폭 1024 이상 | 태블릿 가로, 13인치 태블릿 세로 | 창 폭 | 아래에 가로로 뜬다 |
| `mid` | 콘텐츠 폭 600 ~ 1023 | 태블릿 세로, 갤럭시 Z 폴드8 안쪽 화면 | 창 폭 | 아래에 가로로 뜬다 |
| `phone` | 나머지 | 바형 폰, 갤럭시 Z 폴드8 외부 화면, 600 보다 좁은 아이패드 분할 화면 | 창 폭 | 아래에 가로로 뜬다 |

위에서부터 먼저 맞는 구간이다. 화면을 돌리면 구간이 바뀔 수 있다. 그때 보이는 화면을 먼저 새 폭으로 그리고, 가려진 탭은
0.6초 뒤부터 하나씩 그린다(`ScreenLayoutProvider`, [[ADR-191]] 결정 8). iOS 의 창 크기는 React Native 의 알림만 믿지 않고 앱 맨 바깥 화면이
놓인 크기로 맞춘다. 앱이 배경에서 먼저 켜지면 그 알림이 직전 방향의 크기를 주기 때문이다([[ADR-191]] 결정 9).

`mid` · `wide`(함께 물을 때는 `isTabletLayout`)는 웹의 중간 · 넓은 폭 배치를 앱 부품으로 놓는다. 화면마다의 배치는 [[ADR-191]] 결정 1 의
표에 있다. 본문은 양옆 24 를 띄우고 폭 1040 에서 멈춘다. 화면은 지금처럼 `px-4` 만 주고, 모자란 몫(`bodyInsetPx`)은 `ScreenScroll` ·
`EntryScroll` · `SettingsActionBar` 가 준다. 모서리가 없는 안내 띠와 공지 배너는 바탕을 화면 끝까지 깐다(`fullWidthStripStyle`). 줄과 카드를 여러 열로 놓을 때는 `ColumnGrid` 를 쓴다. 시트는 아래 시트 그대로이고, 위에서 내려오는
시트와 함께 폭 640 에서 멈춘다(바형 폰은 448). 하단바와 넥슨 로그인 버튼은 폭 420 에서 멈춰 가운데에 선다([[ADR-025]] 결정 5).

창 폭이 필요하면 `useWindowDimensions` 대신 `useScreenLayout((layout) => layout.contentWidthPx)` 로 콘텐츠 폭을 쓴다. 쓰는 값만 골라
받아야 화면을 돌릴 때 그 값이 바뀐 부품만 다시 그려진다([[ADR-191]] 결정 8). 창 폭으로 계산하면 `side-rail` 에서
콘텐츠가 오른쪽 안전영역으로 넘친다. 창 전체를 덮는 테마 배경 그림 · 부트 스플래시 · 드롭 연출과 하단바만 창 폭을 쓴다.
시트 · 모달 · 입력 카드도 본문은 콘텐츠 폭 안에 서고, 스크림만 창 전체를 덮는다.

`side-rail` 에서는 위쪽 안전영역에 24 를 더하고, 화면 틀의 콘텐츠 끝 여백도 아래쪽 안전영역 + 24 다. 위쪽 안전영역이 0
이라 그대로 두면 헤더가 화면 위 끝에 붙기 때문이다. 세로 막대 · ＋ · 토스트는 아래쪽 안전영역을 그대로 기준으로 삼는다.
＋ 는 콘텐츠 오른쪽 끝에서 16, 아래쪽 안전영역 위 12 에 뜬다.

### 상태 표시

| 상황 | 부품 | 모습 |
|---|---|---|
| 캐릭터를 고르지 않은 화면 | `EmptyState` `page` | 64px 배지에 단풍잎, 카드 없음 |
| 목록이 비었다 | `EmptyState` `inline` | 카드 안 48px 배지에 내용 아이콘. 갈 곳이 앱 안에 있을 때만 CTA |
| 목록 · 카드를 기다린다 | `LoadingState` | 결과와 같은 카드 안에 스피너와 `~하고 있어요` |
| 버튼 동작을 기다린다 | `Button` `busy` | 라벨을 가리고 16px 스피너를 겹친다 |
| 저장의 서버 답을 기다린다 | 누른 조작의 `busy` | 버튼이 아닌 조작(시트 아래 버튼 · `삭제` 같은 글자 줄 · 메뉴 줄 · 아이콘 버튼 · 달력의 `확인` · 입력 카드의 버튼)도 글자나 아이콘을 가리고 그 자리에 16px 스피너를 둔다. 같은 시트 · 창의 다른 저장 조작은 잠그고, 시트 · 창은 서버가 받은 뒤에 닫는다([[ADR-579]] 결정 6) |
| 스위치로 하는 저장 | `Switch` | 스피너 없이 바로 넘어가고, 서버가 받지 못하면 되돌아가며 토스트가 뜬다([[ADR-579]] 결정 7) |
| 저장하지 못했다 | 토스트 | 그 조작의 실패 문구 한 줄. 시트 · 창은 친 값을 든 채 남는다([[ADR-579]] 결정 8) |
| 몇 개 중 몇 개를 끝냈다 | `ProgressBar` | 얇은 바 하나 |
| 받아 오지 못했다(대신 보여 줄 내용 없음) | `ErrorState` | 경고 아이콘 · 제목 · 설명 · 원인을 푸는 버튼 |
| 받아 오지 못했다(낡은 목록 있음) | `StaleBanner` | 목록 위 한 줄 |
| 받아 오지 못했다(다른 내용이 남음) | 토스트 | `2캐릭터를 불러오지 못했습니다` 처럼 한 줄 |
| 데이터가 언제 것인가 | `DataFreshness` | 제목 아래 `14:03:22 기준`. 넥슨 실시간 조회가 끝날 때만 바뀐다 |

문구는 대기가 `~하고 있어요`, 실패가 `~습니다` 로 끝난다.

### 당겨서 새로고침

| 화면 | 당기면 다시 받는 것 |
|---|---|
| today | 컨텐츠 · 보스 · 보스 수익 · 드롭 히스토리 · 공지 배너(`Promise.allSettled`), 끝나면 대표 캐릭터 프로필을 다시 읽는다 |
| 컨텐츠 · 보스 스케줄러 | `refresh(trackedOcids)` |
| 보스 수익 | 원장 `live` · `window` |
| 가계부 · 통계 | 원장 `live` · `window` · `enhancement` |
| 설정 · 공지 목록 | 그 화면의 재조회 |

인디케이터는 OS 것이고 사용자가 당긴 동안만 돈다. 상단 페이드 아래로 내려 그린다(iOS 페이드 높이 ·
안드로이드 페이드 높이 − 24). 화면에 그릴 것이 없을 때만 400ms 뒤 로딩 모달이 뜬다.

### 떠 있는 것

| 부품 | 열기 | 닫기 | 높이 |
|---|---|---|---|
| `BottomSheet` | 부모가 마운트 | 스크림 탭 · 끌어 내리기 · 뒤로가기. `closeDisabled` 를 주면 셋 다 받지 않는다. 저장 시트가 서버 답을 기다리는 동안 준다 | 내용, 상한은 상단 안전영역 아래 |
| `TopSheet` | 부모가 마운트 | 스크림 탭 · 위로 밀기 · 뒤로가기 | 내용, 상한은 키보드 위에 남은 높이 |
| `InputCard` | 시트 칸을 누르면 `openInputCard` | `✕` · 뒤로 가기(값 버림), 확인(값 넘김). 스크림 탭은 키보드만 내림. 확인이 서버 답을 기다리는 저장이면 누른 버튼이 스피너를 그리고 받은 뒤에 닫는다. 그동안은 버튼 · `✕` · 뒤로 가기를 받지 않고, 받지 못하면 친 값을 든 채 남는다 | 키보드 위 |
| `NumberPad` | 판 경로에서 값 칸을 누름 | 판 `확인` · 판 바깥 탭(판만 내림) | 104 |
| `Modal` · `NoticeModal` | 부모가 `visible` | `onClose` 가 정한다. `onClose` 가 있으면 오른쪽 위 닫기 X 가 서고 X 도 `onClose` 다 | 안전영역 안 상한, 버튼 줄 고정 |
| `Popover` | 앵커를 누름 | 화면 어디든 탭 | 앵커 위아래 중 넓은 쪽, 안 되면 가운데 |
| `SpeedDial` | ＋ | 스크림 탭 · `×` · 항목 고르기 | ＋ 위로 항목 수만큼 알약 |

그리는 순서는 아래에서 위로 `화면 < 하단바 < 바 위 슬롯 < 안내 · 토스트 < 시트 < 입력 카드 < 시트 · 입력 카드 · 가운데 창이 열려 있을 때의 토스트` 다.
하단 바 위의 토스트는 시트와 키보드에 가려지고 가운데 창(RN 의 `Modal`)을 덮지 못한다. 그래서 그것들이 열려 있는 동안의 토스트는
화면 위쪽(위 안전영역 아래 8)에 그리고, 가운데 창이 열려 있으면 가장 나중에 연 창 안에 그린다. 무엇이 열려 있는지는 `BottomSheet` 와
`Modal` 이 `lib/open-overlays.ts` 의 장부에 올려 알린다([[ADR-579]] 결정 9).

### 누름 표시

앱의 어떤 것도 누르는 동안 흐려지지 않는다(사용자 지정, [[ADR-250]] 결정 1). 카드 · 버튼 · 글자 링크 · 입력 칸 모두
같다. `active:opacity-*` · `TouchableOpacity` · `activeOpacity` 를 쓰지 않고, `Pressable` 의 `style` 함수에서 `pressed` 로
투명도를 바꾸지도 않는다. 카드 하나가 통째로 흐려지면 그 카드만 다른 카드와 따로 놀아서 카드에서 먼저 걷었고, 그 규칙을
앱 전체로 넓혔다. 흐려짐을 걷은 자리에 다른 누름 표시를 대신 넣지 않는다.

누르는 동안 바탕색이 바뀌는 것(`active:bg-*`), 보스 스케줄러 타일이 살짝 작아지는 것(`active:scale-[.985]`), 머리 원 버튼과
하단바 ← 원이 커지고 누름 바탕이 깔리는 것은 흐려짐이 아니라 그대로 둔다. 막힌 버튼을 흐리게 그리는 것도 누름 표시가 아니라 그대로 둔다([[ADR-250]] 결정 2).

### 누르는 자리

값을 받는 칸은 보이는 상자 전체가 누르는 자리다(사용자 선택, [[ADR-060]] 결정 22). 칸 이름이나 여백을 눌러도 그 칸의 입력 카드가
열리거나 입력 칸에 초점이 간다. 상자는 `PressableCell` 로 그리고, 그 안에서 입력 카드를 여는 값 누르개는 `Pressable` 대신
`CellButton` 으로 그린다. `hitSlop` 으로 넓히지 않는다. 누름 영역이 부모 상자 밖으로 넓어지지 않기 때문이다.

칸 안에 따로 선 체크 상자 · 세그먼트 · 스테퍼 · ✕ 는 제 일만 한다. 스테퍼나 세그먼트만 선 칸은 칸 이름을 눌러도 아무 일이 없다.
웹은 단추가 없는 줄을 `<label>` 로 감싸 같은 일을 한다. `<label>` 은 안의 첫 단추도 누르므로, 체크 상자 · 스테퍼가 든 줄에는
`focusRowInput`(`CashbookFields.tsx`)을 달아 그 줄의 입력 칸에 초점을 준다.

### 모서리

앱에는 뾰족한 모서리를 되도록 두지 않는다(사용자 지정). 색을 칠한 조각은 작아도 모서리를 둥글게 깎는다.
띠 · 세로선 · 막대처럼 사각형으로 그리기 쉬운 조각이 특히 그렇다. 시간표의 3시간 띠는 `rounded-md`,
지금 시각 선은 `rounded-full` 이다.

## 웹

웹은 Next.js 와 Tailwind CSS v4 로 그린다([[ADR-307]] 결정 8). 앱 부품의 구조와 모양을 따르고 색만 웹 것을 입힌다([[ADR-335]] 결정 2).
모든 페이지에 쓰는 디자인 결정은 [[ADR-335]] 에, 페이지마다 정한 것은 그 페이지의 웹 ADR(목록은 [[ADR-335]] 의 배경)에 있다.

### 관련 소스

| 파일 | 하는 일 |
|---|---|
| `apps/web/src/app/globals.css` | 색 변수의 라이트 · 다크 값 · 글꼴 · 문서 바탕 · 커서 · 모달이 연 동안의 스크롤 잠금. Tailwind 기본 색과 글꼴은 지운다 |
| `apps/web/src/components/atoms/AnimatedCursor.tsx` · `apps/web/public/cursors/` | 여러 장짜리 커서(손가락 · 잡기)의 자리와 화면 끝 띠의 기본 · 글자 칸 커서 자리에서 시스템 커서 대신 마우스를 따라다니는 그림과 커서 그림들 |
| `apps/web/tailwind.config.cjs` | `packages/tokens/typography.cjs` 의 글자 계단을 Tailwind 에 넘긴다. `globals.css` 가 `@config` 로 읽는다 |
| `apps/web/src/theme/theme-boot.ts` | 첫 그림 전에 `<html data-theme>` 을 거는 스크립트(`THEME_BOOT_SCRIPT`)와 고른 테마의 저장 키 |
| `apps/web/src/components/atoms/icons.tsx` | `MapleLeaf` · `BackpackIcon` · `KakaoTalkIcon` · `ProfitIcon` · `QuestionMarkGlyph`(동그라미 없는 물음표. 드롭 기록 창의 상자 표식). 좌표는 앱과 같은 `packages/tokens/icon-paths.ts` 다 |
| `apps/web/src/components/atoms/InventoryButton.tsx` | 넓은 폭의 오른쪽 아래에 떠 있는, 인벤토리를 여닫는 가방 단추 |
| `apps/web/src/components/atoms/FloatingButton.tsx` | 1024 미만의 페이지에서 오른쪽 아래에 떠 있는 지름 56 단추. 인벤토리의 ＋ · 파티 시간 정하기 · 아이템 가격 입력이 쓴다. 같은 자리에 ＋ 가 있으면 그 위 12 에 선다(`upper`). 원과 아이콘의 모양은 `SpeedDial` 의 ＋ 도 함께 쓴다 |
| `apps/web/src/components/molecules/BrandLogo.tsx` | 단풍잎과 `메이플 루틴` 글자. 글자는 앱 스플래시와 같은 메이플스토리 서체를 그린 그림(`Wordmark`)이다. 상단 바는 큰 것(잎 28 · 글자 18), footer 와 메뉴 서랍은 잎 24 · 글자 16 을 쓴다. 좁은 폭의 머리도 잎 24 · 글자 16 이다 |
| `apps/web/src/components/atoms/Wordmark.tsx` | `packages/tokens/splash-wordmark.ts` 의 글자 패스로 그린 `메이플 루틴`. 높이를 받고, 윤곽선 두께는 앱 스플래시와 같다. 로고와 로그인 창의 이름 묶음이 쓴다 |
| `apps/web/src/components/molecules/SubTabs.tsx` | 상단 바 둘째 줄의 2차 메뉴(`SubTabs`). 좁은 폭에서는 그 대신 지금 페이지 한 줄로 접고 눌러 펴는 `SubTabsFold` 가 선다 |
| `apps/web/src/components/organisms/WebTopBar.tsx` | 상단 바. 동작은 [내비게이션](./navigation.md) 의 `웹` 에 있다 |
| `apps/web/src/components/organisms/WebMenuDrawer.tsx` | 좁은 폭 상단 바의 ≡ 가 여는 오른쪽 메뉴 서랍(폭 300). 동작은 [내비게이션](./navigation.md) 의 `웹` 에 있다 |
| `apps/web/src/components/organisms/WebFooter.tsx` | 모든 페이지 끝의 footer |
| `apps/web/src/components/templates/PageFrame.tsx` | 상단 바 · 공지 줄 · 맨 위 광고 자리 · 본문 · 본문 끝 광고 · footer 를 쌓는 페이지 틀. 양쪽 여백 광고는 본문 판에 놓는다 |
| `apps/web/src/frame/frame-boot.ts` | 틀의 폭 구간(`frameOf`)과, 첫 그림 전에 `<html data-frame>` 을 거는 스크립트(`FRAME_BOOT_SCRIPT`) |
| `apps/web/src/frame/ios-viewport.ts` | 아이폰 · 아이패드의 Safari 가 입력칸에 들어갈 때 화면을 저절로 키우지 않게 `viewport` 를 하나 더 다는 스크립트(`IOS_VIEWPORT_SCRIPT`) |
| `apps/web/src/frame/use-frame.ts` | 지금 폭 구간을 읽는 훅(`useFrame`). 구간에 따라 그리는 것 자체가 바뀔 때 쓴다. 화면 캔버스는 장면마다 `FrameScope` 로 구간을 준다 |
| `apps/web/src/components/atoms/AdUnit.tsx` | 크기를 못박은 AdSense 광고 단위 하나. 놓는 자리와 크기는 [광고](../features/ads.md) 의 `## 웹` 에 있다 |
| `apps/web/src/components/organisms/WebNoticeBar.tsx` | 상단 바 아래의 공지 줄(MASPI 칩 · 최근 앱 공지). 동작은 [공지](../features/notice.md) 의 `## 웹` 에 있다 |
| `apps/web/src/components/organisms/ModalFrame.tsx` | 가운데 창의 바탕. 어두운 막 · 폭 · 둥근 판과 창 밖 누르기 · Esc 닫기다. `phonePage` 를 주면 좁은 폭에서 화면 전체를 덮는 페이지로 선다([[ADR-427]] 결정 2). 열려 있는 동안 `<html data-modal-open>` 을 걸어 뒤 페이지의 스크롤을 잠그고, 사라질 스크롤 막대의 폭을 `--scrollbar-gap` 에 넣는다. `WebModal` · 알림 창 · 진입 창 · 잠금 창이 이 위에 선다. 열려 있는 동안 튜토리얼을 감추고, 열리면서 튜토리얼이 뜨는 창만 `holdsTutorial={false}` 를 준다([[ADR-564]] 결정 6) |
| `apps/web/src/components/organisms/TutorialScene.tsx` | 튜토리얼의 그림. 가이드를 볼지 묻는 첫 화면의 말풍선(`TutorialIntroBubble`), 동작 하나의 어두운 바탕 · 밝힌 곳 · 대표 캐릭터 · 말풍선 · 손가락(`TutorialScene`), 화면 오른쪽 위의 `튜토리얼 종료하기`(`TutorialExit`)다. 가리킬 곳을 재고 키를 가로채는 일은 배선 `app/tutorial/tutorial-ask.tsx` 와 `tutorial-layer.tsx` 가 한다([[ADR-564]] 결정 5 · 11) |
| `apps/web/src/components/organisms/WebModal.tsx` | 가운데 모달의 틀. 폭 400 · 480 · 720, 오른쪽 위 X · 창 밖 누르기 · Esc 로 닫는다([[ADR-335]] 결정 4). 버튼 줄(`footer`)은 스크롤 밖 맨 아래에 남는다. `onOpenFaq` 를 주면 제목 옆에 그 자리의 FAQ 를 여는 물음표가 선다 |
| `apps/web/src/components/molecules/ModalActions.tsx` | 창 아래 버튼 줄. 창 폭의 주 버튼과 그 아래 글자 한 줄(빨간 `danger` · 흐린 글자 · 바깥 링크)이다. 알림 창도 같은 글자 줄을 쓴다. 저장을 기다리는 동안 누른 쪽(주 버튼이나 글자 줄)이 `busy` 로 글자를 가리고 스피너를 그리며, 다른 쪽은 `disabled` 로 잠긴다 |
| `apps/web/src/components/molecules/NewsColumn.tsx` | 비로그인 홈과 더보기에 나란히 서는 칸. 굵은 16 제목 · 오른쪽 끝의 `전체` · 이름과 날짜의 글 한 줄(`NewsLine`)이다 |
| `apps/web/src/components/molecules/WidgetPanel.tsx` | 위젯 판. `panel` 색 · 모서리 24 에 왼쪽 위 제목(굵은 12, `text-muted`)과 오른쪽 끝 자리를 둔다([[ADR-335]] 결정 26) |
| `apps/web/src/components/molecules/Segment.tsx` · `PageDots.tsx` | 앱 세그먼트와 같은 모양의 고르개(글자 11 의 `xs` · 글자 12 의 `sm` · 글자 12 에 큰 칸인 `md` · `lg` · 앱 `md` 와 같은 칸에 글자 12 인 `card`. `xs` 는 가계부 금액 팝오버의 단위와 통계 카드 제목 줄, `card` 는 판매 분배금 계산기 카드 안의 줄과 MASPI 의 장비 · 소비 · 기간이다. `fill` 이면 칸이 판 폭을 똑같이 나눈다) · 쪽 점(한 쪽이면 그리지 않는다) |
| `apps/web/src/components/atoms/DifficultyBadge.tsx` | 보스 난이도 배지. 색은 앱 `Badge` 와 같은 `packages/tokens/difficulty-badge.ts` 다. 그림 카드 줄에는 `card` 크기를 쓰고, 난이도 고르개의 접힌 배지는 끝에 `>` 를 단다 |
| `apps/web/src/components/molecules/DifficultyExpander.tsx` | 난이도 고르개. 앱 `DifficultyExpander` 와 같다. 접힌 배지를 누르면 난이도 배지가 옆으로 펼쳐지고 고르지 않은 것은 흐리다. 창 밖 누르기 · Esc 로 접는다. 난이도가 하나면 배지만 선다 |
| `apps/web/src/components/molecules/PartyShareSummary.tsx` · `NumberStepper.tsx` | 파티 요약(`솔로` · `파티 n인` · 비율 · `제외` 배지와 연필이 한 버튼. 보스 관리의 그림 카드에서는 연필이 왼쪽, 보스 수입 줄에서는 오른쪽)과 `−` · 수 · `＋` 스테퍼. 앱 부품과 같다. 스테퍼는 창 안의 `lg`(단추 36 × 30), 앱 `Stepper` `md` 와 같은 `md`(100 × 36), 앱 `sm` 과 같은 `sm`(76 × 28, 계산기 보스 줄) 셋이다 |
| `apps/web/src/components/molecules/ToolCard.tsx` | 유틸리티 도구 카드. 비로그인 홈과 유틸리티 홈이 같이 쓴다. 이름 · 설명 · 색은 앱 카드와 같은 core `constants/tool-cards.ts` 이고, 라이트는 선형 그라데이션 · 흰 빛 · 그림자, 다크는 불투명한 방사 그라데이션이다 |
| `apps/web/src/components/organisms/PartySizeModal.tsx` | 파티 인원 창(400). 앱 `PartySizeModal` 과 같은 분배 방식 · 인원 · 비율 · 수수료 · 받는 금액 · `적용` 이다 |
| `apps/web/src/components/molecules/FeeRow.tsx` | 수수료 줄. 앱 `FeeRow` 와 같은 이름 · `자동` 체크 · 값이고, 자동이면 MVP 명패와 요율, 끄면 요율 세그먼트다 |
| `apps/web/src/components/atoms/CountBadge.tsx` | 버튼 오른쪽 위의 빨간 건수 배지. 9 를 넘으면 `9+` 다 |
| `apps/web/src/components/atoms/ClearBadge.tsx` · `Fraction.tsx` | 다 끝낸 묶음의 `CLEAR` 배지 · 굵은 지금 값과 흐린 `/최대` |
| `apps/web/src/components/atoms/CropImage.tsx` · `apps/web/src/lib/image-crop.ts` | 게임 데이터 그림 상자. 서버가 크롭대로 잘라 둔 그림은 CSS `cover` 로 덮고, 자른 그림이 없으면 원본을 크롭 표의 숫자대로 CSS 배경 크기 · 자리에 놓는다([[ADR-020]] 결정 19) |
| `apps/web/src/components/atoms/WorldEmblem.tsx` | 월드 엠블럼. 엠블럼이 없는 월드는 그리지 않거나, 폭을 주면 빈 자리를 남긴다 |
| `apps/web/src/components/organisms/PageTitleRow.tsx` | 페이지 본문 맨 위의 제목 줄. 상단 바에 자기 메뉴가 없는 페이지(설정)는 제목 앞에 ← 를 둔다. 굵은 24 제목과 FAQ 물음표(문항 묶음이 없으면 그리지 않는다), 그 사이의 배지(MASPI 의 `beta`), 그 아래에 값을 받은 시각 같은 흐린 한 줄(주지 않으면 두지 않는다), 오른쪽에 세그먼트 · ＋ 같은 할 일을 둔다 |
| `apps/web/src/components/organisms/ScheduleCard.tsx` | 스케줄러 페이지의 캐릭터 판과 판 목록. 판(`ScheduleCard`)은 맨 위 한 줄에 머리(얼굴 44 · 월드 · 이름 · `Lv.n`)와 관리 단추, 그 아래에 묶음 줄이나 판 안 안내 · 조회 불가 안내다. 중간 폭은 판 폭 752 부터 머리와 관리 단추가 왼쪽 136 칸이다. 판 목록(`ScheduleCards`)은 넓은 폭에서 판의 폭을 타일 수에 맞춰 한 줄에 셋까지, 중간 폭에서 하나씩 놓는다. 묶음 줄(`TileGroups`)은 남은 폭에 들지 않는 묶음을 다음 줄로 내리고, `stacked` 면 묶음마다 다른 줄이다(보스). 묶음(`TileGroup`)은 제목 아래 타일을 넓은 폭에서 판이 받은 칸 수만큼 왼쪽부터 놓고, 중간 폭에서 폭 136 으로 고르게 나눠 놓는다([[ADR-335]] 결정 7 · [[ADR-493]] 결정 2). 좁은 폭에서는 묶음을 위아래로 쌓고 타일을 한 줄에 둘씩 놓는다([[ADR-493]] 결정 2). 컨텐츠 · 보스 스케줄러가 같이 쓴다 |
| `apps/web/src/components/molecules/ScheduleTile.tsx` | 스케줄러의 높이 74 그림 타일. 폭은 묶음의 열을 따른다(넓은 폭은 판을 채우고, 중간 폭은 136). 그림은 위에서 아래로 사라지고 오른쪽 위 모서리에 그늘을 깐다. 오른쪽 위에 큰 숫자 글자(`TileNumber`) · 흐린 글자(`TileWord`), 왼쪽 아래에 이름 한 줄(`TileNameLine`, 넘치면 말줄임표)이다. 완료는 왼쪽 위 `CLEAR`(Kalam)와 흐리기이고, 완료가 아니면 표시가 없다([[ADR-335]] 결정 7) |
| `apps/web/src/components/atoms/RowArt.tsx` | 56 높이 그림 줄의 왼쪽에 반투명(50%, 흐린 줄은 20%)으로 깔고 오른쪽으로 흐려지는 그림 |
| `apps/web/src/components/atoms/CheckBox.tsx` | 체크 네모. 앱 `CheckBox` 와 같다. 켜면 `accent`, 꺼진 칸은 글자색 14%. 그림 카드 위(`onMedia`)는 그림 위 글자색 14% 이고, 56 높이 그림 줄에는 22 로 크게 쓴다 |
| `apps/web/src/components/organisms/LoadingWindow.tsx` · `TaskWindows.tsx` · `molecules/ProgressMeter.tsx` | 불러오는 창 · 작업 진행 창 · 이어서 하기 창(모두 400, 닫을 수 없다)과 그 창들이 같이 쓰는 막대 · `끝난 수 / 전체` · 백분율 줄. 전체를 모르면 숫자 자리에 `-` 다 |
| `apps/web/src/components/organisms/ToastStack.tsx` | 토스트. 화면 위 가운데(위 16)에 쌓이고 창보다 위에 선다. 판은 `popover` 색 · 모서리 14 · 팝오버와 같은 그림자이고, 성공 · 안내 · 실패는 왼쪽 28 아이콘 원의 색(`success` · `fall` · `rise` 와 그 옅은 색)으로 가른다. 폭은 320 ~ 480 이고 긴 문구는 낱말 단위로 줄을 바꾼다([[ADR-427]] 결정 1). 앱과 달리 남은 시간 링은 없다 |
| `apps/web/src/components/organisms/NoticeModal.tsx` | 알림 창(400). 아이콘 원 · 제목 · 설명 · 주 버튼과 그 아래 글자 한 줄. 아이콘을 주지 않으면 원 없이 제목부터 선다. 가운데 맞춘 설명은 낱말 단위로 줄을 바꾼다. 화면보다 길어지면 내용 칸만 스크롤한다 |
| `apps/web/src/components/atoms/RadioMark.tsx` | 하나만 고르는 칸의 18 동그라미. 고르면 `accent` 에 체크, 아니면 흐린 테두리다. 테마 칸과 스케줄 관리 방법 칸이 쓴다 |
| `apps/web/src/components/organisms/AddMenu.tsx` | 제목 줄 오른쪽 끝의 ＋ 와 그 아래로 펴지는 메뉴. 앱의 떠 있는 ＋ 자리이고 넓은 폭에만 있다. 넓은 폭의 가계부는 이 ＋ 가 화면 밖으로 나가면 오른쪽 아래에 `SpeedDial` 을 함께 띄운다. 1024 미만은 처음부터 `SpeedDial` 을 띄운다([[ADR-335]] 결정 37) |
| `apps/web/src/components/molecules/PeriodStepper.tsx` | 기간 이동 줄. 앱 `PeriodStepper` 와 같은 차례(이번으로 · 이전 · 이름 · 다음 · 이번으로)이고 쓸 수 없는 쪽은 흐리다. 제목 옆에 서는 작은 크기(`sm`)는 화살표 바탕이 `panel` 이다. 두 크기 모두 좁은 폭에서는 앱의 크기(버튼 폭 32 · 이름 14 · 날짜 11)로 준다 |
| `apps/web/src/components/molecules/InfoStrip.tsx` · `apps/web/src/components/organisms/StatusStrips.tsx` | 본문 맨 위의 안내 띠와, 결산 띠 · 점검 띠를 차례로 세우는 묶음. 페이지마다 어느 띠가 서는지는 배선 `app/status-strips-host.tsx` 가 정한다. 넓음 · 중간은 본문 폭의 모서리 14 판, 좁음은 화면 양 끝까지 닿는 띠다. 색은 앱 `InfoStrip` 과 같은 `settlement-*` 다([[ADR-335]] 결정 39) |
| `apps/web/src/components/atoms/HologramSheen.tsx` · `AuroraText.tsx` · `molecules/ValuableDropMark.tsx` | 고가 드롭의 홀로그램 빛 · 오로라 글자 · 고가 드롭 그림 묶음. 앱 부품과 같은 `packages/tokens/aurora.ts` 의 색이다. 빛은 두 띠가 CSS 로 5초마다 흐르고 움직임 줄이기를 켜면 멈춘다 |
| `apps/web/src/components/atoms/SegmentedRing.tsx` · `molecules/CharacterPortrait.tsx` | 처치 한도만큼 쪼갠 칸 링과 그 링을 두른 얼굴 44. 앱 `SegmentedRing` 처럼 12시에서 반시계로 찬다. 주간 보스 수입 계산기의 캐릭터 카드는 처치 대신 고른 주간 보스 수를 채우고, 읽기 글도 `고른 주간 보스 n / 12` 다 |
| `apps/web/src/components/atoms/IconBadge.tsx` | 안내 판의 아이콘 원. lucide 아이콘과 직접 그린 아이콘(`ProfitIcon`)을 같은 크기로 담는다 |
| `apps/web/src/components/molecules/DatedModalHead.tsx` | 제목 옆에 날짜 버튼이 있는 창 머리. 가계부 폼 · 강화 비용 보정 · 거래 상세 · 인벤토리 판매 창이 쓴다. 좁은 폭에서 한 줄에 들지 않으면 날짜 버튼이 제목 아래 줄로 내려간다 |
| `apps/web/src/components/atoms/ModalBackButton.tsx` | 창 머리의 뒤로. 바탕 원 없는 24 꺾쇠(`‹`, 24 × 28)이고 제목 바로 앞에 6 띄워 둔다. 로그인 경고 · 키 입력, 온보딩, 드롭 상자, 가계부 폼, 파티 스케줄 보스 추가 · 수정이 같은 부품을 쓴다([[ADR-335]] 결정 34) |
| `apps/web/src/components/molecules/EmptyState.tsx` | 빈 목록의 `panel` 판. 아이콘 원 48 · 굵은 제목 · 설명을 세로 가운데에 둔다. 갈 곳이 사이트 안에 있으면 앱의 `action` 과 같은 `accent` 알약 링크(`text-xs font-semibold`)를 단다. 없는 주소 페이지가 쓴다. 목록이 빈 페이지는 만드는 단추가 같은 페이지 제목 줄에 있어 달지 않는다 |
| `apps/web/src/components/molecules/LoadingState.tsx` | 불러오는 중의 `panel` 판. 앱 `LoadingState` 와 같이 링과 흐린 글이고, 크기 `inline`(링 24 · 글 12) · `page`(링 32 · 글 14 · 높이 132 부터) 둘이다 |
| `apps/web/src/components/atoms/SparkLine.tsx` | 눈금 없는 작은 꺾은선. 앱 `SparkLine` 과 같이 옅은 채움과 끝 점을 고를 수 있다. 공지 줄의 MASPI 칩 · MASPI 카드 · 아이템 줄이 쓴다 |
| `apps/web/src/components/molecules/AnchoredPopover.tsx` · `apps/web/src/lib/use-popover-anchor.ts` · `apps/web/src/lib/fixed-frame.ts` | 누른 자리에 붙는 팝오버 틀과 여닫는 훅, 판의 기준 상자를 재는 함수. `popover` 색 · 그림자 한 겹 · 둥근 꼬리이고 앵커에서 12 떨어진다. 자리와 넘침은 판의 기준 상자 안에서 센다. 기준 상자 아래로 넘치면 앵커 위로 올리고, 창 밖 누르기 · Esc · 바깥 스크롤로 닫는다([[ADR-335]] 결정 6). 가둘 가로 범위(`bounds`)를 주면 판을 그 안으로 밀고 꼬리는 그대로 앵커를 가리킨다. 드롭다운 목록은 꼬리를 끄고(`caret={false}`) 앵커에서 6 떨어진다. 인벤토리의 칸 메뉴는 간격(`gap`)을 꼬리가 내미는 6.5 로 줄인다([[ADR-422]] 결정 1) |
| `apps/web/src/lib/field-panel.ts` | 가계부 칸에 붙는 판(금액 판 · 아이템 이름 목록)이 설 쪽과 쓸 수 있는 높이를 정하는 함수(`placeFieldPanel`). 화면 키보드가 덮은 곳을 뺀 범위(`fixed-frame.ts` 의 `visibleRangeOf`)에서 고른다([[ADR-335]] 결정 6) |
| `apps/web/src/components/atoms/DonutRing.tsx` | 비중 도넛. 앱 `DonutRing` 과 같은 core `lib/donut-paths.ts` 로 조각 사이 틈 · 둥근 모서리를 그리고, 조각이 없으면 `hover` 색 링이다. 계산기 합계 카드는 `--color-donut-slice-*` 로 칠한다 |
| `apps/web/src/components/atoms/Skeleton.tsx` | 값을 읽는 동안의 `field` 막대. 앱 `Skeleton` 과 같이 0.9초에 0.45 까지 옅어졌다 돌아오고(`globals.css` 의 `skeleton-pulse`), 모션 줄이기를 켜면 멈춘다 |
| `apps/web/src/components/organisms/TimePopover.tsx` · `CalendarPopover.tsx` | 시각 휠 팝오버 · 달력 팝오버. 휠은 위아래 화살표 · 마우스 휠 · 이웃 칸 누르기로 돌리고 `확인` 으로 정한다. 시 · 분 값은 앱 `TimeWheel` 과 같은 `packages/core/lib/time-wheel-values.ts` 다 |
| `apps/web/src/components/atoms/Switch.tsx` | 켜고 끄는 스위치. 앱 `Switch` 와 같은 두 크기(`sm` 28 × 16 · `md` 44 × 24)다 |
| `apps/web/scripts/check-export.mjs` | 내보낸 HTML · CSS 가 다른 출처를 부르지 않는지, 테마 스크립트가 `<head>` 에 있는지 본다. 다른 출처 가운데 Google 광고 스크립트는 광고를 띄우는 페이지에서만 허락한다. `pnpm build:web` 이 빌드 뒤에 돌린다 |
| `apps/web/scripts/design-system.mjs` · `design-tokens.mjs` · `apps/web/design-system/` | 웹 디자인 시스템 아티팩트에 올릴 부품 묶음 · 미리보기 카드 · `tokens.json` · 글꼴 파일을 웹 코드에서 만든다. 쓰는 법은 `design-system/artifacts.md` 의 `웹 디자인 시스템 다시 올리기` 다 |

부품 폴더는 앱처럼 `atoms` · `molecules` · `organisms` · `templates` 넷이다. 부품의 그림은 웹 디자인 시스템 아티팩트에 코드를 묶어 올린
것이고, 두 페이지 이상이 쓰는 부품은 미리보기 카드로 모양을 본다(`design-system/artifacts.md`). 한 페이지만 쓰는 부품은 화면 캔버스의 그 페이지가 그린다.

### 색

웹은 앱의 직업 테마 없이 라이트 · 다크 둘이다([[ADR-086]] 결정 6). 값은 `globals.css` 에 적고, 웹 디자인 시스템 아티팩트에 그 사본을
올린다(`design-system/artifacts.md`). 이름은 앱과 같은 `--color-*` 규칙이라 `bg-panel` · `text-text-muted` 처럼 앱과 같은 클래스로 칠한다.

| 묶음 | 이름 |
|---|---|
| 면 | `bg` · `panel` · `field` · `hover` · `line` · `popover` · `scrim` |
| 글자 | `text` · `text-muted` · `text-subtle` |
| 서비스 색 | `accent` · `accent-soft` · `accent-ink` · `on-accent`. `on-accent` 는 주색 칠 위의 글자 · 아이콘이고 라이트 · 다크 모두 흰색이다([[ADR-335]] 결정 33) |
| 칠 위 글자 | `white`. 통계 도넛 조각 안 글자 · 알림 숫자 배지 · 완료 체크와 비로그인 홈 스토어 QR 의 바탕이다. 라이트 · 다크가 같다 |
| 알림 배지 | `secondary` · `on-secondary`. 이미 등록한 보스의 `등록됨` 이고, 앱 기본 테마의 secondary 그대로 라이트 · 다크가 같다 |
| 수입 · 지출 · 완료 | `rise` · `rise-soft` · `fall` · `fall-soft` · `success` · `success-soft` |
| 컨트롤 | `control-track` · `control-thumb` · `control-ink-off` |
| 차트 | `donut-slice-0` ~ `4` · `stats-slice-rise-0` ~ `4` · `stats-slice-rise-rest` · `stats-slice-fall-0` ~ `4` · `stats-slice-fall-rest` |
| 그림 위 | `media-surface` · `media-surface-2` · `media-ink` · `media-ink-muted` · `media-clear`. 어두운 그림 위에 서서 라이트 · 다크가 같다. `media-clear` 는 스케줄러 타일의 완료 `CLEAR` 다 |
| 안내 띠 | `settlement-tint` · `settlement-ink` · `settlement-ink-muted` · `settlement-mark`. 본문 맨 위의 점검 · 결산 띠만 쓴다. 앱과 이름 · 값이 같다([[ADR-335]] 결정 39) |
| 스토어 업데이트 배지 | `third-tint` · `third-ink`. 개발 노트 버전 카드의 `스토어 업데이트 필요` 배지이고, 앱 `third` 와 같아 라이트 · 다크가 같다 |

Tailwind 기본 색(`red-500` 등)은 지웠다. 표에 없는 색을 골라 쓰면 라이트 · 다크 한쪽에서만 맞는 색이 생기기 때문이다. 다크 값은
`:root[data-theme='dark']` 에 같은 이름으로 다시 적는다.

`stats-slice-*` · `donut-slice-*` 는 `@theme static` 에 둔다. 코드가 조각 차례로 이름을 이어 붙여(`var(--color-stats-slice-${…})`) 부르고 클래스로는 쓰지
않는다. Tailwind 는 클래스로 쓰지 않은 `@theme` 변수를 빌드에서 지우므로, `static` 이 없으면 라이트에서 그 조각이 검게 칠해진다. 다크는
`[data-theme='dark']` 에 적어 남아 라이트에서만 드러난다. `theme/__tests__/runtime-color-tokens.test.ts` 가 이어 붙여 부르는 변수가
빌드한 CSS 에 남는지 본다.

처음 연 브라우저는 기기 설정(`prefers-color-scheme`)을 따르고, 고른 테마가 `localStorage` 의 `web-theme` 에 있으면 그 값을 쓴다
([[ADR-307]] 결정 10). `THEME_BOOT_SCRIPT` 가 `<head>` 에서 본문보다 먼저 돌아 첫 화면이 다른 색으로 깜빡이지 않는다. 고른 값이 없는
동안은 기기 설정이 바뀌면 따라가고, 다른 탭에서 고르면 이 탭도 바뀐다. 고르는 곳은 설정의 테마 창과 상단 바의 다크 모드 단추다(`features/settings.md` · `navigation.md` 의
`## 웹`). 창은 `적용` 하면, 단추는 누르면 `theme/web-theme.ts` 의 `applyWebTheme` 이 값을 남기고 문서에 바로 건다. 단추는 지금 테마의
반대를 건다. 창의 라이트 · 다크 칸 그림은 지금 테마와 상관없이 그
테마의 색이어야 해서 `theme-preview-*` 색을 따로 둔다. 값은 라이트 · 다크의 `bg` · `panel` · `text` · `accent` 와 같고,
`theme/__tests__/web-theme.test.ts` 가 둘이 같은지 본다.

### 글자와 글꼴

| 항목 | 값 |
|---|---|
| 크기 · 줄 높이 · 굵기 | 앱과 같은 `packages/tokens/typography.cjs` 의 표. 역할마다의 값은 [글자 체계](./design-system/typography.md) 다. Tailwind 기본 계단(`text-4xl` · `font-light` 등)은 생기지 않는다 |
| 글꼴 | Pretendard Variable. npm `pretendard` 의 동적 서브셋(woff2 92개)을 웹과 함께 낸다. 화면에 나온 글자가 든 조각만 받고, 다른 글꼴 서버를 부르지 않는다 |
| 완료 글씨체 | Kalam 700(`font-clear`). 스케줄러 타일의 `CLEAR` 에만 쓴다([[ADR-335]] 결정 7). npm `@fontsource/kalam` 의 라틴 700 하나(woff2 22KB)를 웹과 함께 내고, 그 글자를 그릴 때만 받는다 |

### 모달이 연 동안의 스크롤 잠금

모달이 열리면 `ModalFrame` 이 `<html data-modal-open>` 을 걸어 뒤 페이지의 스크롤을 잠근다([[ADR-335]] 결정 4). 창 위에 창을 열어도
속성은 마지막 창을 닫을 때 걷힌다. 잠그면 브라우저가 페이지 스크롤 막대를 지워 화면이 막대 폭만큼 넓어진다. 그대로 두면 가운데 정렬한
본문이 옆으로 움직인다. 그래서 첫 창이 잠그기 전에 막대 폭(`innerWidth` 에서 문서 폭을 뺀 값)을 재어 `--scrollbar-gap` 에 넣고, 잠긴
동안 `<body>` 가 오른쪽을 그만큼 비운다. 재는 것과 잠그는 것은 창을 그리기 전(`useLayoutEffect`)에 한다. 그린 뒤에 잠그면 넓어진 화면의
가운데로 창이 한 번 옮겨 가기 때문이다.

화면에 고정된 판(`fixed`)은 `<body>` 가 아니라 화면을 기준으로 서서 본문이 비운 폭을 받지 못한다. 오른쪽 끝이나 가운데에 붙는 판은
클래스에서 `--scrollbar-gap` 만큼 오른쪽을 더 띄운다. 떠 있는 단추(`FloatingButton` · `SpeedDial` 의 `right-[calc(1.5rem+var(--scrollbar-gap))]`)와
토스트(`ToastStack` 의 `pr-[calc(1rem+var(--scrollbar-gap))]`)가 그렇다. 잠그지 않은 동안 값은 0 이다. 왼쪽 · 위 좌표로 서는 판(인벤토리 창 ·
팝오버)과 화면을 덮는 막은 움직여 보이지 않아 띄우지 않는다. `theme/__tests__/scroll-lock.test.tsx` 가 오른쪽 끝이나 가운데에 붙는 고정
판을 찾아 모두 띄우는지 본다.

스크롤 막대 자리를 늘 비워 두는 `scrollbar-gutter: stable` 은 쓰지 않는다. 비워 둔 자리는 어두운 막이 덮지 못해 문서 바탕색으로만
칠할 수 있는데, 맥의 Chromium 에서 그 색이 막을 겹친 색보다 진하게 그려져 오른쪽 끝에 띠가 남았다.

### 커서

웹의 커서는 사용자가 준 메이플 커서다([[ADR-335]] 결정 32). 그림은 `public/cursors/` 에 있다.

| 커서 | 그림 · 핫스팟 | 쓰는 곳 | 변수 · 클래스 |
|---|---|---|---|
| 기본 | `arrow.png` 25 × 29 · (0, 0) | 아래 자리를 뺀 모든 곳 | `--default-cursor` |
| 글자 칸 | `text.png` 11 × 20 · (4, 9) | 막히지 않은 `input` · `textarea`, 칸을 감싼 줄 | `--text-cursor` · `cursor-maple-text` |
| 손가락 | `link.png` 32 × 30 두 장 · (1, 2) | 막히지 않은 단추 · 링크, 그 밖의 누르는 곳(계정 고르기 줄 · 드롭 연출 판 · 수입 내역 도넛 조각) | `--pointer-cursor` · `cursor-maple-link` |
| 잡기 | `move.png` 43 × 36 세 장 · (9, 10) | 인벤토리 창의 머리 | `--move-cursor` · `cursor-maple-move` |

모든 자리는 커서를 바로 적지 않고 변수를 읽는다. 기본 · 글자 칸 · 단추 · 링크는 `globals.css` 의 기본 층 규칙으로, 나머지는 그 자리의
클래스로 읽는다. 기본 층은 문서(`:root`)에 기본 커서를 걸고 모든 요소가 그것을 이어받게 한다. 브라우저 기본 스타일이 `label` ·
`select` · 막힌 단추 · 체크 칸에 시스템 화살표를, 글자 칸에 시스템 I 를 다시 걸기 때문이다. 클래스는 기본 층보다 위라 단추에 달아도
이긴다. 캐릭터 관리의 끌어 옮기는 손잡이와 스케줄 창에서 끄는 보스 초상은 `cursor-grab` 의 시스템 커서 그대로다. 스크롤 막대 위도 브라우저의
시스템 화살표다. 페이지 막대는 브라우저가 페이지 위에 덧그려 그 위에 그림 커서를 그릴 수 없어, 막대 커서는 두지 않았다.

Tailwind v4 의 기본 스타일은 단추 커서를 화살표로 두어, 기본 층 규칙이 없으면 모든 단추가 화살표로 보인다. 단추마다 클래스를 달면 빠뜨린
단추가 생긴다. 막힌 단추는 누를 수 없어 기본 커서다.

기본 · 글자 칸은 한 장이라 CSS `cursor: url(...)` 로 브라우저가 그린다. 그림은 원본 32 × 32 에서 투명한 여백을 잘라 냈다.
Chrome 은 그림이 스크롤 막대를 뺀 화면 안에 다 들어오지 않는 CSS 커서를 시스템 커서로 바꾸어, 여백이 있으면 화면 오른쪽 · 아래 끝에서
그만큼 일찍 바뀌기 때문이다. 여백을 잘라도 그림 크기만큼은 남아, 기본 화살표는 막대 앞 24px · 화면 아래 28px, 글자 칸은 막대 앞
6px 에서 시스템 커서가 된다. 그 띠에서는 아래처럼 `AnimatedCursor` 가 같은 그림을 그린다.

손가락 · 잡기는 여러 장이라 CSS 로 걸 수 없어 `AnimatedCursor` 가 그린다. 레이아웃에 하나 서서 마우스를 따라다니는 판이다.

- 그림을 모두 받으면 `<html data-animated-cursor>` 를 건다. 그러면 `--pointer-cursor` · `--move-cursor` 가 `none` 이 되어 그 자리의 시스템
  커서가 숨는다. 받는 동안과 받지 못한 때는 시스템 손가락 · 잡기 커서 그대로다.
- 마우스 밑 요소의 커서가 `none` 일 때만 판이 선다. 어느 그림인지는 같은 요소의 `--animated-cursor`(`arrow` · `text` · `link` · `move`)로
  고른다. 그래서 커서 변수를 읽는 규칙은 모두 `--animated-cursor` 를 함께 적는다. 기본 층의 규칙과 `cursor-maple-text` ·
  `cursor-maple-link` · `cursor-maple-move` 클래스가 둘을 함께 건다. Tailwind 에 이미 있는 `cursor-text` · `cursor-move` 와 겹치지 않게
  이름에 `maple` 을 넣었다. `cursor-` 뒤 괄호에 변수만 적는 Tailwind 클래스는 종류를 적지 못해 쓰지 않는다.
- 기본 · 글자 칸 자리에서는 Chrome 이 시스템 커서로 바꾸는 자리보다 16px(`EDGE_LEAD`) 앞에서 `<html data-cursor-edge>` 를 건다. 그러면
  `--default-cursor` · `--text-cursor` 도 `none` 이 되어 그 자리의 판(`arrow` · `text`)이 선다. 바꾸는 자리는 그림 크기와 핫스팟으로
  셈한다. Chrome 은 마우스가 움직이면 커서를 먼저 정하고 그다음 페이지에 알려, 띠에 들어간 뒤에 걸면 들어간 그 한 번은 시스템 커서가
  보이기 때문이다. 띠를 나가는 그 한 번은 속성을 걷기 전의 판을 그대로 두고 다음 움직임에서 숨긴다. 바로 숨기면 그 한 번은 커서가
  하나도 없다. 마우스가 창 밖으로 나가도 속성은 두어, 띠로 다시 들어오는 첫 움직임에도 시스템 커서가 보이지 않게 한다.
- 스크롤 막대 위에서는 판을 세우지 않는다. 페이지 막대(`<html>` 의 `clientWidth` · `clientHeight` 밖)와 창 · 목록 안의 막대 모두 브라우저가
  시스템 화살표를 그리기 때문이다.
- 판은 핫스팟만큼 왼쪽 위로 당겨 놓는다. `globals.css` 의 종류별 애니메이션(`link-cursor` · `move-cursor`)이 그림의 장 수와 빠르기대로
  프레임을 넘긴다. 한 장짜리(`arrow` · `text`)는 넘기지 않는다. 픽셀 그림이라 `image-rendering: pixelated` 로 늘린다. 모션 줄이기를 켜면
  첫 장에 멈춘다.
- 터치로 누를 때와 마우스가 창 밖으로 나가면 숨는다. 누르거나 키를 치거나 스크롤하면 한 프레임 뒤에 마우스 자리의 요소를 다시 본다.
  마우스를 움직이지 않아도 창이 열리고 닫히거나 단추가 막혀 밑의 요소가 바뀌기 때문이다.
- 창 · 토스트(`z-[60]`)보다 위인 `z-[100]` 에 선다.

### 페이지 틀

모든 페이지는 `PageFrame` 하나로 쌓는다. 틀은 폭을 좁음(600 미만) · 중간(600 ~ 1023) · 넓음(1024 이상) 세 구간으로 나눈다([[ADR-335]]
결정 37). `<head>` 의 스크립트(`frame/frame-boot.ts` 의 `FRAME_BOOT_SCRIPT`)가 첫 그림 전에 스크롤 막대를 뺀 창 폭으로 `<html data-frame>`
에 구간을 걸고, CSS 의 `phone:` · `mid:` 변형이 배치를 바꾼다. 아무 변형이 없는 클래스가 넓음이다.

넓음은 본문 1200 과 양옆 여백 24 까지만 넓어지고, 창이 그보다 좁으면 본문 폭이 줄어든다([[ADR-335]] 결정 20).

| 위에서부터 | 넓음 | 중간 | 좁음 |
|---|---|---|---|
| 위 여백 | 24 | 24 | 없다 |
| 양옆 여백 | 24 | 24 | 없다. 머리 · footer 와 페이지 본문이 양옆 16 을 둔다 |
| 상단 바(`WebTopBar`) | 86. 2차 메뉴가 없는 페이지도 같다([[ADR-335]] 결정 27) | 140(로고 줄 46 · 8 · 캡슐 46 · 8 · 2차 메뉴 32) | 머리 56. 하위 페이지를 보고 있으면 그 아래 2차 메뉴 줄(위 4 · 접힌 줄 40 · 아래 8) |
| 공지 줄(`WebNoticeBar`) | 위 13 · 높이 54 · 아래 19. 앱 공지가 없어도 자리는 그대로 둔다 | 넓음과 같다. 창 700 미만은 발행일을 뺀다 | 없다 |
| 맨 위 광고 | 970 × 90 · 아래 19 | 728 × 90(창 776 미만은 468 × 60) · 아래 19 | 머리 아래 12 에 320 × 100 · 아래 12 |
| 본문 끝 광고 | 없다 | 본문 아래 48 에 맨 위와 같은 크기 | 본문 아래 48 에 300 × 250 |
| footer(`WebFooter`) | 본문 아래 48. 단풍잎 칸은 footer 위끝에서 228 아래에 높이 120 이다 | 넓음과 같다 | 본문 아래 48. 세 열을 두 열로 접는다. 단풍잎 칸은 footer 위끝에서 430 아래다(저작 고지가 두 줄이면 448) |

광고 자리는 그 자리의 광고 단위 ID 를 넣고 빌드했을 때만 있다([광고](../features/ads.md) 의 `## 웹`). 맨 위 자리는 광고를 띄우지 않는
페이지에도 비워 두고, 본문 끝 자리는 그런 페이지에 두지 않는다. 중간 틀의 맨 위 자리가 468 × 60 인지는 부팅 스크립트가 `data-frame-ad` 에
함께 건다(`ad-468:` 변형).

상단 바부터 본문까지를 묶은 판은 화면 높이에서 넓음 · 중간은 300(위 여백 24 · footer 위 여백 48 · 단풍잎 칸 위끝 228), 좁음은 478(footer 위
여백 48 · 단풍잎 칸 위끝 430)을 뺀 높이보다 짧지 않고, 본문이 남는 높이를 채운다. 내용이 짧아도 스크롤 맨 위에서 단풍잎 칸이 보이지 않게
하려는 것이다([[ADR-335]] 결정 8). 고정 값으로 두면 더 큰 화면에서 단풍잎 칸이 올라온다. 본문 위치를 식에 넣지 않아, 상단 바 높이와 맨 위
광고 자리가 구간과 페이지마다 달라도 같은 식이다.

틀의 바깥 판은 창 밖으로 나간 것을 자른다(`overflow-x: clip`). 본문 밖 여백에 그리는 것(파티 스케줄 보드의 화살표 · 통계 단상 그림의 투명한 테두리)은
여백이 모자라면 창 끝에서 잘린다([[ADR-335]] 결정 20). 자르지 않으면 이것들이 문서 폭을 늘려, 넘겨도 빈 곳만 나오는 가로 스크롤이
생긴다. `hidden` 이 아니라 `clip` 이라 바깥 판이 스크롤 상자가 되지 않고, 거래 내역의 필터 카드처럼 `sticky` 로 붙는 것이 그대로 창에 붙는다.

창(`ModalFrame`)은 모든 구간에서 가운데 창이다. 폭 400 · 480 · 720 이 화면 폭에서 양옆 16 을 뺀 폭보다 넓으면 그 폭으로 줄어든다.

아이폰 · 아이패드의 Safari 는 글자가 16 보다 작은 입력칸에 들어가면 화면을 키우고 키보드를 내려도 되돌리지 않는다. `<head>` 의 스크립트
(`frame/ios-viewport.ts` 의 `IOS_VIEWPORT_SCRIPT`)가 그 기기에만 `maximum-scale=1` 을 적은 `viewport` 를 하나 더 달아 막는다. 두 손가락으로 키우는
것은 그대로 된다([[ADR-335]] 결정 37).

footer 는 로고와 소개 한 줄, `안내` · `문의 · 버그 제보` · `앱 받기` 링크 열, 저작권과 NEXON 출처 · 비제휴 고지, 흩뿌린 단풍잎 열다섯이다.
바깥 주소는 앱과 같은 core 의 `constants/links.ts` 에서 가져오고 새 탭에서 연다. `안내` 칸의 `개발 노트` · `NOTICE` · `자주 묻는 질문` 은
웹의 페이지로 가는 링크다(`features/settings.md` 의 `### 공지 · 개발 노트 · 자주 묻는 질문 페이지`). 단풍잎은 `accent` 색이고, 자리 · 크기 · 각도 · 불투명도는 Figma 의 `WebFooter` 에서 옮긴 값이다.
좁은 폭은 링크 열을 로고 아래에 두 열(`안내` · `문의 · 버그 제보`, 그 아래 `앱 받기`)로 두고 저작권과 고지를 두 줄로 쌓는다. 중간 폭은
넓은 폭과 같고, 한 줄에 들어가지 않으면 링크 열을 로고 아래로 내린다.

## 테스트

규칙이 문서에만 있으면 다음 화면에서 조용히 어긋난다. 그래서 화면 전체를 훑는 정책 테스트로 지킨다.

| 파일 | 지키는 규칙 |
|---|---|
| `apps/mobile/src/__tests__/press-dim-policy.test.ts` | 앱의 어떤 것도 누르는 동안 흐려지지 않는가 |
| `components/__tests__/layer-dependencies.test.ts` | 계층 의존 방향 |
| `apps/mobile/src/__tests__/require-cycle-policy.test.ts` | 배럴을 거친 순환 import |
| `apps/mobile/src/__tests__/font-scaling-policy.test.ts` | `Text` · `TextInput` 직접 import 금지, SVG 글자의 배수 |
| `apps/mobile/src/__tests__/typography-policy.test.ts` | 글자 크기 · 굵기가 표에 있는가, 임의 크기를 쓰지 않는가 |
| `apps/web/src/__tests__/pill-weight-policy.test.ts` | 웹: 알약 버튼 · 배지 · 세그먼트에서 700 을 쓴 곳이 [글자 체계](./design-system/typography.md) 의 `배지의 두께` 에 있는 것뿐인가, 14 이하의 버튼 글자가 700 인 곳이 고른 메뉴 · 행 금액뿐인가, 체크 상자와 스위치 줄의 이름이 600 인가 |
| `apps/mobile/src/__tests__/text-input-height-policy.test.ts` | 치는 칸의 높이 |
| `apps/mobile/src/__tests__/sticky-policy.test.ts` | 고정 영역 금지 |
| `apps/mobile/src/__tests__/page-header-title-row-policy.test.ts` | 제목 줄과 헤더 경계 |
| `apps/mobile/src/__tests__/{top,bottom}-safe-area-policy.test.ts` | 화면이 인셋을 직접 읽지 않는가 |
| `apps/mobile/src/__tests__/mask-policy.test.ts` | 마스크 라이브러리 패치 |
| `apps/mobile/src/__tests__/period-stepper-policy.test.ts` | 기간 이동 줄을 화면이 직접 그리지 않는가 |
| `apps/web/src/theme/__tests__/theme-boot.test.ts` | 웹: 고른 테마가 없으면 기기 설정을, 있으면 그 값을 거는가. 저장소를 못 읽는 브라우저 · 기기 설정 바뀜 · 다른 탭에서 고름 |
| `apps/web/scripts/__tests__/check-export.test.mjs` | 웹: 내보낸 파일이 다른 출처의 스크립트 · 스타일시트 · CSS url 을 부르지 않는가, Google 광고 스크립트는 광고를 띄우는 페이지에만 있는가, 테마 스크립트가 `<head>` 에 있는가 |
| `apps/web/src/theme/__tests__/cursors.test.ts` | 웹: 빌드한 CSS 에서 기본 · 글자 칸 커서가 그림 파일을 가리키는가, 그 그림에 투명한 여백이 없는가, 그 그림 · 핫스팟이 `AnimatedCursor` 의 판과 같은가, 브라우저 기본 스타일이 다시 거는 시스템 커서를 덮는가, 손가락 · 글자 칸 · 기본 커서를 변수 없이 바로 적은 규칙이 없는가, 커서 변수를 읽는 규칙마다 그림 종류를 적는가, 막힌 단추에 손가락이 걸리지 않는가, 화면 끝 속성이 기본 · 글자 칸 변수를 숨기는가 |

부품마다의 테스트는 각 ADR 의 `테스트` 표에 있다.
