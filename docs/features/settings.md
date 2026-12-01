# 더보기 · 설정

앱은 하단 바의 맨 오른쪽 탭 `더보기` 와, 그 머리의 톱니바퀴가 여는 `설정` 이다(`## 앱`). 웹은 1차 메뉴 `더보기`(`/settings`)와
그 제목 줄의 톱니가 여는 `설정`(`/settings/app`)이다(`## 웹`). 더보기는 소식과 안내를 읽는 곳이고, 값을 바꾸는 행은 모두 설정에 있다.
이렇게 나눈 이유는 [[ADR-052]], 데이터 삭제는 [[ADR-053]], 웹 페이지는 [[ADR-335]] 결정 31 에 있다.

캐릭터 관리는 `features/character.md`([[ADR-029]]), 소식 목록과 상세는 [[ADR-057]], 알림 설정 화면은 [[ADR-056]],
MVP 등급 페이지는 `features/mvp-grade.md`([[ADR-050]]), 테마 고르기는 `features/theme.md`([[ADR-054]]), 하단 탭 순서는 [[ADR-152]] 에 있다.

## 관련 소스

core 소스(`packages/core/`)

| 파일 | 하는 일 |
|---|---|
| `constants/release-notes.ts` · `types/release-notes.ts` | 버전별 변경 목록과 업데이트 모달의 핵심 줄. 앱 개발 노트 화면 · 웹 개발 노트 창 · OTA 발행 스크립트가 같이 읽는다 |
| `lib/contact-mail.ts` | 문의 메일의 제목 · 본문 · 앱의 기기 정보 줄. 앱 문의 모달과 웹 문의 창이 같이 쓴다 |

앱 소스(`apps/mobile/src/`)

| 파일 | 하는 일 |
|---|---|
| `app/settings/SettingsScreen.tsx` | 더보기. 소식 분류 다섯과 `가이드 및 문의` 카드 |
| `app/settings/AppSettingsScreen.tsx` | 설정. 제목 붙은 카드 여섯과 고지 네 줄 |
| `app/settings/SectionTitle.tsx` | 카드 제목 줄. 두 화면이 함께 쓴다 |
| `app/settings/NoticeSkeleton.tsx` | 소식을 받기 전의 스켈레톤 |
| `app/settings/SettingsRow.tsx` · `SettingsLinkRow.tsx` · `row-class.ts` · `ValueBadge.tsx` | 누르는 행 둘과 공통 골격 · 현재값 배지 |
| `app/settings/CacheClearConfirm.tsx` · `DisconnectConfirm.tsx` · `SignOutConfirm.tsx` | 위험 동작 확인 창 |
| `app/settings/SettingsAboutScreen.tsx` · `AppUpdateSection.tsx` | 앱 정보 및 계정. 버전 · 상태 · 업데이트 확인 · 개인정보 처리방침(`constants/links.ts` 의 `PRIVACY_URL`) · 로그아웃 · 데이터 삭제 · 계정 삭제 |
| `app/settings/SettingsReleaseNotesScreen.tsx` | 개발 노트 |
| `app/settings/ContactModal.tsx` | `문의 · 버그 제보` 모달. 메일 · 카카오톡 오픈채팅 두 칸([[ADR-052]] 결정 9) |
| `app/settings/contact-open-chat.ts` · `store-review-link.ts` | 오픈채팅을 여는 순서 · 스토어 리뷰 주소. 메일 주소와 오픈채팅 웹 주소는 웹과 함께 쓰려고 core `constants/links.ts` 에 있다 |
| `components/atoms/Icon/KakaoTalkIcon.tsx` | 카카오 공식 원형 아이콘. 색을 받지 않는다 |
| `features/app-review/request.ts` · `storage/app-review.ts` · `native/store-review.ts` | 저장 뒤 앱 안 리뷰 요청. 요청 조건 판단 · 기록 칸 · OS 팝업 호출 |
| `app/settings/SettingsThemeScreen.tsx` · `ThemeSelector.tsx` | 테마 페이지([[ADR-054]] 결정 10) |
| `app/settings/SettingsTextSizeScreen.tsx` · `TextSizeSlider.tsx` | 글자 크기 페이지. 미리보기 칸과 네 칸 슬라이더([[ADR-063]] 결정 11) |
| `app/settings/SettingsBarOrderScreen.tsx` | 하단 탭 순서 페이지. 카드마다 바 미리보기와 끄는 목록([[ADR-152]] 결정 4) |
| `app/settings/SettingsActionBar.tsx` | 하위 페이지 아래에 고정하는 버튼 바. 캐릭터 관리 · 보스 관리 · 컨텐츠 관리의 `저장`, 테마 · 글자 크기 · 하단 탭 순서의 `적용` |
| `app/settings/TrackingModeModal.tsx` · `TrackingModeSelector.tsx` | 스케줄 관리 방법 고르기 |
| `app/settings/reload-tab-stores.ts` | 스케줄 관리 방법을 바꾼 뒤 컨텐츠 · 보스 · 수익 스토어를 차례로 다시 읽게 한다 |
| `features/settings/cache-data.ts` · `storage/cache-data.ts` | 데이터 삭제 그룹 · 건수 · 삭제 · 다시 띄우기 |
| `features/server-sync/clear.ts` | 데이터 삭제의 서버 쪽. 기록 그룹은 서버에서 먼저 지우고, 지운 뒤에만 기기에서 지운다 |

