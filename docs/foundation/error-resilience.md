# 실패 처리

넥슨 API · 기기 저장소 · 화면 렌더가 실패했을 때 앱이 무엇을 보이고 무엇을 하는지 정리한다. 실패를 알리는 방법과
기간 데이터 상태는 [[ADR-022]] 에, 앱이 중간에 닫혀도 이어서 끝나는 작업과 기록 판 알림은 [[ADR-023]] 에, 서버 점검 잠금은
[[ADR-261]] 에 이유가 있다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `nexon/http.ts` | 넥슨 요청. 10초 시간 제한, 상태 코드와 400 본문 코드로 에러 클래스를 고른다 |
| `features/schedule-sync/errors.ts` | `toScheduleSyncError` 가 에러를 아홉 종류(`ScheduleSyncError`)로 바꾼다 |
| `features/schedule-sync/format.ts` | 종류마다 토스트 문구 · `ErrorState` 문구 · 스탈 배너 문구를 고른다 |
| `features/schedule-sync/use-sync-error-toast.ts` | 동기화 실패 토스트. 일부 캐릭터만 실패하면 캐릭터 수를 알린다 |
| `features/nexon-maintenance/` · `app/NexonMaintenanceBanner.tsx` | Open API 점검 상태와 머리글 바로 아래의 점검 배너 |
| `server/maintenance.ts` · `features/server-maintenance/` · `app/server-maintenance/ServerMaintenanceLock.tsx` | 우리 서버의 점검 상태 조회 · 묻는 주기 · 앱 전체를 막는 잠금 화면 |
| `components/molecules/ErrorState/` | `ErrorState`(목록이 없을 때) · `StaleBanner`(목록이 남았을 때) |
| `lib/boss/boss-profit-period.ts` | 기간 데이터 상태 판정(`resolvePeriodDataState` · `resolvePagePeriodState`) |
| `app/boss-profit/CharacterIssue.tsx` | 동기화에 실패한 캐릭터 카드의 아이콘과 설명 팝오버 |
| `features/boss-profit/sqlite-guards.ts` | SQLite 호출의 5초 시간 제한(`withSqliteFallback` · `withSqliteTimeout`) |
| `components/organisms/ErrorBoundary/` | 렌더 중 예외가 나면 그리는 폴백. `apps/mobile/App.tsx` 가 앱 전체를 감싼다 |
| `features/resumable-task/` · `app/resumable-task/` | 이어서 하는 작업의 러너 · 등록부 · 모달을 띄우는 `TaskHost` |
| `storage/pending-tasks.ts` | 끝나지 않은 작업 표시(Preferences `pendingTasks`) |
| `storage/record-revision-batch.ts` | 기록을 여러 건 쓰는 반복의 판 알림을 한 번으로 모은다 |
| `features/query/invalidation.ts` | 표의 판이 오르면 그 표를 읽는 쿼리를 무효화한다. 기록을 쓴 쪽이 화면을 몰라도 된다([[ADR-142]] 결정 6) |

## 실패마다 하는 일

