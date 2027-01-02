# 내비게이션

화면이 어떻게 쌓이고 오가는지, 메뉴가 무엇을 보여 주는지를 다룬다. 앱과 웹은 같은 묶음 다섯을 같은 이름으로 쓰고, 앱은 하단바로 웹은
상단 바로 오간다. 앱의 것은 `## 앱`, 웹의 것은 `## 웹` 에 있다([[ADR-003]] 결정 11).

앱을 이렇게 만든 이유는 [[ADR-059]] 에 있다. 화면 안의 스크롤과 하단 여백은 [[ADR-063]], 화면마다 배경을 그리는 방법은 [[ADR-055]] 에
있다. 웹의 주소는 [[ADR-307]] 결정 9, 상단 바는 [[ADR-335]] 결정 27 · 36 · 37 에 있다.

## 관련 소스

앱과 웹이 함께 쓰는 소스다. 파일마다의 패키지는 [architecture.md](./architecture.md) 의 디렉터리에 있다.

| 파일 | 하는 일 |
|---|---|
| `navigation/route-names.ts` | 탭 · 레이어 라우트 이름 타입(`TabRouteName` · `LayerRouteName`). 하단바 순서처럼 core 의 로직이 쓴다 |
| `navigation/bar-groups.ts` | `BAR_GROUPS` 표(칸과 기본 순서) · `BarOrder` 와, 누름을 `BarIntent` 로 바꾸는 순수 함수 |

## 앱

### 관련 소스