웹 소스(`apps/web/src/`)

| 파일 | 하는 일 |
|---|---|
| `app/settings/page.tsx` · `more-host.tsx` | 더보기 페이지. 레이아웃이 받아 둔 소식과 소식 창을 쓰고, 개발 노트 · 문의 창을 연다 |
| `app/settings/app/page.tsx` | 설정 페이지 자리. 지금은 상단 바 · footer 틀만 있다 |
| `components/templates/MoreBody.tsx` | 더보기 본문. 제목 줄과 톱니, 소식 세 칸 · 배너 둘 · `가이드 및 문의` |
| `components/molecules/SettingsRow.tsx` · `components/atoms/SectionTitle.tsx` | 설정 행(셰브런 · 바깥 링크, 현재값 배지 · 대표값)과 카드 제목 |
| `components/organisms/ReleaseNotesModal.tsx` | 개발 노트 창 |
| `components/organisms/ContactModal.tsx` | 문의 · 버그 제보 창 |
| `app/site-notice-modals.tsx` | 소식 목록 · 상세 창과 개발 노트 창을 여는 자리. 더보기 · 비로그인 홈 · footer 가 같은 창을 연다 |
| `app/site-release-notes.tsx` | 노트 원본을 실은 개발 노트 창. 모든 버전의 글이라 커서 창을 열 때만 받는다 |
| `app/site-footer.tsx` | footer 의 `개발 노트` 를 같은 창에 잇는 자리 |

## 릴리스 노트를 쓰는 방법

`packages/core/constants/release-notes.ts` 맨 앞에 버전 하나를 더한다.

| 칸 | 내용 |
|---|---|
| `version` · `date` | OTA 번들 버전(`x.y.z`)과 날짜 |
| `items` | 항목마다 `category`(`change` · `feature` · `improvement` · `fix`)와 `text`. 네이티브 변경이면 `requiresStoreUpdate` |
| `highlights` | 업데이트 모달이 보여 줄 핵심 몇 줄. `items` 와 따로 쓴다. 비면 OTA 발행이 멈춘다 |

이 파일에는 이미지 import 를 넣지 않는다. 발행 스크립트가 이 파일을 Node 에서 직접 읽기 때문이다.

## 앱

### 더보기

| 순서 | 내용 | 누르면 |
|---|---|---|
| 1 | 소식 분류 다섯: `NOTICE` · `진행 중인 이벤트` · `캐시샵 업데이트` · `공지 사항` · `업데이트` | 분류 제목의 `전체`: 그 분류 목록 · 글: 상세 |
| 2 | `가이드 및 문의` 카드: 개발 노트 · 문의 · 버그 제보 · 개발자 응원하기(앱 리뷰) | 하위 화면 · 문의 모달(메일 앱 · 카카오톡 오픈채팅) · 스토어 |

- 제목 줄은 다른 탭과 같이 머리글(`PageHeader`)에 있다. 넥슨이 점검 중이면 그 아래, 소식 위에 점검 배너가 선다
  ([[ADR-052]] 결정 1, [[ADR-081]] 결정 8).