| 실패 | 종류 | 보이는 것 |
|---|---|---|
| 네트워크 없음 · 10초 초과 · 코드 없는 5xx · JSON 이 아닌 응답 · 코드를 모르는 400 | `network` | 마지막 캐시를 그대로 그린다. 토스트 `네트워크 오류가 발생했습니다` + `다시 시도` |
| 401 · 403 · 400 `OPENAPI00005` | `invalidApiKey` | 닫을 수 없는 안내 모달([[ADR-024]]). 토스트는 없다 |
| 429 `OPENAPI00007` | `rateLimited` | 닫을 수 없는 안내 모달([[ADR-024]]). 어디에도 `다시 시도` 가 없다 |
| 로그인으로 부르다 받은 401 · 403 | `signInRequired` | 다시 로그인하라는 안내 모달([[ADR-024]]) |
| 400 `OPENAPI00003` · 200 인데 캐릭터가 없음 | `characterUnavailable` | 영구 실패. 버튼 없이 알리고, 추적 해제 방법을 남긴다 |
| 400 `OPENAPI00004` | `periodOutOfRange` | 그 기간을 `조회 불가` 로 표시한다 |
| 400 `OPENAPI00009` | `notCollected` | 그 기간을 `집계 전` 으로 표시하고 다음 방문에 다시 받는다 |
| 400 `OPENAPI00010` · 503 `OPENAPI00011` | `gameMaintenance` · `apiMaintenance` | 마지막 캐시를 그대로 그린다. 넥슨 데이터를 읽는 화면의 머리글 바로 아래에 점검 배너 하나만 세우고 토스트는 없다. 로그인 · 키 입력 · 캐릭터 설정만 토스트와 문구로 알린다([[ADR-081]] 결정 8) |
| 우리 서버가 점검 중(`GET /v1/maintenance` 가 200) | | 앱 전체를 잠금 화면으로 막는다. 버튼은 없고 30초마다 다시 물어 스스로 풀린다([[ADR-261]]) |
| 관리 화면에서 추적 목록 저장 실패 | | 토스트 `추적 목록을 저장하지 못했습니다` |
| API 키를 기기에 저장하지 못함 | | 토스트 `기기에 저장하지 못했습니다` |
| SQLite 가 5초 안에 답하지 않음 | | 읽기는 기본값으로 진행하고, 쓰기는 실패로 던져 다음에 다시 쓴다 |
| 렌더 중 예외 | | `화면을 표시하지 못했습니다` 폴백과 `다시 시작` 버튼 하나 |
| 데이터 작업 도중 앱이 닫힘 | | 다음에 열 때 `끝나지 않은 작업이 있어요` 모달로 이어서 한다 |

넥슨 에러 코드의 뜻과 호출 방법은 `foundation/nexon-api.md` 에 있다.

## 문구와 버튼을 고르는 기준

- 토스트 문구는 한 줄에 들어가야 하므로 원인만 쓴다. 처방은 `ErrorState` 와 스탈 배너에 쓴다([[ADR-061]] 결정 11).
- 같은 토스트는 한 장만 뜬다. 스케줄 회차 실패를 여러 탭이 알려도 하나만 남는다([[ADR-061]] 결정 12).
- 버튼은 눌러서 풀리는 실패에만 둔다. 429 · `characterUnavailable` · 점검에는 어디에도 버튼이 없다.
- 목록이 남아 있으면 목록을 지우지 않고 그 위에 스탈 배너를 얹는다.
- 실패 문구는 `~습니다` · `~주세요` 로 끝낸다([[ADR-061]]).

| 원인 | `ErrorState` | 스탈 배너 |
|---|---|---|
| `rateLimited` | `호출 한도를 초과했습니다` / `입력하신 API 키가 서비스 단계 키인지 확인해주세요` | `호출 한도를 초과했습니다. 서비스 단계 키인지 확인해주세요` |
| `characterUnavailable` | `캐릭터를 조회할 수 없습니다` / 계정을 바꾸라는 안내 | `이 계정의 캐릭터를 조회할 수 없습니다` |
| `network` 계열 | `캐릭터 목록을 불러오지 못했습니다` + `다시 시도` | `목록이 최신이 아닙니다` + `다시 시도` |

## 서버 점검 잠금

우리 서버를 점검하는 동안 앱 전체를 막는다([[ADR-261]]). 넥슨의 점검은 화면을 막지 않고 띠로만 알린다. 둘은 다른 것이다.