| 파일 | 하는 일 |
|---|---|
| `navigation/AppNavigation.tsx` | `NavigationContainer`. 알림을 눌렀을 때 공지 상세와 파티 약속 화면으로 보내고, 업데이트 안내와 월드 이전 안내 모달을 띄운다 |
| `navigation/RootNavigator.tsx` | 루트 스택. 진입 전에는 온보딩 화면 다섯, 진입 뒤에는 `Main`(`LayerStack`)과 하위 페이지 스물다섯 |
| `navigation/LayerStack.tsx` | 그룹 행과 하위 행을 레이어로 하나씩 쌓는 스택. `layout` 에서 하단바와 `BottomBarOverlayHost` 를 그린다 |
| `navigation/bar-focus.ts` | 바가 다시 보일 때 렌즈 항목 줄을 다시 뜨게 하려고 `LayerStack` 과 바가 나눠 쓰는 자리 |
| `navigation/tab-layer-props.tsx` | 레이어 안 탭 내비게이터 셋이 함께 쓰는 props(`backBehavior="none"`, 바 숨김, 배경). 탭 화면마다 `PageVisitBoundary` 를 둔다 |
| `navigation/current-page.ts` | 층 스택이 지금 보여 주는 탭 페이지. 하위 페이지가 쌓여도 바뀌지 않는다. `LayerStack` 의 바가 쓰고, 탭 화면 감싸개와 관리 화면이 읽는다 |
| `navigation/PageVisitBoundary.tsx` | 탭 페이지를 떠나면 그 화면에 알려 세부 상태를 처음 값으로 돌리는 감싸개 |
| `packages/core/features/page-visit/page-state.ts` | 떠남을 알리는 곳(`PageVisitContext`) · 떠나면 처음 값으로 돌아가는 상태(`usePageState`) · 떠날 때 부르는 훅(`usePageLeave`) · 떠날 때 저장된 값을 다시 읽게 하는 훅(`usePageVisit`) |
| `navigation/layer-swipe.ts` | 가장자리 스와이프로 닫히기 시작한 층. `LayerStack` 이 적고, 바가 그 아래 층의 페이지를 그린다(`barPagesOf`) |
| `navigation/push-screen-options.ts` | `PUSH_SCREEN_OPTIONS`(하위 페이지) · `LAYER_SCREEN_OPTIONS`(바 행의 층). 두 스택이 같은 전환과 제스처를 쓰게 하는 상수. 안드로이드의 층만 움직임 없이 바뀐다 |
| `navigation/routes.ts` | `ROUTE_TABLE`, `INITIAL_TAB_ROUTE`, `LAYER_STACK_ID`. 줄마다 그 화면의 종류(`screenKind`. 기록을 적는 화면 `record` · 보기만 하는 화면 `view` · 기록과 상관없는 화면 `other` · 앱을 열기 전의 화면 `entry`)가 있고, `screenKindOfRoute` 가 화면 이름으로 찾는다. `AppNavigation` 이 서 있는 화면의 종류를 `features/screen-kind/kind.ts` 에 넣는다([[ADR-575]] 결정 1). 라우트 이름 타입은 `navigation/route-names.ts` 에서 다시 내보낸다 |
| `navigation/page-from-layer-state.ts` | `LayerStack` 상태에서 지금 페이지를 읽는다 |
| `navigation/tab-navigate.ts` | 페이지 이름을 두 단계로 중첩된 이동 인자로 바꾼다 |
| `navigation/scroll-to-top.ts` | 라우트 이름별 맨 위 스크롤 함수 표 |
| `navigation/navigation-theme.ts` | react-navigation 이 칠하는 배경 · 카드 · 테두리 색을 테마에서 가져온다 |
| `navigation/LedgerLoadingModal.tsx` | 수입·지출 레이어가 데이터를 오래 불러올 때 띄우는 모달 |
| `components/organisms/BottomBar/BottomBar.tsx` | 타입 검사가 보는 하단바 입구. iOS 바를 다시 내보낸다. 앱 번들과 jest 는 플랫폼별 파일을 고르고, jest 는 iOS 파일이다 |
| `components/organisms/BottomBar/BottomBar.ios.tsx` | iOS 하단바 그리기와 누르기 · 끌기 처리. 행이 바뀌면 두 행이 겹쳐 바뀌고, 누르는 동안 렌즈를 띄운다 |
| `components/organisms/BottomBar/BottomBar.android.tsx` | 안드로이드 하단바. 행을 모두 미리 마운트해 두고, 누른 결과를 제스처 워크릿이 UI 스레드에서 바로 그린다. 페이지가 바뀐 커밋을 곧바로 UI 스레드에 넘긴다. 알약 · 끌기 · 스프링은 없다 |
| `components/organisms/BottomBar/bar-types.ts` | 두 플랫폼 바가 함께 받는 props 와 이동(`BarNavigation`) 타입 |
| `components/organisms/BottomBar/bar-motion.ts` | 누르기 · 끌기 · 놓기 판정과 스프링 값. 칸 자리 계산(`slotAt`)은 안드로이드 바도 쓴다 |
| `components/organisms/BottomBar/BarLens.tsx` | iOS 의 렌즈 캔버스 |
| `components/organisms/BottomBar/lens-shader.ts` | 렌즈의 Skia 셰이더와, 테마 바 색을 그 uniform 값으로 바꾸는 함수. 테스트가 같은 셰이더를 CanvasKit 으로 그린다 |
| `components/organisms/BottomBar/lens-images.tsx` | 렌즈가 휘는 그림(항목 줄 · 테마로 그린 렌즈 뒤 그림)을 만드는 훅 |
| `components/organisms/BottomBar/lens-snapshot.ts` | 렌즈 그림을 언제 만들고 언제 쓰는지의 판정 |
| `components/organisms/BottomBar/bar-symbol.ios.tsx` · `bar-symbol.android.tsx` | 일곱 칸의 플랫폼 그림. iOS 는 SF Symbols(`assets/bar-sf/`), 안드로이드는 lucide 와 직접 그린 아이콘 |
| `components/organisms/BottomBar/BarGlyph.tsx` | 칸 하나의 아이콘 · 라벨. 바와 미리보기가 같이 쓴다 |
| `components/organisms/BottomBar/BarPreview.tsx` | 설정의 하단 탭 순서 페이지가 그리는 바 한 행의 그림 |
| `components/organisms/BottomBar/bar-shape.ts` | 바와 미리보기가 같이 쓰는 알약 그림자 |
| `lib/theme/floating-plate.ts` | 바 판의 색 · 유리 색 · 그림자와 ← 원의 누름 값(커지는 몫 · 누름 바탕 · 스프링). 화면 머리의 원 버튼(`HeaderButton`)과 같이 쓴다. 머리 원은 커지는 몫의 절반을 쓴다 |
| `components/organisms/BottomBar/bar-colors.ts` | 테마에서 바 색과 렌즈 모양 값(판 끝선 · 렌즈 끝선 · 그림자 등)을 계산한다 |
| `components/organisms/BottomBar/bar-store.ts` | 그룹마다 마지막으로 보던 하위(`lastSub`) |
| `features/bar-order/config.ts` · `features/bar-order/store.ts` | 사용자가 정한 바 순서를 표에 맞춰 읽고 저장한다([[ADR-152]]) |
| `components/organisms/BottomBar/double-tap.ts` | 두 번 누름 판정(`isSecondTap`, 300ms) |
| `components/organisms/BottomBar/BottomBarOverlay.tsx` | 화면이 띄우는 것을 바 위에 그리는 포털([[ADR-062]]) |
| `lib/bottom-bar-metrics.ts` | 창 폭과 바 아래 끝의 자리(플랫폼 · 하단 안전영역 · 3버튼 내비게이션 바 여부)에서 바 치수를 계산한다. 행의 칸 · 알약 배치와 오른쪽 레일 화면의 세로 막대 치수도 여기서 계산한다 |
| `hooks/useBarBottomEdge.ts` | 바 아래 끝의 자리를 정하는 기기 값을 모은다. 바와 콘텐츠 끝 여백 · 페이드 · 토스트 · FAB · 팝오버가 같은 값을 본다 |
| `apps/mobile/patches/expo-glass-effect+57.0.5.patch` | 유리의 색 · 명암을 애니메이션 없이 바꾸는 패치. 테마를 고르는 순간 바도 바뀐다 |
| `hooks/useButtonNavigation.ts` | 아래에 3버튼 내비게이션 바가 있는지 낸다. 로컬 모듈 `app-system-bars` 가 안드로이드에 묻는다 |
| `hooks/useOpenTab.ts` | 화면이 페이지 이름으로 탭을 연다 |
| `hooks/useScreenNavigation.ts` · `hooks/useSettingsNavigation.ts` | 화면이 하위 페이지를 열고 닫는다(둘은 같은 훅) |
| `hooks/useScrollToTop.ts` | 맨 위 스크롤 함수를 등록하거나 부른다 |
| `hooks/useRootBackToBackground.ts` | 안드로이드에서 되돌아갈 화면이 없을 때 뒤로 가기를 받아 백그라운드로 보낸다 |
| `hooks/useScreenFocused.ts` | 이 화면이 지금 보이는지. 내비게이터 밖이면 늘 `true` |
| `hooks/useRunAfterTransition.ts` | 담은 스택의 다음 전환이 끝난 뒤 일을 한 번 부른다. 전환 이벤트가 없으면 시간 제한 뒤에 부르고, 내비게이터 밖이면 바로 부른다 |
| `hooks/useUnsavedChangesGuard.ts` | 저장하지 않은 초안이 있는 동안 이 화면을 빼는 이동을 `usePreventRemove` 로 막고 확인 창을 띄운다. 보스 관리 · 컨텐츠 관리가 쓴다([[ADR-034]] 결정 10) |
| `native/haptics.ts` | `tapFeedback()` · `selectionFeedback()` |

