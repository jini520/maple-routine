# 문서 지도

메이플 루틴의 설계 문서다. 작업을 시작하기 전에 이 표에서 읽고 고칠 문서를 고른다.

## 구조

```
docs/
├── README.md       지금 이 파일
├── ADR.md          결정 목록 · ADR 파일 이름 규칙 · 카테고리 표 · 문서 형식
├── adr/            결정 하나에 파일 하나. 기능 하나의 결정은 파일 하나에 모은다
├── features/       화면과 기능마다 지금 무엇을 하는지. 앱과 웹이 함께 쓴다
├── foundation/     여러 기능이 함께 따르는 규칙과 공용 부분
└── persistence/    기기에 무엇을 어디에 저장하는지
```

- **기능 문서**(`features/` · `foundation/`)에는 지금 앱과 웹이 무엇을 하는지만 적는다. 문서 하나를 앱과 웹이 함께 쓰고, 화면과 UX 가 갈리는 곳은 문서 안에서 `## 앱` · `## 웹` 으로 나눈다([[ADR-003]] 결정 11). 관련 소스 표와 동작 표가 중심이다. 왜 그렇게 만들었는지는 `[[ADR-NNN]]` 으로 ADR 에 넘긴다.
- **ADR**(`adr/`)에는 결정과 그 이유, 그리고 그 결정을 지키는 테스트를 적는다. 결정이 바뀌면 같은 파일에 새 번호를 덧붙여 다시 쓴다. 규칙은 [ADR.md](./ADR.md) 머리에 있다.
- 두 종류 모두 **지금 구현된 것만** 적는다. 바뀌기 전 내용은 git 히스토리에 있다.
- 문서의 소스 경로(`features/auth/store.ts` 등)는 그 파일이 든 패키지의 소스 폴더 기준이다. 앱은 `apps/mobile/src`, core 는 `packages/core`, 글자 계단 · 아이콘 좌표 · 스플래시의 잎과 이름 글자 · 보스 난이도 배지 색 · 고가 드롭의 오로라 색 · 고가 드롭 연출의 배경색과 아이템 자리 · 캐릭터 초상화의 치수와 호는 `packages/tokens` 다. 웹의 파일은 앱과 겹치는 폴더가 있어 `apps/web/src/` 부터 적는다. 어느 폴더가 어느 패키지에 있는지는 [architecture.md](./foundation/architecture.md) 의 디렉터리에 있다.

## 기능

