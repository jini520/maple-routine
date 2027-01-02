# Architecture Decision Records (인덱스)

결정 원장의 인덱스다. 전문은 [`adr/`](./adr/) 에 파일 하나씩 있다. 필요한 결정만 열고, 전체를
컨텍스트에 올리지 말 것. 아래 결정 목록에는 **한 파일에 한 줄**만 넣는다. 요약을 쌓으면 이 파일이
다시 불어난다(옛 인덱스는 507KB 까지 불었다).

## 파일 이름 규칙

```
ADR-{번호목록}_{카테고리}_{기능}.md

ADR-001_boss-profit_drop-records.md
ADR-001+010_boss-profit_drop-records.md    결정이 바뀌어 010 을 덧붙인 뒤
```

- **번호**는 세 자리다. 여러 개면 `+` 로 잇고, 처음 생긴 번호가 맨 앞에 온다. 그래서 정렬 순서가
  바뀌지 않는다.
- **카테고리**는 아래 카테고리 표의 slug 만 쓴다.
- **기능**은 그 카테고리 안에서 이 문서가 다루는 대상이다. 코드에 있는 이름을 영어 slug(소문자와
  `-`)로 쓴다.
- 대괄호 · 쉼표 · 공백 · 한글은 넣지 않는다. 대괄호는 zsh 의 패턴 문자라 매번 따옴표가 필요하다.
  한글은 macOS 와 GitHub 의 유니코드 정규화가 달라 같은 파일이 다른 이름으로 잡힌다.

**한 기능의 결정은 한 파일에 둔다.** 그 기능의 결정이 바뀌면 새 파일을 만들지 않는다. 새 번호를
파일 이름 끝에 `+NNN` 으로 덧붙이고 같은 파일에 이어 쓴다.

**새 번호는 `node scripts/adr-number.mjs` 로 받는다**([[ADR-188]] 결정 8). 손으로 고르지 않는다. 핫픽스는
main 에서 따므로 develop 에서 이미 쓴 번호가 그 브랜치에 보이지 않는다. 스크립트는 origin 의 main · develop ·
release · hotfix 와 열린 PR, 이 맥의 모든 워크트리를 함께 본다.

**문서끼리는 번호로 가리킨다**(`[[ADR-NNN]]`). 번호가 붙을 때마다 파일 이름이 바뀌므로 경로로
걸면 링크가 끊어진다. 번호는 파일 이름이 바뀌어도 남는다.

## 옮긴 번호

한 파일을 나누면 그 파일에 붙어 있던 번호가 새 파일로 옮겨 간다. 나누기 전에 딴 main · release 는 다음 출시까지 옛 파일 이름을
갖고 있어서, 번호 스크립트가 같은 번호를 서로 다른 파일이 쓴다고 본다. 옮긴 번호를 여기 적으면 스크립트가 옛 파일의 그 번호를
새 파일의 것으로 센다([[ADR-188]] 결정 8). 파일 이름은 `카테고리_기능` 으로 적는다.

| 번호 | 옛 파일 | 새 파일 |
|---|---|---|
| ADR-350 | `design-system_web-screens` | `utility_web-page` |
| ADR-364 | `design-system_web-screens` | `boss-scheduler_web-page` |
| ADR-396 | `design-system_web-screens` | `today_web-page` |
| ADR-399 | `design-system_web-screens` | `boss-scheduler_web-page` |
| ADR-400 | `design-system_web-screens` | `boss-profit_web-page` |
| ADR-402 | `design-system_web-screens` | `boss-profit_web-page` |
| ADR-403 | `design-system_web-screens` | `boss-profit_web-page` |
| ADR-404 | `design-system_web-screens` | `cashbook_web-page` |
| ADR-405 | `design-system_web-screens` | `cashbook_web-page` |
| ADR-407 | `design-system_web-screens` | `cashbook_web-page` |
| ADR-408 | `design-system_web-screens` | `cashbook_web-page` |
| ADR-409 | `design-system_web-screens` | `cashbook_web-page` |
| ADR-410 | `design-system_web-screens` | `cashbook_web-page` |
| ADR-411 | `design-system_web-screens` | `trade-history_web-page` |
| ADR-412 | `design-system_web-screens` | `stats_web-page` |
| ADR-413 | `design-system_web-screens` | `utility_web-page` |
| ADR-414 | `design-system_web-screens` | `utility_web-page` |
| ADR-415 | `design-system_web-screens` | `utility_web-page` |
| ADR-416 | `design-system_web-screens` | `settings_web-page` |
| ADR-417 | `design-system_web-screens` | `settings_web-page` |
| ADR-418 | `design-system_web-screens` | `settings_web-page` |
| ADR-419 | `design-system_web-screens` | `settings_web-page` |
| ADR-420 | `design-system_web-screens` | `settings_web-page` |
| ADR-422 | `design-system_web-screens` | `inventory_web-page` |
| ADR-427 | `design-system_web-screens` | `app-entry_web-entry` |
| ADR-453 | `design-system_web-screens` | `app-entry_web-entry` |
| ADR-458 | `design-system_web-screens` | `app-entry_web-landing` |
| ADR-459 | `design-system_web-screens` | `party-appointments_web-page` |
| ADR-467 | `design-system_web-screens` | `boss-profit_web-page` |
| ADR-475 | `design-system_web-screens` | `today_web-page` |
| ADR-488 | `design-system_web-screens` | `utility_web-page` |
| ADR-490 | `design-system_web-screens` | `utility_web-page` |