### 화면 구조

```
RootStack
├─ (진입 전) SignIn · CharacterSetup · MvpGradePick · MvpGradeConfirm
└─ (진입 뒤)
   ├─ Main (LayerStack)
   │   ├─ Groups        Today · Utility · Settings
   │   ├─ ScheduleSubs  Appointments · Content · Boss
   │   ├─ LedgerSubs    Profit · Cashbook · Stats · Inventory
   │   └─ BottomBar
   └─ 하위 페이지 스물다섯
```

진입 전과 진입 뒤에는 `useAppEntryStore` 의 `stage` 에 따라 화면 목록 자체가 바뀐다. 진입한 뒤에는 온보딩으로 돌아가는
히스토리가 없다([[ADR-026]]). 앱은 `Groups` 의 `Today` 에서 시작한다.

| 하위 페이지 | 라우트 |
|---|---|
| 컨텐츠 관리 · 보스 관리 | `ContentManage` · `BossManage` |
| 드롭 히스토리 · 아이템 가격 입력 | `DropHistory` · `DropPrice` |
| 파티 시간 정하기(파티 스케줄의 ＋ 위 버튼) | `PartyTime` |
| 거래 내역(가계부 머리의 `거래 내역`) | `TradeHistory` |
| 개발 노트 | `SettingsReleaseNotes` |
| 앱 정보 및 계정 | `SettingsAbout` |
| 캐릭터 관리 | `SettingsCharacters` |
| 계정 목록 · 계정 상세 | `SettingsAccounts` · `SettingsAccountDetail` |
| 테마 · 글자 크기 · 하단 탭 순서 | `SettingsTheme` · `SettingsTextSize` · `SettingsBarOrder` |
| 공지 목록 · 알림 설정 · 공지 상세 | `SettingsNotices` · `SettingsNoticeAlerts` · `SettingsNoticeDetail` |
| MVP 등급 · 등급 이력 | `SettingsMvpGrade` · `SettingsMvpGradeHistory` |
| 설정(더보기 머리의 톱니바퀴) | `AppSettings` |
| 판매 분배금 계산기 | `UtilityItemSplit` |
| MASPI · 아이템 상세 | `UtilityMaspi` · `UtilityMaspiItem` |
| 주간 보스 수입 계산기 · 계산 기록 | `UtilityBossProfitCalculator` · `UtilityBossProfitCalculatorRecords` |

### 하단바

| 그룹 | 라벨 | 하위 행 |
|---|---|---|
| `today` | today | 없음 |
| `schedule` | 스케줄러 | 파티 스케줄 · 컨텐츠 · 보스 |
| `ledger` | 수입·지출 | 보스 수입 · 가계부 · 통계 · 인벤토리 |
| `utility` | 유틸리티 | 없음 |
| `settings` | 더보기 | 없음 |

표의 순서는 기본 순서다. today 는 맨 왼쪽, 더보기는 맨 오른쪽에 고정이고, 가운데 세 그룹과 두 하위 행의 순서는
설정의 `하단 탭 순서` 에서 바꾼다. 앱은 순서와 관계없이 today 에서 시작한다([[ADR-152]]).