| 카테고리 | 문서 | 다루는 것 | 결정 |
|---|---|---|---|
| `today` | [features/today.md](./features/today.md) | 첫 화면 위젯 격자 · 빠른 이동 · MASPI 위젯 · 대표 캐릭터 동작 · 웹 today 페이지 · 태블릿 배치 | [[ADR-058]] · [[ADR-089]] · [[ADR-147]] · [[ADR-191]] · [[ADR-335]] · [[ADR-396]] |
| `content-scheduler` | [features/content-scheduler.md](./features/content-scheduler.md) | 일일 · 주간 컨텐츠와 메이플 ID 마다의 공유 컨텐츠 진행 · 웹 컨텐츠 스케줄러 페이지 | [[ADR-032]] · [[ADR-033]] · [[ADR-034]] · [[ADR-035]] · [[ADR-331]] · [[ADR-335]] · [[ADR-493]] · [[ADR-580]] |
| `boss-scheduler` | [features/boss-scheduler.md](./features/boss-scheduler.md) | 보스 진행 · 파티 인원 · 보스 관리 · 웹 보스 스케줄러 페이지 | [[ADR-036]] · [[ADR-037]] · [[ADR-038]] · [[ADR-039]] · [[ADR-093]] · [[ADR-335]] · [[ADR-364]] · [[ADR-580]] |
| `boss-profit` | [features/boss-profit.md](./features/boss-profit.md) | 보스 수익 기록과 기간 · 웹 보스 수입 페이지 | [[ADR-040]] · [[ADR-041]] · [[ADR-042]] · [[ADR-043]] · [[ADR-092]] · [[ADR-335]] · [[ADR-400]] |
| `item-drop` | [features/item-drop.md](./features/item-drop.md) | 드롭 기록 · 판매 가격 · 연출 · 웹 드롭 기록 창 · 아이템 가격 입력 창 | [[ADR-044]] · [[ADR-045]] · [[ADR-335]] · [[ADR-400]] |
| `cashbook` | [features/cashbook.md](./features/cashbook.md) | 수입 · 지출 캘린더와 손입력 · 웹 가계부 페이지 | [[ADR-046]] · [[ADR-047]] · [[ADR-048]] · [[ADR-049]] · [[ADR-095]] · [[ADR-100]] · [[ADR-117]] · [[ADR-137]] · [[ADR-160]] · [[ADR-161]] · [[ADR-335]] · [[ADR-404]] |
| `stats` | [features/stats.md](./features/stats.md) | 기간별 수익 · 지출 통계 · 웹 통계 페이지 | [[ADR-002]] · [[ADR-335]] · [[ADR-412]] |
| `inventory` | [features/inventory.md](./features/inventory.md) | 팔지 않고 가진 아이템 · 판매 · 수정 · 삭제 · 넣기 · 웹 인벤토리 창과 페이지 | [[ADR-209]] · [[ADR-335]] · [[ADR-422]] |
| `trade-history` | [features/trade-history.md](./features/trade-history.md) | 아이템을 사고판 기록의 목록 · 필터 · 상세 시트 · 웹 거래 내역 페이지 | [[ADR-228]] · [[ADR-335]] · [[ADR-411]] |
| `party-appointments` | [features/party-appointments.md](./features/party-appointments.md) | 파티 일정과 알림 · 웹 파티 스케줄 페이지 | [[ADR-051]] · [[ADR-335]] · [[ADR-459]] |
| `utility` | [features/utility.md](./features/utility.md) | 도구 목록 · MASPI · 판매 분배금 계산기 · 주간 보스 수입 계산기 · 웹 유틸리티 홈 · 판매 분배금 계산기 · MASPI · 주간 보스 수입 계산기 페이지 | [[ADR-001]] · [[ADR-074]] · [[ADR-071]] · [[ADR-335]] · [[ADR-350]] |
| `mvp-grade` | [features/mvp-grade.md](./features/mvp-grade.md) | MVP 등급과 수수료 | [[ADR-050]] |
| `character` | [features/character.md](./features/character.md) | 추적 캐릭터 · 캐릭터 관리 · 선택 · 초상화 | [[ADR-028]] · [[ADR-029]] · [[ADR-030]] · [[ADR-031]] |
| `auth` | [features/auth.md](./features/auth.md) | API 키 · 넥슨 로그인 · 로그인 뒤 기록 받기 모달 · 웹 로그인 창 · 인증 알림 창 | [[ADR-024]] · [[ADR-025]] · [[ADR-307]] · [[ADR-335]] · [[ADR-427]] |
| `app-entry` | [features/app-entry.md](./features/app-entry.md) | 온보딩 · 첫 화면 · 웹 비로그인 홈 · 웹 부팅 · 주소 막기 · 온보딩 창 · 휴대폰 기록 먼저 올리기 · 이전 기기 기록 먼저 올리기 | [[ADR-026]] · [[ADR-027]] · [[ADR-099]] · [[ADR-307]] · [[ADR-335]] · [[ADR-458]] · [[ADR-427]] |
| `tutorial` | [features/tutorial.md](./features/tutorial.md) | 페이지에 처음 들어왔을 때 보여 주는 튜토리얼의 단계와 문구 · 뜨는 때 · 다시 보기 | [[ADR-564]] |
| `settings` | [features/settings.md](./features/settings.md) | 더보기 · 설정 · 데이터 삭제 · 웹 더보기 페이지 · 개발 노트 · 문의 · 웹 공지와 개발 노트와 FAQ 페이지 | [[ADR-052]] · [[ADR-053]] · [[ADR-335]] · [[ADR-416]] · [[ADR-523]] |
| `theme` | [features/theme.md](./features/theme.md) | 테마 · 색 토큰 · 배경 그림 | [[ADR-054]] · [[ADR-055]] |
| `notice` | [features/notice.md](./features/notice.md) | 운영자 공지 · 넥슨 공지 · 웹 공지 줄 · 소식 창 · 웹 공지 페이지 | [[ADR-057]] · [[ADR-335]] · [[ADR-416]] |
| `notifications` | [features/notifications.md](./features/notifications.md) | 로컬 알림 · 공지 푸시 | [[ADR-056]] |
| `live-update` | [features/live-update.md](./features/live-update.md) | OTA 업데이트 | [[ADR-011]] · [[ADR-012]] |
| `splash` | [features/splash.md](./features/splash.md) | 스플래시 · 앱 아이콘 | [[ADR-013]] |
| `ads` | [features/ads.md](./features/ads.md) | 광고 | [[ADR-014]] · [[ADR-470]] |
| `site` | [features/site.md](./features/site.md) | 안내 사이트 | [[ADR-015]] |