## 상태

| 배지 | 뜻 |
|---|---|
| 🟢 유효 | 지금 코드가 이 결정대로 돈다 |
| ⚪ 미구현 | 결정만 있고 코드가 없다. 착수 전에 다시 읽을 것 |

상태는 이 둘뿐이다. 결정 일부가 뒤집히면 죽은 결정을 본문에서 지우고, 남은 결정만으로 다시 쓴다.
결정이 전부 죽으면 파일을 지우고, 인덱스 행과 문서의 `[[…]]` 인용도 걷는다. 죽은 정책이 파일에
남아 있으면 다음 세션이 그것을 읽고 되살리기 때문이다. 옛 내용은 git 히스토리에 있다.

## 카테고리

카테고리 하나가 기능 문서 하나와 짝이다. 옛 ADR 을 나누다 맞지 않는 것이 나오면 이 표를 먼저
고친다.

| slug | 다루는 것 | 기능 문서 |
|---|---|---|
| `auth` | API 키 입력 · 검증 · 넥슨 로그인 | `features/auth.md` |
| `app-entry` | 앱을 켜면 서는 화면 · 캐릭터 설정 · 웹 비로그인 홈 | `features/app-entry.md` |
| `character` | 추적 캐릭터 · 캐릭터 관리 · 캐릭터 선택 · 초상화 | (재작성 때 정한다) |
| `content-scheduler` | 일일 · 주간 컨텐츠 진행 | `features/content-scheduler.md` |
| `boss-scheduler` | 보스 진행 · 파티 인원 · 분배 비율 | `features/boss-scheduler.md` |
| `boss-profit` | 보스 수익 기록 · 기간 | `features/boss-profit.md` |
| `item-drop` | 드롭 아이템 기록 · 드롭 히스토리 | `features/item-drop.md` |
| `today` | 첫 화면 위젯 격자 | `features/today.md` |
| `utility` | 도구 목록 · 판매 분배금 계산기 | `features/utility.md` |
| `cashbook` | 수익 · 지출 캘린더 · 손입력 | `features/cashbook.md` |
| `stats` | 기간별 수익 · 지출 통계 | `features/stats.md` |
| `inventory` | 팔지 않고 가진 아이템 · 판매 · 수정 · 삭제 | `features/inventory.md` |
| `trade-history` | 아이템을 사고판 기록의 목록 · 필터 · 상세 시트 | `features/trade-history.md` |
| `mvp-grade` | MVP 등급 · 수수료 · 할인 | `features/mvp-grade.md` |
| `party-appointments` | 파티 약속 · 약속 알림 | `features/party-appointments.md` |
| `settings` | 설정 화면 · 안내 · 계정 데이터 | `features/settings.md` |
| `theme` | 테마 · 색 토큰 · 배경 | `features/theme.md` |
| `notifications` | 로컬 알림 · 공지 푸시 | `features/notifications.md` |
| `live-update` | OTA 업데이트 | `features/live-update.md` |
| `tutorial` | 튜토리얼 | `features/tutorial.md` |
| `splash` | 스플래시 | `features/splash.md` |
| `ads` | 광고 | `features/ads.md` |
| `site` | 안내 사이트 | `features/site.md` |
| `notice` | 운영자 공지 · 넥슨 공지 | (재작성 때 정한다) |
| `navigation` | 하단바 · 스택 · 화면 전환 | (재작성 때 정한다) |
| `server` | 서버 자체 · 서버 계정 · 서버 배포 | (재작성 때 정한다) |
| `server-sync` | 앱이 서버로 보내는 값 | (기능 문서 없음, 재작성 때 정한다) |
| `architecture` | 디렉터리 · 레이어 · 어댑터 경계 · 테스트 | `foundation/architecture.md` |
| `nexon-api` | 넥슨 Open API 호출 · 정규화 · 호출 제한 | `foundation/nexon-api.md` |
| `error-resilience` | 실패 처리 · 빈 상태 · 이어서 하는 작업 | `foundation/error-resilience.md` |
| `design-system` | 공용 컴포넌트 · 시트 · 타이포 · 아이콘 | `foundation/design-system.md` |
| `game-data` | 보스 표 · 드롭 표 등 게임 수치 데이터 | `foundation/game-data.md` |
| `release` | 스토어 빌드 · 서명 · 버전 · 브랜치 | `foundation/release.md` |
| `persistence` | 기기 저장소 · SQLite 스키마 · 옛 저장소 읽기 | `persistence/` |
| `docs` | 문서 · 주석 · ADR 자체의 규칙 | `README.md` |