| 누른 것 | 지금 위치 | 일어나는 일 |
|---|---|---|
| 하위가 있는 그룹 | 그룹 행 | 그 레이어가 열리고 바가 하위 행으로 바뀐다. iOS 는 레이어가 오른쪽에서 밀려 들어오고, 안드로이드는 움직임 없이 바로 바뀐다. 마지막으로 보던 하위가 열리고, 없으면 사용자가 정한 순서의 맨 왼쪽 하위가 열린다 |
| 하위가 없는 그룹 | 그룹 행 | 같은 레이어 안에서 바로 바뀐다. 전환 없음 |
| 하위 | 하위 행 | 같은 레이어 안에서 바로 바뀐다. 스택이 자라지 않는다 |
| ← | 하위 행 | 그 그룹에 들어오기 전 화면으로 돌아간다. iOS 가장자리 스와이프와 안드로이드 뒤로 가기도 같다. 스와이프는 시작하는 순간 바가 아래 층의 행으로 바뀌고, 취소하면 돌아온다 |
| 활성 항목 두 번(300ms 안) | 어디서나 | 그 화면을 맨 위로 스크롤한다 |
| 활성 항목 한 번 | 어디서나 | 아무 일도 없다 |

탭 이동과 ← 는 `tapFeedback()` 햅틱을 낸다. 활성 항목을 누를 때와 맨 위로 스크롤할 때는 내지 않는다.

하위 페이지가 열리면 바는 아래 화면과 함께 왼쪽으로 밀려 나간다. 키보드가 떠 있는 동안에는 바를 그리지 않는다.

### 이동 방법

| 하려는 것 | 쓰는 것 |
|---|---|
| 하위 페이지 열기 · 닫기 | `useScreenNavigation()` 의 `navigate(라우트)` · `goBack()` |
| 다른 탭 열기 | `useOpenTab()(페이지, 파라미터)`. 그룹 페이지로 가면 `Groups` 까지 되돌아간 뒤 연다. 하위 페이지에서 부르면 그 하위 페이지를 빼고 아래의 `Main` 으로 되돌아간다(`pop`) |
| 화면 안 버튼으로 맨 위 스크롤 | `useScrollToTop()` |
| 컨테이너 밖에서 이동(알림 탭) | `AppNavigation` 의 `navigationRef`. 목적지가 화면 목록에 생긴 뒤에 push 한다 |

하위 페이지를 더할 때 고칠 곳은 `routes.ts` 의 `ROUTE_TABLE` 한 줄과 `RootNavigator.tsx` 의 `STACK_SCREENS` 한
줄이다. `STACK_SCREENS` 가 `Record<StackRouteName, …>` 이어서 하나만 고치면 컴파일이 안 된다. `ROUTE_TABLE` 의 줄은 화면의 종류
(`screenKind`)를 꼭 적어야 한다. 종류에 따라 서버에서 받는 때가 달라서([[ADR-575]]), 빠뜨린 화면이 없게 필수 칸으로 두었다.

### 페이지를 떠나면

← 로 돌아가면 들어오기 전의 페이지가 다시 보이지만, 그 페이지의 세부 상태는 처음으로 돌아가 있다. 방문 기록만 남고
페이지 안에서 고른 것은 남지 않는다([[ADR-059]] 결정 16).

| 남는 것 | 처음으로 돌아가는 것 |
|---|---|
| 층 스택(어느 페이지를 거쳐 왔는지) · 그룹마다 마지막으로 보던 하위(`lastSub`) | 고른 캐릭터 · 탭 · 기간 · 필터 · 펼친 행 · 스크롤 |

- 떠난다는 것은 층 스택이 보여 주는 탭 페이지(`navigation/current-page.ts`)가 다른 페이지로 바뀌는 것이다. 옆 탭으로
  옮기기, 다른 그룹으로 가기, ← 로 층을 빼기가 모두 그렇다.
- 하위 페이지(컨텐츠 관리 · 드롭 히스토리 · 테마 등)는 루트 스택에 쌓여서 아래 페이지를 떠난 것이 아니다. 하위 페이지에서
  돌아오면 보던 그대로다.
- 떠난 탭 화면은 마운트해 둔 채 세부 상태만 처음 값으로 돌린다. `PageVisitBoundary` 가 떠났다고 알리면 `usePageState` 로 든 상태는
  처음 값으로, `ScreenScroll` 은 맨 위로 돌아간다. 화면 밖 스토어에 든 상태(컨텐츠 탭 · 보스 필터 · 보스 수익 기간 · 고른 캐릭터 ·
  today 공유 메이플 ID)는 그 화면이 `usePageLeave` 로 돌린다. 처음 값 그대로인 상태는 다시 그려지지 않는다. 화면을 다시 마운트하거나
  통째로 다시 그리면 되풀이할수록 앱이 느려진다.
- 탭 화면과 그 안의 부품에 상태를 더할 때는 `useState` 대신 `usePageState` 를 쓴다. 떠나도 남아야 하는 상태면
  `navigation/__tests__/page-state-policy.test.ts` 의 목록에 까닭과 함께 적는다.
