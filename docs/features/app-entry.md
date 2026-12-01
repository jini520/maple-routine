# 진입

앱을 켰을 때 어느 화면이 뜨는지, 탭이 열리기 전에 거치는 온보딩 화면, 앱을 새로 켰을 때 첫 화면을 어떻게
채우는지를 다룬다. 온보딩 순서와 스택은 [[ADR-026]] 에, 새로 켰을 때의 규칙은 [[ADR-027]] 에 이유가 있다. 웹은 로그인하지 않은
사람이 처음 보는 비로그인 홈(`/`)을 다룬다(`## 웹`).

로그인 화면의 내용은 `features/auth.md`([[ADR-024]] · [[ADR-025]]), 캐릭터를 고르는 본문은
`features/character.md`([[ADR-029]]), MVP 등급 카드는 `features/mvp-grade.md`([[ADR-050]]) 에 있다.

## 관련 소스

앱 소스(`apps/mobile/src/`)

| 파일 | 하는 일 |
|---|---|
| `features/app-entry/stage.ts` | `EntryStage` 와 저장된 값에서 단계를 정하는 `deriveEntryStage` |
| `features/app-entry/store.ts` | 부팅(`resolveFromStorage`) · 로그인 직후(`resolveAfterSignIn`) · 캐릭터 설정 완료(`completeCharacterSetup`) · MVP 온보딩 완료(`finishMvpOnboarding`) |
| `navigation/RootNavigator.tsx` | `ready` 가 아니면 온보딩 화면 넷을, `ready` 면 탭과 하위 페이지를 등록한다 |
| `app/auth/SignInScreen.tsx` | 로그인 화면. 부팅이 찾은 단계까지 스택을 다시 쌓는다 |
| `app/character-setup/CharacterSetupScreen.tsx` | 캐릭터 설정 화면. 제목 · `계속하기` · 최소 1개 조건 · 저장 배선만 있고 본문은 `CharacterManageBody` 다 |
| `app/mvp-grade/MvpGradeOnboarding.tsx` | MVP 등급 고르기 · 확인 화면 |
| `components/templates/EntryScroll/EntryScroll.tsx` | 온보딩 화면의 스크롤과 아래 고정 버튼 줄, 뒤로가기 버튼이 있는 헤더 줄 |
| `features/mvp-grade/onboarding.ts` | MVP 화면으로 갈지 정하는 `needsMvpOnboarding` |
| `storage/mvp-grade-prefs.ts` | MVP 화면에서 꺼졌는지 표시하는 `mvpOnboardingPending` |
| `features/auth/saved-key.ts` | 로그인 화면에 채울 저장된 키(`loadSavedApiKey`) |
| `features/tracking-mode/seed.ts` | 수동 모드일 때 체크리스트를 채우는 `seedManualTrackedContent` |
| `app/AppShell.tsx` | 부팅 때 진입 단계를 정하고, 앱이 열리면 탭 스토어를 미리 읽는다 |
| `app/prehydrate.ts` · `features/prehydrate.ts` | 탭 스토어 셋을 차례대로 미리 읽는 `prehydrateTabStores` |

웹 소스(`apps/web/src/`)

| 파일 | 하는 일 |
|---|---|
| `app/page.tsx` | 비로그인 홈. 본문 템플릿 `LandingBody` 를 그린다 |
| `components/templates/LandingBody.tsx` | 머리 · 기능 · 소식 · 유틸리티 블록을 56 간격으로 쌓는다 |
| `components/organisms/LandingHero.tsx` · `LandingFeatures.tsx` · `LandingTools.tsx` | 머리 · 기능 셋 · 유틸리티 카드 셋. 카드의 이름 · 설명 · 색은 앱 유틸리티 탭과 함께 쓰는 `packages/core/constants/tool-cards.ts` 다 |
| `components/organisms/LandingNotices.tsx` · `LandingBanners.tsx` | 공지 세 칸 · 이벤트 · 캐시샵 배너([features/notice.md](./notice.md) 의 `## 웹`) |
| `public/landing/` | 머리 그림 · 기능 그림 · 도구 그림 · 스토어 배지. 그린 크기의 2배 WebP 다 |

## 앱

### 진입 단계

```
signIn → characterSetup → mvpGrade → ready
```