## 공통 토대

| 카테고리 | 문서 | 다루는 것 | 결정 |
|---|---|---|---|
| `product` | [foundation/product.md](./foundation/product.md) | 앱이 무엇이고 누구를 위한 것인지 | - |
| `architecture` | [foundation/architecture.md](./foundation/architecture.md) | 디렉터리 · 계층 · 어댑터 경계 · 쿼리 캐시 · 테스트 | [[ADR-004]] · [[ADR-005]] · [[ADR-006]] · [[ADR-142]] · [[ADR-307]] |
| `navigation` | [foundation/navigation.md](./foundation/navigation.md) | 앱의 화면 스택 · 하단바 · 하단바 순서, 웹의 주소 · 상단 바 · 좁은 폭의 메뉴 서랍 | [[ADR-059]] · [[ADR-152]] · [[ADR-307]] · [[ADR-335]] |
| `design-system` | [foundation/design-system.md](./foundation/design-system.md) · [글자 체계](./foundation/design-system/typography.md) · [디자인 아티팩트](./foundation/design-system/artifacts.md) | 디자인 원칙 · 공용 부품 · 시트 · 화면 틀 · 글자 · 시안 규칙, 웹의 색 · 글꼴 · 커서 · 페이지 틀과 폭 구간 | [[ADR-060]] · [[ADR-061]] · [[ADR-062]] · [[ADR-063]] · [[ADR-064]] · [[ADR-086]] · [[ADR-150]] · [[ADR-335]] · [[ADR-191]] · [[ADR-250]] · [[ADR-307]] |
| `nexon-api` | [foundation/nexon-api.md](./foundation/nexon-api.md) · [넥슨 AI 에이전트 가이드](./foundation/nexon-api/agent-guide.md) | 넥슨 Open API 호출과 동기화 · 넥슨이 낸 호출 규칙 원문 | [[ADR-021]] |
| `error-resilience` | [foundation/error-resilience.md](./foundation/error-resilience.md) | 실패 처리 · 이어서 하는 작업 · 서버 점검 잠금 · 서버 대기실 · 웹의 없는 주소 | [[ADR-022]] · [[ADR-023]] · [[ADR-261]] · [[ADR-548]] · [[ADR-513]] |
| `game-data` | [foundation/game-data.md](./foundation/game-data.md) | 보스 · 드롭 · 지출 목록 같은 게임 수치와 화면 FAQ 문구 | [[ADR-019]] · [[ADR-020]] · [[ADR-150]] · [[ADR-187]] |
| `server` | [foundation/server.md](./foundation/server.md) | 우리 서버의 경로와 인증 · 드롭 시세 · MASPI | [[ADR-016]] · [[ADR-017]] · [[ADR-071]] |
| `server-sync` | [foundation/server-sync.md](./foundation/server-sync.md) | 앱이 서버로 올리는 값 · 신원 · 부계정 등록 · 기록이 바뀌면 대기 표에 넣기 · 처음 동기화와 그 잠금 화면 · 처음 올리기 경로 · 올리기 · 거절 알림 · 손으로 적는 저장(서버가 받은 뒤에 끝나는 저장과 그 경로) · 받기와 받은 줄 넣기 · 주인의 기록 비우기 · 키 없는 부계정의 기록 · 데이터 삭제 · 로그인과 로그아웃 · 로그인 뒤 받기 진행 모달 · 받은 범위와 페이지를 열 때 받기 · 부계정 해제 · 화면 종류에 따라 서버에서 받는 때 | [[ADR-018]] · [[ADR-099]] · [[ADR-102]] · [[ADR-158]] · [[ADR-575]] · [[ADR-579]] |
| `persistence` | [persistence/README.md](./persistence/README.md) | 기기 저장소 · SQLite 스키마 · 데이터 수명 · 1.1.0 기기 변환 · 웹의 브라우저 저장소 | [[ADR-007]] · [[ADR-078]] · [[ADR-096]] · [[ADR-286]] · [[ADR-307]] |
| `release` | [foundation/release.md](./foundation/release.md) | 스토어 빌드 · 서명 · 버전 · 브랜치 | [[ADR-008]] · [[ADR-009]] · [[ADR-010]] · [[ADR-188]] |
| `docs` | [foundation/writing.md](./foundation/writing.md) | 문서 · 주석 · 앱 문구 쓰는 규칙 | [[ADR-003]] |