- 옆 탭으로 옮겨 가려진 페이지는 바 움직임이 끝난 뒤(680ms), 위에 층이 밀려 들어와 가려지는 페이지는 전환이 끝난 뒤에 처음 값으로
  돌린다. 바로 돌리면 바 알약이 움직이는 동안(안드로이드는 새 페이지를 처음 그리는 동안) 다시 그리는 일이 겹쳐 바가 끊긴다. 그 전에
  돌아오면 돌리지 않는다. 빠지는 층의 페이지는 곧 언마운트되므로 돌리지 않는다.
- 층을 나갔다 들어와 화면이 새로 마운트돼도 이미 알린 실패 토스트는 다시 띄우지 않는다. 실패 토스트 훅은 알린 실패를 모듈에 기억한다.
- 앱을 완전히 끄고 다시 켜면 내비게이션 상태와 `lastSub` 를 저장하지 않으므로 today 에서 시작하고 방문 기록이 없다.
  위의 세부 상태도 저장하지 않는다.

### 하단바 치수

| 값 | 계산 |
|---|---|
| 폭 | `min(창 폭 − 42, 420)`, 남는 폭은 좌우로 나눈다 |
| 높이 | 62 |
| 위치 | iOS 는 바 아래 끝이 화면 아래에서 좌우 최소 여백과 같은 21(시스템 탭 바와 같은 자리). 안드로이드는 하단 안전영역(최소 34) 바로 위이고, 3버튼 내비게이션 바 위에서는 21 을 더 띄운다 |
| 안쪽 여백 · 알약 | 여백 4, 알약 높이 54, 알약 폭은 그룹 행 칸 폭 + 9. 칸 폭은 `(폭 − 17) ÷ 5` |
| 하위 행 | ← 원(지름 54)이 바 왼쪽에 간격 8 로 따로 서고, 바는 남은 폭을 네 칸으로 나눈다 |
| 아이콘 · 라벨 | 아이콘 칸 25, 간격 3, 라벨 10pt · 600(시스템 글자 크기를 따르지 않는다) |

오른쪽 레일 화면(`design-system.md` 의 `화면 크기`)에서는 바를 세로 막대로 세워 오른쪽 안전영역에 둔다. 가로 바의 왼쪽에서
오른쪽 순서가 막대의 위에서 아래 순서이고, 하위 행은 ← 원이 막대 위에 따로 선다([[ADR-191]] 결정 4).

| 값 | 계산 |
|---|---|
| 폭 · 칸 | 폭 64, 막대 길이는 칸 56 다섯과 여백(56 × 5 + 4 × 2 = 288) |
| 위치 | 가로는 오른쪽 안전영역의 가운데, 세로는 아래 끝이 아래쪽 안전영역 바로 위 |
| 안쪽 여백 · 알약 | 여백 4, 알약 두께 56. 알약 길이와 칸 간격은 가로 바와 같은 식(`(길이 − 17) ÷ 5`, 알약은 + 9)이다 |
| 하위 행 | ← 원(지름 54)이 막대 위에 간격 8 로 서고, 막대는 남은 길이를 네 칸으로 나눈다 |
| 아이콘 · 라벨 | 가로 바와 같다 |

재질은 iOS 26 이상에서 바 `GlassView`(`regular`) · ← 원 `clear` 이고, 그 밖에서는 불투명 판에 그림자다. 쉬는 알약은 iOS
26 이상에서 옅은 테마 색 판, iOS 26 미만에서는 테마 `pill` 색 판이다. 안드로이드에는 알약이 없다. 색은 `resolveBarColors` 가 테마에서 계산한다. 아이콘은
iOS 가 일곱 자리에 SF Symbols 를, 안드로이드가 같은 자리에 lucide 와 직접 그린 아이콘을 쓴다.

iOS 는 누르면 알약이 누른 칸으로 바로 가고, 하위가 있는 그룹은 손을 뗄 때 행이 통째로 바뀐다. 3 넘게 끌면 알약이 손가락을
따라오다 놓은 자리에서 가장 가까운 칸에 앉고, 행이 바뀌는 동안 칸은 바 길이를 따라 펼쳐지거나 모여 바 밖으로 나가지 않는다.
누르고 끄는 동안에는 알약을 Skia 렌즈로 그린다. 안드로이드는 따로 그린 바(`BottomBar.android.tsx`)라서 알약 · 렌즈 · 끌기가
없고, 시간을 두고 움직이는 것이 하나도 없다. 손을 떼는 프레임에 행 · ← 원 · 선택 칸의 아이콘과 글자 색이 한꺼번에 바뀌고, ← 원은
눌러도 커지지 않는다. 바 행의 층도 밀려 들어오지 않고 바로 바뀐다. 새 페이지를 처음 그리느라 UI 스레드가 멈춰서, 그 사이에
도는 움직임은 멈췄다가 튀기 때문이다. 세로 막대도 같다. 하위 페이지는 두 플랫폼 모두 옆에서 밀려 들어온다. 자세한 규칙은 [[ADR-059]] 결정 11 ~ 15 에
있다.

## 웹

### 관련 소스