`EntryStage` 는 온보딩을 어디까지 끝냈는지를 나타낸다. 부팅과 로그인 직후에 저장된 값을 보고 정한다.

| 저장된 값 | 진입 단계 | 뜨는 화면 |
|---|---|---|
| 인증 설정이 없다 | `signIn` | 로그인 |
| 추적 캐릭터가 없거나 빈 배열이다 | `characterSetup` | 로그인 위에 캐릭터 설정 |
| `mvpOnboardingPending` 이 켜져 있다 | `mvpGrade` | 로그인 · 캐릭터 설정 위에 MVP 등급 고르기 |
| 그 밖 | `ready` | 탭 |

로그인했는지는 `features/auth` 의 `AuthStatus` 가 따로 관리한다. 진입 단계는 그 위에 캐릭터와 MVP 등급을
골랐는지를 더해 화면을 정한다. 로그아웃하면 `reset` 으로 `signIn` 에 돌아간다.

### 온보딩 화면

| 화면 | 라우트 | 다음으로 | 뒤로 |
|---|---|---|---|
| 로그인 | `SignIn` | 로그인이 성공하면 `CharacterSetup` 을 push | 안드로이드 뒤로 버튼을 누르면 앱이 백그라운드로 간다 |
| 캐릭터 설정 | `CharacterSetup` | `계속하기`. 물어볼 메이플 ID 가 있으면 `MvpGradePick` 을 push, 없으면 앱을 연다 | 로그인 |
| MVP 등급 고르기 | `MvpGradePick` | `다음` 으로 `MvpGradeConfirm` 을 push | 캐릭터 설정 |
| MVP 등급 확인 | `MvpGradeConfirm` | `시작하기` 로 저장하고 앱을 연다 | MVP 등급 고르기 |

- 네 화면은 한 스택에 있어서 기기 뒤로가기와 헤더 줄의 뒤로가기 버튼이 모두 동작한다. 로그인 화면에는
  뒤로가기 버튼이 없다.
- 네 화면 모두 글자 버튼 `자주 묻는 질문` 이 그 화면의 FAQ 를 연다. 로그인 화면은 왼쪽 위, 나머지 셋은 헤더 줄 오른쪽
  끝이다. 캐릭터 설정과 MVP 등급 고르기는 설정의 캐릭터 관리 · MVP 등급과 같은 묶음(`settings-characters` ·
  `settings-mvp-grade`)을 보이고, 로그인과 MVP 등급 확인은 자기 묶음(`sign-in` · `mvp-grade-confirm`)이다. 문항이 없으면
  버튼이 없다([[ADR-150]] 결정 8).
- 안드로이드에서 버튼 줄이 없는 로그인 화면은 스크롤 상자가 내비게이션 바 위에서 끝난다. 스크롤해도 글자가 3버튼
  내비게이션 바의 버튼 사이로 비치지 않는다. 버튼 줄이 있는 세 화면은 불투명한 버튼 줄이 내비게이션 바까지 덮는다
  ([[ADR-063]] 결정 5).
- 로그인 화면으로 돌아오면 저장된 키가 입력칸에 채워져 있다.
- 앱이 열리면(`ready`) 스택 전체가 탭으로 바뀌고, 온보딩 화면으로는 돌아가지 않는다.
- 스케줄 관리 방법(자동 · 수동)은 온보딩에서 묻지 않는다. 고른 적이 없으면 자동으로 동작하고, 설정에서
  바꾼다.

### 캐릭터 설정 화면

제목은 `관리할 캐릭터를 선택해주세요` 다. 본문은 설정의 캐릭터 관리 화면과 같은 `CharacterManageBody` ·
`useCharacterManage` 를 쓰고, 어떻게 고르는지는 [[ADR-029]] 에 있다.

| 상태 | 동작 |
|---|---|
| 아무도 고르지 않았다 | `계속하기` 가 꺼져 있다 |
| 저장 중 | `계속하기` 에 스피너가 돌고 꺼진다 |
| 수동 모드라 체크리스트를 채우는 중 | 화면 전체가 스피너와 `체크리스트를 준비하고 있어요` 로 바뀐다 |
| 후보 · 계정 조회가 429 | 키 재입력 안내 모달이 뜬다([[ADR-024]]) |
| 후보 · 계정 조회가 401 | 모달 없이 이 화면의 오류로 남고 `다시 시도` 를 준다([[ADR-024]]) |