| 항목 | 내용 |
|---|---|
| 화면 | 게임 데이터 잠금과 같은 패널. 제목 `서버 점검 중입니다` · 설명 `점검이 끝나면 자동으로 다시 열립니다` · 종료 예정 칸(`12월 2일 06:00` 꼴). 버튼은 없다 |
| 종료 예정 칸 | 점검을 켤 때 시각을 적었고 그 시각이 아직 안 지났을 때만 그린다 |
| 묻는 곳 | 앱이 부르는 서버 주소의 `GET /v1/maintenance`. 점검 파일이 주소마다 따로라 1.0.15 는 api 의 잠금만 본다([[ADR-261]] 결정 3) |
| 묻는 때 | 부팅 · 백그라운드에서 돌아올 때 · 쓰는 동안 5분마다 · 잠긴 동안 30초마다. 화면에 없으면 주기 확인을 건너뛴다 |
| 답 | 200 이고 `maintenance: true` 면 잠근다. 204 · 404 면 푼다. 그 밖은 모름이라 지금 상태를 둔다 |
| 잠긴 동안 | `ReadyShell` 이 내려가 화면의 조회와 쓰기가 멈춘다. 업데이트 모달은 잠금 화면 위에 그대로 선다 |
| 풀리면 | `ReadyShell` 이 새로 서고 게임 데이터를 다시 묻는다 |
| 처음 동기화 | 1.0.15 로 올린 기기의 처음 동기화는 점검 중이면 시작하지 않는다. 부팅의 점검 확인은 답을 기다리지 않아, 시작하기 전에 점검을 다시 묻는다([[ADR-099]] 결정 64 · 67) |
| 기기 변환 | 1.0.15 기기 변환은 점검 중이면 시작하지 않고 잠금이 풀릴 때까지 기다린다. 돌 것이 남았을 때만 점검을 다시 묻는다. 부팅마다 물으면 모든 부팅이 답을 기다리게 된다. 기다리는 동안 시작 화면을 붙들지 않아 점검 잠금 화면이 보인다([[ADR-286]] 결정 1) |

점검 상태를 켜고 끄는 방법과 nginx 설정은 서버 저장소의 `README.md` 에 있다.

## 보스 수익의 기간 상태

캐릭터 한 명의 한 기간은 아래 다섯 중 하나다. 판정 차례와 화면 하나로 합치는 규칙은 [[ADR-022]] 결정 4 에 있다.

| 상태 | 주간 합계 줄 | 버튼 |
|---|---|---|
| `recorded` | 금액 | |
| `confirmedEmpty` | `0 메소` | |
| `notCollected` | `집계 전` | |
| `outOfRange` | `조회 불가` | |
| `failed` | | `다시 시도` |

지금 기간의 카드에서 동기화에 실패한 캐릭터는 금액 위 칸에 `조회 불가` 또는 `동기화 실패` 배지가 선다. 누르면 설명
팝오버가 열리고, 배지가 선 카드는 고가 드롭 강조가 꺼진다([[ADR-042]] 결정 13).

## 이어서 하는 작업

이미 있는 기록을 많이 다시 쓰는 작업은 200개씩 트랜잭션 하나로 처리하고, 앱이 닫혀도 다음에 남은 것부터 한다.
지금 붙어 있는 작업은 MVP 등급의 `지난 기록 수수료 적용` 과 `자동 수수료 다시 계산` 이다(`features/mvp-grade/tasks.ts`).

| 순간 | 보이는 것 |
|---|---|
| 0.3초 넘게 걸림 | `TaskProgressModal`. 단계 목록 · 막대 · 건수 · 퍼센트. 닫을 수 없다 |
| 끝남 | 작업이 준 완료 토스트. 처리한 수가 0 이면 없다 |
| 실패 | 토스트 `작업을 마치지 못했습니다`. 표시는 남는다 |
| 앱을 다시 엶 | `TaskResumeModal`. 버튼은 `이어서 진행하기` 하나다. MVP 등급 모달보다 먼저 뜬다 |

새 작업을 붙이는 방법은 다음과 같다.

1. `features/resumable-task/task.ts` 의 `ResumableTask` 로 정의한다. 단계마다 `remaining` 과 `runChunk` 를 둔다.
2. `app/resumable-task/registry.ts` 에 한 줄을 더한다. 빠뜨리면 그 작업의 표시는 다음에 열 때 묻지 않고 지워진다.
3. `useTaskRunnerStore.getState().run([task])` 로 돌린다.

## 기록 판 알림

보스 기록과 드롭 기록을 쓰면 판이 오르고, 판을 구독하는 화면이 다시 그려진다. 여러 건을 쓰는 반복 넷(자동 기록 ·
지난 기간 기록 · 드롭 정리 · 처치 날짜)은 `batchRecordWrites` 로 감싸서 반복이 끝날 때 한 번만 알린다.
위치는 [[ADR-023]] 결정 7 에 있다.