- 머리 오른쪽 톱니바퀴가 설정을 연다. 톱니는 뒤로 버튼과 같은 36 원 안에 그린 앱 톱니(`GearIcon`)다([[ADR-060]] 결정 21).
- 기능 사용법을 모은 화면은 없다. 사용법은 페이지마다 머리 줄 물음표가 여는 FAQ 가 맡는다([[ADR-052]] 결정 2).
- 들어올 때마다(포커스 · 복귀) 저장된 공지 쿼리의 목록을 먼저 그리고 다섯 분류를 다시 받는다(`features/notice/notice-query.ts` 의
  `useNotices`, [[ADR-142]] 결정 5). 실패해도 알리지 않는다.
- 당겨서 새로고침하면 다섯 분류를 다시 받는다(`refreshNoticeKinds`). 모두 실패했을 때만 `소식을 불러오지 못했습니다` 가 뜬다.
- 받기 전의 분류는 스켈레톤으로, 받아 봤는데 없는 분류는 빈 문구 카드로 보인다.

### 앱 리뷰 요청

리뷰는 두 곳에서 받는다. 더보기의 `개발자 응원하기(앱 리뷰)` 는 스토어로 보내고, 핵심 작업을 저장한 뒤에는 OS 의 리뷰
팝업을 부른다([[ADR-052]] 결정 10). 앱 안 요청은 1.0.13 스토어 바이너리부터 있다.

| 조건 | 값 | 이유 |
|---|---|---|
| 세는 저장 | 드롭 기록 · 가계부 기록 · 보스 직접 완료 | 앱을 써 본 사람에게 묻는다. 지우기 · 취소 · 드롭을 전부 뺀 저장은 세지 않는다 |
| 저장 횟수 | 4번 이상 | Apple 예제의 값 |
| 첫 실행 뒤 | 3일 | 써 본 뒤에 평가하게 한다. 이 바이너리를 처음 실행한 날부터 센다 |
| 마지막 요청 뒤 | 90일 | iOS 는 1년에 세 번까지 띄우고, Play 는 한 달 안에 다시 부르면 안 뜰 수 있다 |
| 저장 뒤 대기 | 2초 | 시트가 닫히는 화면을 막지 않는다. 고가 드롭 연출이 재생 중이면 닫힌 뒤 2초 |

팝업이 떴는지 · 리뷰를 썼는지는 앱이 모른다. 그래서 요청한 날을 마지막 요청일로 적고 화면은 바꾸지 않는다.

### 설정

| 카드 제목 | 행 | 오른쪽 | 누르면 |
|---|---|---|---|
| `알림` | 알림 설정 | › | 알림 설정 화면 |
| `계정 · 캐릭터 · 보스` | 계정 관리 | › | 계정 관리 목록(`features/auth.md` 의 `계정 관리`) |
| | 캐릭터 관리 | `3개` 배지 › | 캐릭터 관리 화면 |
| | 보스 관리 | › | 보스 관리 화면 |
| `테마 · 글자 크기 · 하단 탭` | 테마 | 테마 이름 배지 › | 테마 페이지 |
| | 글자 크기 | `작게` · `기본` · `크게` · `아주 크게` 배지 › | 글자 크기 페이지 |
| | 하단 탭 순서 | › | 하단 탭 순서 페이지 |
| `MVP 등급` | MVP 등급 | › | MVP 등급 목록 |
| `스케줄` | 스케줄 관리 방법 | `자동` · `수동` 배지 › | 스케줄 관리 방법 모달 |
| `앱 데이터` | 앱 정보 및 계정 | 앱 버전 › | 앱 정보 및 계정 |

맨 아래에 버전 · `© {연도} 메이플 루틴` · `Data based on NEXON Open API` · `Maple Routine is not associated with NEXON Korea`
네 줄이 있다.

### 하위 화면

| 라우트 | 화면 | 내용 |
|---|---|---|
| `SettingsReleaseNotes` | 개발 노트 | 버전마다 변경 → 기능 → 개선 → 버그 묶음. `사용 중` · `스토어 업데이트 필요` 배지 |
| `SettingsBarOrder` | 하단 탭 순서 | `하단 탭` · `스케줄러` · `수입·지출` 카드 셋. 카드마다 맨 위에 그 행의 바 미리보기, 아래에 왼쪽 손잡이로 끄는 목록이 있다. today 와 더보기는 목록에 없고 미리보기에만 보인다. `적용` 을 눌러야 저장되고, 누르지 않고 나가면 버린다 |
| `SettingsAbout` | 앱 정보 및 계정 | `앱 정보` 묶음에 현재 버전 · 상태 · `업데이트 확인` · 개인정보 처리방침(`info.mapleroutine.store/privacy` 를 인앱 브라우저로 연다). `계정` 묶음에 로그아웃 · 데이터 삭제 · 계정 삭제. 계정 행은 확인 창을 거친다([[ADR-017]] 결정 8) |