## 작업마다 볼 문서

- **작업을 시작할 때**: [[ADR-188]] 결정 11 · 12 · 21. 이슈 마일스톤으로 운영 버전 · 릴리즈 대기 버전 · 새 버전 가운데 어느 버전의 일인지 먼저 정한다. 운영 버전의 고침은 hotfix, 릴리즈 대기 버전의 고침은 `patch/x.y.z`, 새 버전의 작업은 develop 이다. 이슈 제목 앞에는 앱 · 웹 · 서버 가운데 어디의 일인지 적는다.
- **맥에서 파일을 만드는 작업을 시작할 때와 끝낼 때**: [[ADR-188]] 결정 18. 시작하기 전에 외장 SSD(`/Volumes/MapleDev`)가 열려 있는지 보고, 없으면 어떻게 할지 사용자에게 묻는다. 끝나면 그 작업의 워크트리와 임시 파일을 지우고, 남기면 이유와 지워도 되는 때를 적는다.
- **사용자에게 물을 것이 생겼을 때**: [[ADR-188]] 결정 10. 묻기 전에 그 주제의 ADR 결정과 문서, 지금 코드, 실제 값을 모두 확인하고, 다듬은 질문을 한 번에 낸다.
- **작업 중에 잘못된 문서 · 주석, 린트 경고, 실패하는 테스트를 찾았을 때**: [[ADR-188]] 결정 13. 지금 작업과 관계가 없어도 같은 작업에서 고친다. 보고만 하고 넘어가지 않는다.
- **결정을 적거나 바꿀 때**: [[ADR-188]] 결정 14 · 15. 결정이 전제를 바꾸면 옛 전제의 말로 `docs/` 전체를 찾아 고친다. 구현하기 전의 결정과 앞으로 바뀔 일은 ⚪ ADR 에만 적고, 기능 문서는 구현과 같은 PR 에서 고친다.
- **구현을 마치고 머지하기 전**: [[ADR-188]] 결정 16. `/review` 로 코드 리뷰를 하고, 위반이 나오면 고친 뒤 머지한다.
- **화면이나 기능을 만들거나 고칠 때**: 그 기능 문서와 ADR, 그리고 [foundation/architecture.md](./foundation/architecture.md) 의 계층 규칙과 [foundation/design-system.md](./foundation/design-system.md) 의 공용 부품.
- **디자인을 고치거나 시안을 만들 때**: [foundation/design-system.md](./foundation/design-system.md) 의 `디자인 작업 전에` 부터 읽는다.
- **넥슨 Open API 를 부르거나 그 응답을 다룰 때**: [foundation/nexon-api/agent-guide.md](./foundation/nexon-api/agent-guide.md) 를 먼저 읽고, [foundation/nexon-api.md](./foundation/nexon-api.md) 의 실측을 본다. 둘이 다르면 사용자에게 묻는다.
- **게임 수치를 바꿀 때**: [foundation/game-data.md](./foundation/game-data.md). 값은 반드시 사용자에게 확인받는다.
- **저장 형식을 바꿀 때**: [persistence/](./persistence/README.md) 의 해당 문서와 그 기능 문서.
- **기존 사용자의 기기 데이터를 다룰 때**: [persistence/capacitor-storage.md](./persistence/capacitor-storage.md). 이름에 `capacitor` 가 붙은 파일을 지우면 안 되는 이유가 여기 있다.
- **스토어에 올릴 바이너리를 만들 때**: [foundation/release.md](./foundation/release.md). **업로드하면 그 자리에서 지문을 등록한다**(같은 문서의 `업로드하면 곧바로: 지문 등록`, [[ADR-188]] 결정 5). OTA 발행은 [features/live-update.md](./features/live-update.md) 를 본다.
- **문서 · 주석 · 앱 문구를 쓸 때**: [foundation/writing.md](./foundation/writing.md).
- **브랜치를 따거나 핫픽스 · 출시를 할 때, ADR 새 번호가 필요할 때**: [[ADR-188]].