| 파일 | 하는 일 |
|---|---|
| `apps/web/src/navigation/menu.ts` | 상단 바의 묶음 · 2차 칸 표(`WEB_MENU`), 주소로 지금 묶음과 칸을 찾는 `locateMenu`, 둘째 줄에 펼칠 2차 메뉴를 고르는 `subMenuRow`, 페이지 제목(`menuTitle`) |
| `apps/web/src/components/organisms/WebTopBar.tsx` | 상단 바. 커서를 올린 묶음과 메뉴 서랍을 연 페이지를 기억한다 |
| `apps/web/src/components/organisms/WebMenuDrawer.tsx` | 좁은 폭의 메뉴 서랍. 묶음과 하위 페이지를 모두 편다 |
| `apps/web/src/components/molecules/SubTabs.tsx` | 둘째 줄의 2차 메뉴(`SubTabs`). 커서를 올린 칸의 글자를 `accent-ink` 로 바꾼다. 좁은 폭에서는 그 대신 지금 페이지 한 줄로 접고 눌러 펴는 `SubTabsFold` 가 선다 |
| `apps/web/src/app/site-top-bar.tsx` | 지금 주소 · 접근 · 테마로 상단 바를 그리는 자리. 다크 모드 단추가 테마를 바꾸고, 얼굴을 꽂는다. 모든 페이지의 틀(`app/layout.tsx`)이 쓴다 |
| `apps/web/src/navigation/access.ts` | 접근(`webAccessOf`)과 주소마다 보낼 곳(`guardRoute`). 셸(`app/web-shell.tsx`)이 주소를 막는다 |
| `apps/web/src/navigation/seo.ts` | 페이지마다의 검색 정보(`pageMetadata`)와 검색에 내보내는 주소(`INDEXED_PATHS`). 로그인해야 쓰는 페이지는 `noindex` 다([[ADR-307]] 결정 15) |
| `apps/web/src/navigation/post-paths.ts` · `route-pattern.ts` | 공지 · 개발 노트 · 자주 묻는 질문의 목록 주소와 글 주소를 만드는 함수, `[id]` 칸이 든 라우트와 주소를 맞추는 `matchesRoute` |
| `apps/web/src/app/**/page.tsx` | 페이지. 폴더 경로가 주소다 |

### 주소

웹 페이지의 주소는 앱 경로 표(`navigation/routes.ts` 의 `ROUTE_TABLE`)의 `path` 와 같다. 같은 화면을 앱과 웹이 같은 이름으로 부르게
하려는 것이다. 앱 경로 표에 없는 웹 주소는 비로그인 홈 `/`, 넥슨 로그인에서 돌아오는 `/auth/nexon`, 자주 묻는 질문 페이지
`/settings/faq` 와 공지 · 개발 노트 · 자주 묻는 질문의 글 주소(`/settings/notices/<id>` · `/settings/release-notes/<버전>` ·
`/settings/faq/<묶음>`)다. 글 주소는 크롤러가 글을 읽도록 웹에만 둔 페이지다(`features/settings.md` 의 `### 공지 · 개발 노트 · 자주 묻는 질문
페이지`). 이 페이지들은 더보기 묶음이고 footer 의 `안내` 칸에서 들어간다. 웹 페이지의 종류는
주소 표 `apps/web/src/navigation/screen-kinds.ts` 의 `SCREEN_KINDS` 에 있고, 웹 셸(`web-shell.tsx`)이 지금 주소의 종류를 넣는다. 루트의
`__tests__/web-routes.test.ts` 가 페이지마다 종류가 있고 앱 경로 표의 같은 주소와 같은지 본다([[ADR-575]] 결정 1). 페이지는 정적 HTML 로 구워 내보낸다([[ADR-307]] 결정 2).

| 묶음 | 1차 칸이 가는 주소 | 2차 칸 |
|---|---|---|
| today | `/today` | 없음 |
| 스케줄러 | `/appointments` | 파티 스케줄 `/appointments` · 컨텐츠 `/content` · 보스 `/boss` · 보스 관리 `/boss/manage` |
| 수입·지출 | `/profit` | 보스 수입 `/profit` · 가계부 `/cashbook` · 거래 내역 `/cashbook/trades` · 통계 `/stats` · 인벤토리 `/inventory`(1024 미만에만) |
| 유틸리티 | `/utility` | MASPI `/utility/maspi` · 판매 분배금 계산기 `/utility/item-split` · 주간 보스 수입 계산기 `/utility/boss-profit-calculator` |
| 더보기 | `/settings` | 없음 |