개발 노트에는 업데이트를 적용하고 다시 시작했을 때 뜨는 `업데이트를 마쳤어요` 안내의 `자세히 보기` 로도 들어갈 수 있다.

### 행의 오른쪽 표시

| 종류 | 오른쪽 | 뜻 |
|---|---|---|
| 설정 행 | 현재값 배지 + chevron | 누르면 고르는 창이 열린다 |
| 이동 행 | 대표값(있으면) + chevron | 누르면 화면이 열린다 |
| 표시 행 | 값 평문 | 누를 수 없다 |
| 외부 링크 행 | 외부 링크 아이콘 | 앱을 떠난다 |
| 실행 행 | 위험 색 라벨, chevron 없음 | 누르면 확인 뒤 지운다 |

### 카드 안의 행

카드는 테두리 없는 `Card` 이고, 그 안의 행은 하나씩 `card-inset` 칸에 담긴다. 칸 사이는 간격 4 이고 선은 긋지 않는다. 칸 색이 행 사이
경계이기 때문이다([[ADR-052]] 결정 15).

- 더보기 · 설정 · 앱 정보 및 계정 · 알림 설정 · MVP 등급 · MVP 등급 이력 · 개발 노트, 그리고 더보기와 소식 목록의 글 줄이 이 모양이다.
- ID 표시(MVP 등급)와 버전 줄(개발 노트)은 칸 없이 카드 머리에 선다.

## 웹

시안은 Figma `Web/더보기` 이고, 무엇을 정했는지는 [[ADR-335]] 결정 31 에 있다. 앱 기기에만 있는 행(알림 설정 · 글자 크기 · 하단 탭 순서 ·
개발자 응원하기)은 두지 않는다([[ADR-335]] 결정 10).

### 더보기

로그인 없이 연다. 소식과 안내는 로그인과 상관없기 때문이다.

| 순서 | 내용 | 누르면 |
|---|---|---|
| 제목 줄 | `더보기` · FAQ 물음표, 오른쪽 톱니 | 톱니: 설정 페이지 |
| 1 | 소식 세 칸: `NOTICE` · `공지 사항` · `업데이트`. 칸마다 최근 세 줄 | `전체`: 그 분류 목록 창 · 글: 앱 공지는 상세 창, 넥슨 공지는 새 탭 |
| 2 | `진행 중인 이벤트` · `캐시샵 업데이트` 배너. 화살표로 넘긴다 | `전체`: 그 분류 목록 창 · 배너: 넥슨 페이지 새 탭 |
| 3 | `가이드 및 문의` 카드: 개발 노트 · 문의 · 버그 제보 | 개발 노트 창 · 문의 창 |

- 소식 블록과 그 창은 비로그인 홈과 같은 부품이다. 소식은 레이아웃이 한 번 받아 둔 것을 쓴다(`features/notice.md` 의 `## 웹`).
- 행의 오른쪽은 앱의 `행의 오른쪽 표시` 와 같다. 창을 여는 행은 셰브런, 사이트를 떠나는 행은 바깥 링크 아이콘이다. 문의 · 버그 제보는
  창을 거쳐 메일이나 오픈채팅으로 나가서 바깥 링크 아이콘이다.

### 개발 노트

720 창이다. 앱 개발 노트 화면과 같은 core `constants/release-notes.ts` 를 그대로 늘어놓는다. 버전 줄 아래에 변경 → 기능 → 개선 →
버그 묶음을 두고, 비어 있는 묶음은 제목째 감춘다. `스토어 업데이트 필요` 는 그 항목에 붙는다. `사용 중` 배지는 없다. 웹은 쓰는 앱
버전을 모르기 때문이다. footer 의 `개발 노트` 도 같은 창을 연다.

### 문의 · 버그 제보

480 창에 `메일` · `카카오톡 오픈채팅` 두 칸이다. 칸을 누르면 창이 닫히고 그쪽으로 나간다.

- 메일은 앱과 같은 제목 · 본문의 `mailto:` 다. 본문 끝 줄은 기기 정보 대신 `웹` 과 브라우저 정보다.
- 오픈채팅은 방의 웹 주소를 새 탭에서 연다. 웹에는 카카오톡 앱으로 바로 가는 주소가 없다.