## 문서 형식

```markdown
# ADR-001+010 보스 수익 드롭 기록

> 🟢 유효
> 옛 번호: ADR-067 · ADR-113 · ADR-127
> 관련 소스: `features/boss-profit/` · `storage/boss-profit`

## 배경
이 결정이 왜 필요했는지.

## 결정

### 결정 1. 한 줄로 쓴 결정
이유를 같은 자리에 쓴다.

## 테스트
| 파일 | 확인하는 것 |
|---|---|
| `features/boss-profit/__tests__/store.test.ts` | 이 결정이 깨지면 무엇이 실패하는지 |

## 열린 질문
반드시 풀어야 하는 것만 남긴다.

## 번호 기록
- ADR-001 (2026-10-20): 처음 작성
- ADR-010 (2026-11-02): 결정 3 을 바꿨다. 이유 한 줄
```

- `### 결정 N.` 제목 형식을 지킨다. 그래야 `[[ADR-NNN]] 결정 3` 같은 인용을 테스트가 검사할 수 있다.
  결정 번호는 파일 안에서 하나씩 늘린다. 덧붙인 번호도 같은 줄을 잇는다.
- **테스트** 표에는 이 결정을 지키는 테스트만 적는다. 값 하나를 그대로 비교하거나 입력과 출력이
  뻔한 테스트는 코드에서 지운다.
- **번호 기록**은 파일 이름의 번호마다 무엇을 더하거나 바꿨는지 한 줄씩 적는다. 지운 결정의 본문은
  남기지 않는다.

## 결정 목록

파일 하나에 한 줄이다. 행 형식은 `| [ADR-001+010](./adr/ADR-001+010_boss-profit_drop-records.md) | 🟢 | boss-profit | 보스 수익 드롭 기록 |` 이다.