묶음 이름은 앱 하단바(`BAR_GROUPS`)와 같고, 2차 칸 이름은 today 의 빠른 이동(`QUICK_LINK_NAMES`)과 같다. 2차 칸이 앱 하단바의 하위 행과
다른 곳은 넷이다. 인벤토리는 1024 미만에만 칸이 있다. 넓은 폭에서는 떠 있는 창이라 칸이 없고 오른쪽 아래의 가방 단추가 창을 열며, 그 폭에서
`/inventory` 를 열면 보스 수입으로 옮기고 창을 연다([[ADR-422]] 결정 1 · 2). 거래 내역은 가계부 아래가 아니라 따로 페이지라 칸이 있다([[ADR-411]] 결정 1). 유틸리티 도구는 앱에서 도구 목록
안의 하위 화면이지만 웹은 2차 칸으로 오간다. 보스 관리도 앱에서 보스 탭의 하위 화면이지만 웹은 2차 칸의 페이지다([[ADR-364]] 결정 1).

페이지 제목은 `<2차 칸 이름> · 메이플 루틴` 이고, 2차 칸이 없으면 묶음 이름을 쓴다. `/` 는 비로그인 홈이다(`features/app-entry.md` 의
`## 웹`). 페이지마다 무엇을 그리는지는 그 기능 문서의 `## 웹` 에 있다. today 는 `features/today.md`, 파티 스케줄은
`features/party-appointments.md`, 컨텐츠는 `features/content-scheduler.md`, 보스는 `features/boss-scheduler.md`, 보스 수입은
`features/boss-profit.md`, 가계부는 `features/cashbook.md`, 거래 내역은 `features/trade-history.md`, 통계는 `features/stats.md`,
유틸리티는 `features/utility.md`, 더보기와 설정은 `features/settings.md` 다.

### 상단 바

| 줄 | 왼쪽 | 가운데 | 오른쪽 |
|---|---|---|---|
| 첫 줄(46) | 로고(단풍잎 28 · 높이 18 의 `메이플 루틴` 글자). 누르면 로그인했을 때 `/today`, 아니면 `/` | 1차 메뉴 캡슐. 묶음 다섯이 앱 하단바와 같은 아이콘 · 이름이다 | 로그인하면 다크 모드 · 설정 · 대표 캐릭터 얼굴, 비로그인이면 다크 모드 · `로그인`. 저장된 로그인을 읽기 전에는 비어 있다 |
| 둘째 줄(32) | | 2차 메뉴. 묶음 이름과 `›` 뒤에 2차 칸을 밑줄 메뉴로 둔다 | |

| 상황 | 1차 메뉴 | 둘째 줄 |
|---|---|---|
| 2차 칸이 있는 묶음의 페이지 | 그 묶음이 `accent` 알약 | 그 묶음의 2차 메뉴. 지금 칸이 굵은 `accent-ink` 글자에 밑줄 |
| 2차 칸이 없는 페이지(today · 더보기 · `/`) | 그 묶음이 `accent` 알약. `/` 는 today 를 고른다 | 비운다 |
| 메뉴에 없는 주소 | 아무 묶음도 고르지 않는다 | 비운다 |
| 다른 묶음에 커서를 올림 | 올린 칸이 `field` 바탕 | 그 묶음의 2차 메뉴, 고른 칸 없음. 그 묶음에 2차가 없으면 비운다 |
| 커서가 상단 바를 떠남 | | 지금 묶음으로 돌아온다 |
| 2차 칸에 커서를 올림 | | 올린 칸의 글자가 `accent-ink`. 굵기와 밑줄은 그대로이고, 고른 칸도 그대로 |

- 상단 바 높이는 늘 86 이다. 둘째 줄을 비울 때도 자리는 남긴다. 높이가 바뀌면 메뉴를 오갈 때 본문이 위아래로 튄다.
- 키보드로 칸에 초점을 옮겨도 커서를 올린 것과 같고, 초점이 상단 바를 떠나면 지금 묶음으로 돌아온다.
- 커서를 올린 2차 칸은 글자 색만 바뀌어, 굵은 글자에 밑줄을 단 고른 칸과 갈린다.
- 비로그인에게 스케줄러 · 수입·지출은 자물쇠 아이콘이고, 누르면 페이지로 가지 않는다. 커서를 올려도 2차 메뉴를 펼치지 않는다.
  기기에 쌓인 기록을 보는 묶음이라 로그인해야 열린다.
- `로그인` 단추와 잠긴 묶음은 지금 페이지 위에 로그인 창을 연다(`features/auth.md` 의 `## 웹`). 로그인해야 쓰는 주소를 비로그인이
  주소창으로 열면 `/` 로 보내고 로그인 창을 연다. 접근마다 어느 주소로 보내는지는 `features/app-entry.md` 의 `## 웹` 에 있다.
- 오른쪽 단추와 얼굴 칸은 모두 지름 36 의 원이다. 단추는 `panel` 원에 20 아이콘이고, 커서를 올리면 `field` 다. 얼굴은 바탕 없이
  캐릭터만 그린다. 캐릭터 그림에 바탕이 없어서 원 바탕을 깔면 판이 하나 더 보이기 때문이다. 로고 글자는 앱 스플래시와
  같은 메이플스토리 서체를 그린 그림이다(`design-system.md` 의 `BrandLogo`). 다크 모드 단추는 라이트에서 달, 다크에서 해를 그려
  누르면 갈 테마를 보인다. 누르면 지금 테마의 반대를 걸고, 설정의 테마 창처럼 이 브라우저에 남긴다(`design-system.md` 의 웹 테마).