`계속하기` 를 누르면 고른 순서대로 추적 캐릭터를 저장하고, 그다음 대표 캐릭터를 쓴다. 이때 알림 권한도
한 번 묻는다([[ADR-057]]).

### 앱을 새로 켰을 때

| 상황 | 동작 |
|---|---|
| 추적 목록을 아직 읽지 않았다(`null`) | 빈 상태가 아니라 로딩을 그린다 |
| 앱이 열렸다(`ready`) | 저장된 쿼리 캐시가 올라온 뒤 캐릭터 선택 → 스케줄 회차 → 보스 수익 이번 주를 차례대로 예열한다. 하나가 실패해도 나머지를 돌린다 |
| 예열 중에 화면도 같은 회차를 부른다 | 같은 열쇠라 TanStack Query 가 진행 중인 회차 하나로 합친다 |
| 캐시가 있다 | 캐시로 먼저 그리고, 새 응답이 오면 덮어쓴다 |
| 캐시 없이 캐릭터 후보 목록을 연다 | 확인된 캐릭터부터 목록에 넣는다. 한 명도 확인하지 못했으면 빈 목록을 보내지 않는다 |
| 후보를 받다가 401 · 403 · 429 가 났다 | 그 뒤로는 목록을 보내지 않고 오류를 넘긴다 |

## 웹

### 비로그인 홈

로그인하지 않은 사람이 `/` 를 열면 보는 페이지다. 시안은 Figma `Web/비로그인` 의 H2 이고, 무엇을 넣고 뺐는지는 [[ADR-335]] 결정 11 에
있다. 앱 화면을 줄여 늘어놓지 않고 앱이 하는 일의 설명 · 로그인 유도 · 로그인 없이 쓰는 것(소식 · 유틸리티)으로 채운다.

| 블록 | 보이는 것 | 누르면 |
|---|---|---|
| 머리 | 왼쪽에 `메이플스토리 OPEN API 연동` · 큰 제목 `기록은 자동으로, 입력은 간단하게` · 설명 두 줄 · `로그인하고 시작하기` · 로그인 단계 셋 · 스토어 배지 둘. 오른쪽에 웹 화면 넷을 기울여 놓은 그림 | 스토어 배지는 App Store · Google Play 를 새 탭으로 |
| 기능 | 결정석 수입 자동 기록 · 강화 지출 자동 기록 · 파티 스케줄 세 칸. 칸마다 그림 · 작은 이름 · 제목 · 설명 | |
| 소식 | NOTICE · 공지 사항 · 업데이트 세 칸과 진행 중인 이벤트 · 캐시샵 업데이트 배너([features/notice.md](./notice.md) 의 `## 웹`) | |
| 유틸리티 | MASPI · 판매 분배금 · 주간 보스 수입 카드 셋 | 그 도구 페이지(`/utility/maspi` · `/utility/item-split` · `/utility/boss-profit-calculator`) |

- 블록 사이는 56 이다. 소개 블록은 대시보드 페이지와 달리 상자 없이 바탕 위에 그린다([[ADR-335]] 결정 11).
- 큰 제목만 웹에만 있는 글자 `text-3xl`(32/38) 이고, 나머지 글자는 앱 역할표다([[ADR-335]] 결정 3).
- `로그인하고 시작하기` 는 로그인 창을 붙이기 전이라 아직 누를 수 없다. 상단 바의 `로그인` 단추도 지금은 이 페이지로 온다.
- 유틸리티 카드는 도구마다 색이 다른 그라데이션 위에 그림 · 이름 · 설명 두 줄 · 동그란 화살표를 놓는다. 라이트는 위왼쪽에서 아래오른쪽으로
  옅어지는 선형 그라데이션에 흰 빛과 그림자를, 다크는 불투명한 방사 그라데이션 하나만 쓴다. 다크는 반투명을 겹쳐 색을 내지 말고 불투명한
  색으로 칠하라고 사용자가 정했다(2026-11-27).
- 그림은 `public/landing/` 의 WebP 를 쓴다. 그린 크기의 2배라 고해상도 화면에서도 흐리지 않다. 머리 그림과 App Store 배지는 라이트 · 다크가
  따로 있어 테마를 따라 바꾼다.