| ADR | 상태 | 카테고리 | 제목 |
|---|---|---|---|
| [ADR-001+084+235+241+247+338](./adr/ADR-001+084+235+241+247+338_utility_item-split.md) | 🟢 | utility | 판매 분배금 계산기 · 정산 금액 복사 · 비율 % 입력 · 유틸리티 도구 분류 · 웹 모양 도구 카드 |
| [ADR-002+094+165+237+365+368+455](./adr/ADR-002+094+165+237+365+368+455_stats_overview.md) | 🟢 | stats | 통계 화면 |
| [ADR-003+273+283+381](./adr/ADR-003+273+283+381_docs_writing-rules.md) | 🟢 | docs | 문서 · 주석 · 앱 문구 쓰는 규칙 |
| [ADR-004+065](./adr/ADR-004+065_architecture_local-first-adapters.md) | 🟢 | architecture | 기기 저장소와 네이티브 어댑터 경계 |
| [ADR-005+308+334+380+386+387+388](./adr/ADR-005+308+334+380+386+387+388_architecture_react-native.md) | ⚪ | architecture | React Native 앱 하나로 만들고, 웹과 한 저장소에 둔다 |
| [ADR-006+069+154+271+284+303+318](./adr/ADR-006+069+154+271+284+303+318_architecture_testing.md) | 🟢 | architecture | 테스트 러너 · 검증 명령 · 네이티브 빌드 캐시 |
| [ADR-007+077+323](./adr/ADR-007+077+323_persistence_sqlite.md) | 🟢 | persistence | SQLite 커넥션 · 스키마 진화 · 기본키 |
| [ADR-008](./adr/ADR-008_release_android-signing.md) | 🟢 | release | Android 릴리스 서명 |
| [ADR-009](./adr/ADR-009_release_binary-size.md) | 🟢 | release | 에셋과 스토어 바이너리 크기 |
| [ADR-010](./adr/ADR-010_release_ios-scene.md) | 🟢 | release | 화면 회전 잠금과 iOS 씬 |
| [ADR-011+138+257+272](./adr/ADR-011+138+257+272_live-update_protocol.md) | 🟢 | live-update | OTA 발행과 프로토콜 |
| [ADR-012+139+183+210](./adr/ADR-012+139+183+210_live-update_prompt.md) | 🟢 | live-update | 업데이트 동의 모달과 적용 |
| [ADR-013+151+232](./adr/ADR-013+151+232_splash_boot.md) | 🟢 | splash | 스플래시와 앱 아이콘 |
| [ADR-014](./adr/ADR-014_ads_inline.md) | 🟢 | ads | 광고 배선 |
| [ADR-015+156+265+509](./adr/ADR-015+156+265+509_site_guide.md) | 🟢 | site | 안내 사이트 |
| [ADR-016+167+181+197+264+266+280+304+343+395+485+565+570+574](./adr/ADR-016+167+181+197+264+266+280+304+343+395+485+565+570+574_server_platform.md) | ⚪ | server | 서버 구성 · DB 박스 설정 · 관리 화면 짜임 |
| [ADR-017+159+172+185+194+571](./adr/ADR-017+159+172+185+194+571_server_users.md) | 🟢 | server | 서버의 사용자와 신원 · 로그아웃과 계정 삭제 · 키 사용자 합치기 · 추천인 코드 |
| [ADR-018](./adr/ADR-018_server-sync_drop-price.md) | 🟢 | server-sync | 드롭 기록의 id 와 월드 |
| [ADR-019](./adr/ADR-019_game-data_reference.md) | 🟢 | game-data | 게임 데이터의 규칙 |
| [ADR-020+097+103+140+244+263+430+443+446+482+487](./adr/ADR-020+097+103+140+244+263+430+443+446+482+487_game-data_server-catalog.md) | 🟢 | game-data | 게임 데이터 서버 표와 기기 사본 |
| [ADR-021+195+329](./adr/ADR-021+195+329_nexon-api_sync.md) | 🟢 | nexon-api | 넥슨 API 호출과 스케줄러 동기화 |
| [ADR-022+081+583](./adr/ADR-022+081+583_error-resilience_failure-states.md) | 🟢 | error-resilience | 실패를 알리는 방법과 기간 데이터 상태 |
| [ADR-023](./adr/ADR-023_error-resilience_resumable-task.md) | 🟢 | error-resilience | 이어서 하는 작업과 기록 판 알림 |
| [ADR-024+196+588](./adr/ADR-024+196+588_auth_api-key.md) | 🟢 | auth | API 키 로그인과 키 재입력 |
| [ADR-025+068+083+105+166+169+170+171+192+207+233](./adr/ADR-025+068+083+105+166+169+170+171+192+207+233_auth_nexon-login.md) | 🟢 | auth | 넥슨 로그인 |
| [ADR-026+309](./adr/ADR-026+309_app-entry_onboarding.md) | 🟢 | app-entry | 온보딩 흐름 |
| [ADR-027](./adr/ADR-027_app-entry_cold-start.md) | 🟢 | app-entry | 콜드 스타트 첫 화면 |
| [ADR-028+529+598](./adr/ADR-028+529+598_character_tracking.md) | 🟢 | character | 추적 캐릭터 · 메이플 ID 비활성화 |
| [ADR-029+108](./adr/ADR-029+108_character_manage.md) | 🟢 | character | 캐릭터 관리 화면 |
| [ADR-030+371](./adr/ADR-030+371_character_selection.md) | 🟢 | character | 캐릭터 선택 |
| [ADR-031+155+177+219+450+463+540](./adr/ADR-031+155+177+219+450+463+540_character_portrait.md) | 🟢 | character | 캐릭터 초상화 |
| [ADR-032+204+299](./adr/ADR-032+204+299_content-scheduler_cache.md) | 🟢 | content-scheduler | 스케줄러 응답 병합과 캐시 |
| [ADR-033+274+358+448+581](./adr/ADR-033+274+358+448+581_content-scheduler_cards.md) | 🟢 | content-scheduler | 컨텐츠 종류와 완료 판정 |
| [ADR-034+175+298+311+360+372](./adr/ADR-034+175+298+311+360+372_content-scheduler_tracking-mode.md) | 🟢 | content-scheduler | 자동 · 수동 추적 모드와 컨텐츠 관리 · 두 관리 화면의 `저장` |
| [ADR-035+359](./adr/ADR-035+359_content-scheduler_layout.md) | 🟢 | content-scheduler | 스케줄러 화면의 레일 아래 간격과 묶음 제목 |
| [ADR-036+312+320+373+479](./adr/ADR-036+312+320+373+479_boss-scheduler_boss-list.md) | 🟢 | boss-scheduler | 보스 스케줄러 목록과 보스 관리 화면 · 보스 관리의 초안과 `저장` |
| [ADR-037+435](./adr/ADR-037+435_boss-scheduler_completion.md) | 🟢 | boss-scheduler | 보스 완료 판정과 주간 한도 |
| [ADR-038+220+238+288+313](./adr/ADR-038+220+238+288+313_boss-scheduler_party.md) | 🟢 | boss-scheduler | 보스 파티 인원과 결정석 분배 비율 · 결정석을 팔지 않은 처치의 `제외` · 비율 % 입력과 받는 금액 |
| [ADR-039+242+361+483](./adr/ADR-039+242+361+483_boss-scheduler_card.md) | 🟢 | boss-scheduler | 보스 타일과 일러스트 |
| [ADR-040+208](./adr/ADR-040+208_boss-profit_records.md) | 🟢 | boss-profit | 보스 수익 기록 |
| [ADR-041+203+374](./adr/ADR-041+203+374_boss-profit_period.md) | 🟢 | boss-profit | 보스 수익 기간 |
| [ADR-042+135+178+212+221](./adr/ADR-042+135+178+212+221_boss-profit_amounts.md) | 🟢 | boss-profit | 보스 수익 금액 표시 · 결정석 판매 한도를 넘긴 처치의 0 메소 |
| [ADR-043+270](./adr/ADR-043+270_boss-profit_layout.md) | 🟢 | boss-profit | 보스 수익 화면 배치 |
| [ADR-044+066+076+111+120+239+289](./adr/ADR-044+066+076+111+120+239+289_item-drop_records.md) | 🟢 | item-drop | 드롭 기록 · 가격 · 히스토리 |
| [ADR-045](./adr/ADR-045_item-drop_effect.md) | 🟢 | item-drop | 고가 드롭 연출과 강조 |
| [ADR-046](./adr/ADR-046_cashbook_calendar.md) | 🟢 | cashbook | 가계부 캘린더 |
| [ADR-047+190+217+225+231+245+296+441](./adr/ADR-047+190+217+225+231+245+296+441_cashbook_entries.md) | 🟢 | cashbook | 가계부 기록과 금액 · 메포 지출의 억 단위 판매 · 같은 날 같은 분류의 손입력 줄 합치기 · 주간 보스 수입 이전과 그 마지막 입력 기억 · 메소마켓 환전 수수료 · 펼친 강화 줄의 장비 그림 |
| [ADR-048+070+118+126+214+226+246+256+406](./adr/ADR-048+070+118+126+214+226+246+256+406_cashbook_entry-sheet.md) | 🟢 | cashbook | 가계부 입력 시트 · 아이템 구매 · 판매 메모 · 에픽던전 리워드의 마지막 입력 기억 · 닫힌 묶음 숨기기 |
| [ADR-049+127+157+199+206+211+215+253+367+515+520+541+542](./adr/ADR-049+127+157+199+206+211+215+253+367+515+520+541+542_cashbook_hunting.md) | 🟢 | cashbook | 사냥 수입 |
| [ADR-050+110+128](./adr/ADR-050+110+128_mvp-grade_fees.md) | 🟢 | mvp-grade | MVP 등급과 수수료 · 스타포스 비용 |
| [ADR-051+075+090+236+300+354+357+533+547+549+589](./adr/ADR-051+075+090+236+300+354+357+533+547+549+589_party-appointments_schedule.md) | 🟢 | party-appointments | 파티 스케줄 |
| [ADR-052+104+114+124+162+163+255+267+600](./adr/ADR-052+104+114+124+162+163+255+267+600_settings_screen.md) | 🟢 | settings | 더보기 · 설정 화면과 개발 노트 · 앱 안 리뷰 요청 · 카드 안 칸 · 문의 모달 |
| [ADR-053+067+122+145](./adr/ADR-053+067+122+145_settings_cache-data.md) | 🟢 | settings | 데이터 삭제 |
| [ADR-054+115+132](./adr/ADR-054+115+132_theme_tokens.md) | 🟢 | theme | 테마와 색 토큰 · 테마 페이지 |
| [ADR-055+468](./adr/ADR-055+468_theme_backdrops.md) | 🟢 | theme | 테마 배경 그림 |
| [ADR-056+072+164+182](./adr/ADR-056+072+164+182_notifications_local.md) | 🟢 | notifications | 알림 예약과 공지 구독 |
| [ADR-057+125+198+227+262+282+391](./adr/ADR-057+125+198+227+262+282+391_notice_feed.md) | 🟢 | notice | 운영자 공지와 넥슨 공지 |
| [ADR-058+087+176+179+248+355+421+423+531+545+551+586+596+601](./adr/ADR-058+087+176+179+248+355+421+423+531+545+551+586+596+601_today_widgets.md) | 🟢 | today | today 위젯 격자 · MASPI 위젯 |
| [ADR-059+136+224+346+348+370+377+384+385+439+603](./adr/ADR-059+136+224+346+348+370+377+384+385+439+603_navigation_stack.md) | 🟢 | navigation | 화면 스택과 하단바 |
| [ADR-060+073+079+085+088+107+109+130+133+314+376+534](./adr/ADR-060+073+079+085+088+107+109+130+133+314+376+534_design-system_components.md) | 🟢 | design-system | 공용 부품의 계층과 기본 부품 |
| [ADR-061+149+315+454](./adr/ADR-061+149+315+454_design-system_states.md) | 🟢 | design-system | 빈 상태 · 로딩 · 실패 · 갱신 시각 · 토스트 · 안내 띠 표시 |
| [ADR-062+082+091+106+119+123+129+131+134+141+148+240+316+332+352+379+447](./adr/ADR-062+082+091+106+119+123+129+131+134+141+148+240+316+332+352+379+447_design-system_sheets.md) | 🟢 | design-system | 시트 · 상단 시트 · 모달 · 팝오버 · 입력 카드 · ＋ 버튼 · 드롭다운 |
| [ADR-063+080+113+116+146+184+223+268+451](./adr/ADR-063+080+113+116+146+184+223+268+451_design-system_layout.md) | 🟢 | design-system | 화면 틀 · 헤더 · 안전영역 · 글자 체계 · 화면 배율 · 글자 크기 페이지 |
| [ADR-064](./adr/ADR-064_design-system_refresh.md) | 🟢 | design-system | 당겨서 새로고침 |
| [ADR-071+205+243+251](./adr/ADR-071+205+243+251_server_drop-price-market.md) | 🟢 | server | 드롭 시세 · 일일 기준가 · MASPI 지수와 도구 · 잘못 적은 값 빼기 · 드롭 가격 · 시세 관리 화면 |
| [ADR-074+301+349+489](./adr/ADR-074+301+349+489_utility_boss-profit-calculator.md) | 🟢 | utility | 주간 보스 수입 계산기 |
| [ADR-078+254+287](./adr/ADR-078+254+287_persistence_boss-tables.md) | 🟢 | persistence | 보스 기록 테이블 재설계 |
| [ADR-086+317+324+336+339+382+462+465+466+469+472+473+474](./adr/ADR-086+317+324+336+339+382+462+465+466+469+472+473+474_design-system_figma-library.md) | 🟢 | design-system | 디자인 시스템 · 화면 캔버스 아티팩트 · 앱과 웹 |
| [ADR-089+218+249](./adr/ADR-089+218+249_today_quick-links.md) | 🟢 | today | today 빠른 이동 · 가계부 분류 칸 · MASPI · 거래 내역 칸 |
| [ADR-092+112+153](./adr/ADR-092+112+153_boss-profit_redesign.md) | 🟢 | boss-profit | 보스 수익 리디자인과 고가 드롭 홀로그램 강조 |
| [ADR-093+121+362+363](./adr/ADR-093+121+362+363_boss-scheduler_manage-redesign.md) | 🟢 | boss-scheduler | 보스 관리 화면 리디자인과 난이도 고르개 통일 |
| [ADR-095+590](./adr/ADR-095+590_cashbook_redesign.md) | 🟢 | cashbook | 가계부 고른 날 목록과 기간 이동 줄 리디자인 |
| [ADR-096+290](./adr/ADR-096+290_persistence_cashbook-tables.md) | 🟢 | persistence | 가계부 기록 테이블 재설계 |
| [ADR-098+173](./adr/ADR-098+173_persistence_record-keys.md) | 🟢 | persistence | 남은 표의 기본키 · 파티 약속 id · 넥슨 계정 id |
| [ADR-099+143+258+279+302+305+310+319+326+328+392+401+425+428+429+449+452+456+484+504+505+506+552+568+569+572+578](./adr/ADR-099+143+258+279+302+305+310+319+326+328+392+401+425+428+429+449+452+456+484+504+505+506+552+568+569+572+578_server-sync_records.md) | 🟢 | server-sync | 사용자가 만든 기록을 서버에 두고 기기끼리 맞추기 · 과거 드롭 올리기 · 키 없는 부계정의 기록과 파티 스케줄 · 처음 동기화 잠금과 처음 올리기 경로 · 로그인 뒤 받기 진행 모달 · 지난 기록은 그 페이지를 열 때 받기 · 이전 기기가 안 올린 기존 사용자의 웹 · 새로 깐 앱 안내 |
| [ADR-100+174+189+234+295+327](./adr/ADR-100+174+189+234+295+327_cashbook_enhancement-totals.md) | 🟢 | cashbook | 강화 합계 저장과 재계산 요청 · 스타포스 첫 성과 끝 성 · 이벤트 월드 판정과 월드 기간 · 슈페리얼 장비 스타포스 비용 |
| [ADR-101+186+193+201+259+277+285+294+297+375+543](./adr/ADR-101+186+193+201+259+277+285+294+297+375+543_auth_multi-account.md) | 🟢 | auth | 다계정 |
| [ADR-102](./adr/ADR-102_server-sync_anomaly-reports.md) | 🟢 | server-sync | 예상하지 못한 상황의 서버 로그 |
| [ADR-117+516](./adr/ADR-117+516_cashbook_hunt-loot-sale.md) | 🟢 | cashbook | 사냥 전리품 판매 |
| [ADR-137+168+292+437](./adr/ADR-137+168+292+437_cashbook_hexa-spend.md) | 🟢 | cashbook | 헥사 강화 지출과 강화 레벨 기억 · 같은 코어 기록 합치기 |
| [ADR-142+144+229+275+322+576+599](./adr/ADR-142+144+229+275+322+576+599_architecture_query-cache.md) | 🟢 | architecture | 받은 값과 읽은 값을 TanStack Query 캐시 하나에 둔다 |
| [ADR-147+252+464+507](./adr/ADR-147+252+464+507_design-system_round-entry-buttons.md) | 🟢 | design-system | 진입 버튼과 대표 캐릭터의 움직임 · 고른 동작 · 빈 그림 거르기 |
| [ADR-150](./adr/ADR-150_design-system_page-faq.md) | 🟢 | design-system | 모든 페이지의 FAQ |
| [ADR-152](./adr/ADR-152_navigation_bar-order.md) | 🟢 | navigation | 하단바 순서 바꾸기 |
| [ADR-158+180+222+276+333+345+561+582](./adr/ADR-158+180+222+276+333+345+561+582_server-sync_usage-log.md) | 🟢 | server-sync | 앱과 웹의 사용 로그와 관리자 대시보드(사용자 · 사용 로그) |
| [ADR-160+200+477](./adr/ADR-160+200+477_cashbook_exclusions.md) | 🟢 | cashbook | 강화 장비 줄 비용 보정과 0 보정으로 빼기 |
| [ADR-161+202+293](./adr/ADR-161+202+293_cashbook_account-records.md) | 🟢 | cashbook | 가계부 메이플 ID 기록 |
| [ADR-187+213+216+278+281+330+511](./adr/ADR-187+213+216+278+281+330+511_game-data_item-catalog.md) | 🟢 | game-data | 서버 아이템 표와 그림 연결 · 관리 화면 · 고르기 목록 칸 · 묶음 표 |
| [ADR-188+260+269+321+340+347+431+457+460+461+494+497+512+514+585](./adr/ADR-188+260+269+321+340+347+431+457+460+461+494+497+512+514+585_release_branches.md) | 🟢 | release | 브랜치 전략(main · develop · release · hotfix)과 ADR 번호 받기, 사용자에게 묻기 전에 확인할 것, 버전의 역할과 릴리즈 대기 단계, 찾은 잘못을 그 자리에서 고치기, 전제가 바뀌면 옛 말로 찾아 고치기, 구현 전의 일은 미구현 ADR 에만 적기, 구현 뒤 코드 리뷰, 화면을 바꾸는 작업의 순서, 작업 중에 만드는 파일은 외장 SSD 에 두고 끝나면 지우기, 머지하면 GitHub 가 작업 브랜치를 지우기, 작업 하나의 차례와 보고 형태, 마일스톤을 한 가지 버전으로 관리하기 |
| [ADR-191+230+518+528+532+539+554+556+560+563+566+604+605](./adr/ADR-191+230+518+528+532+539+554+556+560+563+566+604+605_design-system_screen-size.md) | 🟢 | design-system | 태블릿과 접는 폰 외부 화면의 배치 |
| [ADR-209+291+351+524](./adr/ADR-209+291+351+524_inventory_items.md) | 🟢 | inventory | 인벤토리 |
| [ADR-228](./adr/ADR-228_trade-history_page.md) | 🟢 | trade-history | 거래 내역 |
| [ADR-250](./adr/ADR-250_design-system_press-feedback.md) | 🟢 | design-system | 누를 때 흐려지지 않는다 |
| [ADR-261+306](./adr/ADR-261+306_error-resilience_server-maintenance.md) | 🟢 | error-resilience | 서버 점검 잠금 |
| [ADR-286](./adr/ADR-286_persistence_device-conversion.md) | 🟢 | persistence | 1.1.0 기기 변환 |
| [ADR-307+325+337+344+383+389+390+393+424+426+471+508+510](./adr/ADR-307+325+337+344+383+389+390+393+424+426+471+508+510_architecture_web.md) | 🟢 | architecture | PC 웹 버전 |
| [ADR-331](./adr/ADR-331_content-scheduler_shared-tab.md) | 🟢 | content-scheduler | 컨텐츠 스케줄러의 공유 탭과 `일일` 이름 |
| [ADR-335+341+342+353+356+366+369+378+394+397+398+432+433+434+436+438+440+442+476+478+480+486+491+492+500+502+517+525+537+584+592+595](./adr/ADR-335+341+342+353+356+366+369+378+394+397+398+432+433+434+436+438+440+442+476+478+480+486+491+492+500+502+517+525+537+584+592+595_design-system_web-screens.md) | ⚪ | design-system | PC 웹 화면 디자인 공통 규칙 |
| [ADR-350+413+414+415+488+490+526+538](./adr/ADR-350+413+414+415+488+490+526+538_utility_web-page.md) | 🟢 | utility | PC 웹 유틸리티 화면 |
| [ADR-364+399+536](./adr/ADR-364+399+536_boss-scheduler_web-page.md) | 🟢 | boss-scheduler | PC 웹 보스 스케줄러 화면 |
| [ADR-396+475+496+501+530+544+546+550+587+597+602](./adr/ADR-396+475+496+501+530+544+546+550+587+597+602_today_web-page.md) | 🟢 | today | 웹 today 화면 · 대표 캐릭터 동작 · 좁음 · 중간 폭 |
| [ADR-400+402+403+467+555](./adr/ADR-400+402+403+467+555_boss-profit_web-page.md) | 🟢 | boss-profit | 웹 보스 수입 화면 · 좁음 · 중간 폭 |
| [ADR-404+405+407+408+409+410+503+557](./adr/ADR-404+405+407+408+409+410+503+557_cashbook_web-page.md) | 🟢 | cashbook | 웹 가계부 화면 · 좁음 · 중간 폭 |
| [ADR-411+558](./adr/ADR-411+558_trade-history_web-page.md) | 🟢 | trade-history | 웹 거래 내역 화면 · 좁음 · 중간 폭 |
| [ADR-412+562](./adr/ADR-412+562_stats_web-page.md) | 🟢 | stats | 웹 통계 화면 · 좁음 · 중간 폭 |
| [ADR-416+417+418+419+420+498+527+591+594](./adr/ADR-416+417+418+419+420+498+527+591+594_settings_web-page.md) | 🟢 | settings | PC 웹 더보기 · 설정 · 공지와 개발 노트와 FAQ 페이지 |
| [ADR-422+499+559+593](./adr/ADR-422+499+559+593_inventory_web-page.md) | 🟢 | inventory | 웹 인벤토리 창 · 좁음 · 중간 폭의 인벤토리 페이지 |
| [ADR-427+453+522](./adr/ADR-427+453+522_app-entry_web-entry.md) | 🟢 | app-entry | PC 웹 로그인 · 온보딩 창 |
| [ADR-458+521](./adr/ADR-458+521_app-entry_web-landing.md) | 🟢 | app-entry | PC 웹 비로그인 홈 |
| [ADR-459+495+553](./adr/ADR-459+495+553_party-appointments_web-page.md) | 🟢 | party-appointments | 웹 파티 스케줄 화면 · 좁음 · 중간 폭 |
| [ADR-470+481+519](./adr/ADR-470+481+519_ads_web.md) | ⚪ | ads | 웹 광고 |
| [ADR-493+535](./adr/ADR-493+535_content-scheduler_web-page.md) | 🟢 | content-scheduler | PC 웹 컨텐츠 스케줄러 화면 |
| [ADR-513](./adr/ADR-513_error-resilience_web-not-found.md) | 🟢 | error-resilience | PC 웹 없는 주소(404) 페이지 |
| [ADR-523](./adr/ADR-523_settings_data-start-date.md) | 🟢 | settings | 기록 시작일 |
| [ADR-548+567+573+577](./adr/ADR-548+567+573+577_error-resilience_server-waiting-room.md) | 🟢 | error-resilience | 서버가 바쁠 때 앱과 웹을 막는 대기실 · 공지 알림으로 열면 공지부터 |
| [ADR-564](./adr/ADR-564_tutorial_guide.md) | 🟢 | tutorial | 페이지에 처음 들어왔을 때 보여 주는 튜토리얼 |
| [ADR-575](./adr/ADR-575_server-sync_screen-sync.md) | 🟢 | server-sync | 화면 종류(기록을 적는 화면 · 보기만 하는 화면 · 기록과 상관없는 화면)에 따라 서버에서 받는 때 |
| [ADR-579](./adr/ADR-579_server-sync_manual-save.md) | 🟢 | server-sync | 손으로 적는 저장은 서버가 받은 뒤에 끝난다 · 기능마다의 저장 경로 · 기다리는 동안의 스피너와 실패 토스트 |
| [ADR-580](./adr/ADR-580_design-system_app-schedule-tile.md) | 🟢 | design-system | 앱 컨텐츠 · 보스 스케줄러의 타일 |