- 설정 단추는 더보기 제목 줄과 같은 톱니이고 설정 페이지(`/settings/app`)로 간다. 비로그인에게는 없다. 설정은 로그인해야 여는
  페이지이기 때문이다. 얼굴은 보던 페이지 위에 캐릭터 관리 창을 연다(`features/inventory.md` 의 `## 웹`).
- 넓은 폭의 인벤토리는 상단 바가 아니라 오른쪽 아래에 떠 있는 가방 단추가 연다. 1024 미만에서는 `수입·지출` 의 2차 칸이다
  (`features/inventory.md` 의 `## 웹`).
- 저장된 로그인을 읽기 전에는 오른쪽 단추 자리를 모두 비운다. 로그인한 사람에게 `로그인` 단추가 잠깐 보이지 않게 하려는 것이다.
  다크 모드 단추만 먼저 세우면 읽은 뒤 단추가 붙으며 옆으로 밀린다.

### 폭 구간마다의 상단 바

위 표는 넓은 폭(1024 이상)이다. 틀의 폭 구간은 `design-system.md` 의 페이지 틀에 있다([[ADR-335]] 결정 37).

| 구간 | 줄 | 1차 메뉴 | 2차 메뉴 |
|---|---|---|---|
| 넓음 | 첫 줄 46 · 둘째 줄 32, 높이 86 | 첫 줄 가운데 캡슐 | 둘째 줄. 비울 때도 자리를 남긴다 |
| 중간(600 ~ 1023) | 로고 줄 46 · 캡슐 줄 46 · 2차 메뉴 32, 높이 140 | 로고 줄 아래에 넓은 폭과 같은 캡슐 | 캡슐 줄 아래. 비울 때도 자리를 남긴다 |
| 좁음(600 미만) | 머리 56. 하위 페이지를 보고 있으면 그 아래 2차 메뉴 줄 | 캡슐 대신 오른쪽 끝 ≡ 가 메뉴 서랍을 연다 | 머리 아래. `{묶음} › {지금 페이지}` 한 줄로 접혀 있고, 누르면 하위 페이지를 세로로 편다. 2차 메뉴가 없는 페이지와 고른 하위 페이지가 없는 유틸리티 홈은 줄이 없다 |

- 좁은 폭의 머리는 왼쪽에 로고(잎 24 · 글자 16), 오른쪽에 넓은 폭과 같은 단추와 맨 끝 ≡ 다. ≡ 는 다른 단추와 같은 지름 36 `panel`
  원에 20 아이콘이다. 저장된 로그인을 읽기 전에도 ≡ 는 선다. 맨 끝이라 앞에 단추가 붙어도 움직이지 않는다.
- 공지 줄은 좁은 폭에 두지 않는다. 공지는 더보기의 소식에서도 읽는다.
- 좁은 폭의 2차 메뉴 줄은 높이 40 이다. 오른쪽 끝의 아래 화살표가 펼칠 수 있음을 보인다. 펴면 하위 페이지가 한 줄 40 씩 서서 본문을
  아래로 밀고(유틸리티 164 · 스케줄러 204 · 수입·지출 244), 다시 누르거나 하위 페이지를 누르면 접힌다. 지금 페이지는 서랍처럼 `accent-ink`
  굵은 글자에 밑줄이다. 옆으로 미는 줄은 폭 390 에서 `유틸리티` 줄의 끝이 잘렸다([[ADR-335]] 결정 37).

### 메뉴 서랍

좁은 폭의 ≡ 를 누르면 폭 300 서랍이 오른쪽에서 나오고, 서랍 밖은 어두운 막이 덮는다(`WebMenuDrawer`).

- 머리는 로고와 닫기 X 다. X 는 ≡ 가 있던 자리에 서서 연 자리를 그대로 눌러 닫는다.
- 목록은 1차 묶음 다섯과 그 아래 하위 페이지를 모두 편다. 지금 묶음은 `accent` 알약에 `on-accent` 글자, 지금 페이지는 굵은
  `accent-ink` 글자에 밑줄이다. 묶음 줄은 높이 44, 하위 페이지 줄은 40 이다.
- 비로그인에게 잠긴 묶음(스케줄러 · 수입·지출)은 자물쇠 아이콘이고 하위 페이지를 펴지 않는다. 누르면 서랍을 닫고 로그인 창을 연다.
- 막 · X · Esc 로 닫히고, 목록의 링크를 누르거나 다른 페이지로 옮기면 닫힌다. 열려 있는 동안 뒤 페이지는 스크롤하지 않는다. 서랍 안을
  굴리다 끝에 닿으면 뒤 페이지가 따라 움직이기 때문이다. Esc 는 창과 같은 차례를 따라 맨 위 판 하나만 닫는다.
