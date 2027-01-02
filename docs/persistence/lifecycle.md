# 데이터 생명주기

기기에 저장한 데이터를 언제 읽고, 쓰고, 지우는지 정리한다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `app/AppShell.tsx` | 부팅 때 설정을 읽어 스토어에 넣는다 |
| `app/prehydrate.ts` · `features/prehydrate.ts` | 부팅 예열. 스케줄 회차와 보스 수익 이번 주 쿼리 |
| `app/QueryCacheProvider.tsx` · `features/query/persist.ts` | 저장된 쿼리 캐시를 올리고 바뀔 때마다 다시 쓴다 |
| `storage/cache-data.ts` | 데이터 삭제 · 그룹마다 지울 건수 계산 |
| `features/settings/cache-data.ts` | 저장기 멈춤 → 삭제 → DB 닫기 → 리로드 순서 |
| `storage/api-key.ts` 의 `clearAuthConfig` · `features/auth/store.ts` | 로그아웃 · 계정 삭제 |
| `storage/sqlite/db.ts` 의 `closeBossProfitDb` | 리로드 전 DB 닫기 |

## 부팅 때 읽는 것

`AppShell` 이 처음 마운트될 때 각 스토어가 따로 저장소를 읽는다. 하나가 실패해도 나머지는 계속 읽는다.

| 스토어 | 읽는 것 |
|---|---|
| 인증(`useAuthStore.restoreFromStorage`) | `authMethods`(없으면 `apiKey`) |
| 진입 단계(`useAppEntryStore.resolveFromStorage`) | 인증 수단 · 추적 캐릭터 |
| 테마 · 추적 모드 · 드롭 연출 | `theme` · `trackingType` · `dropEffect` |
| 공지(`useNoticeStore.restore`) | 구독 상태. 읽은 뒤 켜 둔 토픽을 다시 구독한다 |

그보다 먼저 `apps/mobile/index.ts` 의 `loadGameData()` 가 SQLite 의 게임 데이터 사본을 읽어 표를 세운다. 사본이 없으면 잠금 화면 뒤에서 받고,
위의 복원은 다 받은 뒤에 마운트되는 `ReadyShell` 에서 돈다. 테마와 처음 동기화 잠금(`restoreFirstSyncLock`, 처음 동기화의 표시
`firstServerSync` 를 읽는다)은 먼저 돈다. 테마는 잠금 화면도 그려야 하고, 처음 동기화 잠금은 게임 데이터 잠금 화면이 끝난 자리에서
앱이 잠깐 열렸다 다시 잠기지 않게 미리 서야 하기 때문이다. 쿼리 캐시는
`QueryCacheProvider` 가 SQLite `query_cache`(스케줄 · 캐릭터 기본 정보 · 회차 · 캐릭터 목록 · 공지 다섯 분류 · 시세 · 메소 획득량 · 이벤트 월드 이름)에서 올리고, 그 전에는
화면의 쿼리가 기다린다. 데이터 모양이 바뀐 종류의 쿼리는 올리지 않고 버린다([[ADR-142]] 결정 7). 다 올리면 옛 키 정리가 한 번 돈다(`runLegacyCleanupOnce`, [[ADR-142]] 결정 12). 옛 Preferences 캐시를
쿼리에 옮기고, 옛 키를 지운 뒤 표식 `legacyCleanupDone` 을 둔다. 다음 부팅부터는 표식만 읽는다. 그다음 회차를 만료로 표시한다. 앱이 준비된 뒤 `prehydrate` 가 그 복원을 기다렸다가 스케줄 회차와 보스 수익 이번 주 쿼리를 차례로
예열한다([[ADR-027]]). 그 밖의 값은 화면이 처음 열릴 때 그 기능의 스토어가 읽는다. 결산 · 직접 완료 · 공지 배너를
닫은 기록은 그 줄을 그리는 훅이 처음 돌 때 한 번 읽는다(`useSettlementDismissal` · `useManualCompletionDismissal` ·
`useNoticeDismissal` 의 `restore`).

웹은 셸이 인증 · 진입 단계를 읽고, 부팅(`apps/web/src/boot.ts` 의 `startWebData`)이 금액 칸의 단위 · 드롭 연출 · 스케줄 관리 방법 ·
오버 프레임 · 대표 캐릭터 모션 · 메이플 ID 이름을 읽고, 지난 방문의 데이터 삭제가 실패했으면 그 토스트를 띄운다.

## 삭제: 로그아웃과 데이터 삭제

설정에 지우는 동작이 둘 있다. 둘이 지우는 범위는 겹치지 않는다.

| | 로그아웃 | 데이터 삭제 |
|---|---|---|
| 어디서 | 더보기 → 설정 → 앱 정보 및 계정 | 더보기 → 설정 → 앱 정보 및 계정 → 데이터 삭제 |
| 지우는 것 | Preferences 의 `authMethods` · `apiKey` · `selectedAccountId` 셋. 넥슨 세션이 있으면 서버 세션도 끊는다. SQLite 의 `usage_events` 도 비운다. 대기 표 `server_sync_queue` 는 남기고, 세션을 끊기 전에 동기화를 한 번 돌려 남은 기록을 올린다(10초까지 기다린다). 계정 삭제는 서버에 삭제를 예약한 뒤 같은 일을 한다 | 고른 그룹(아래 표) |
| 기록 | 그대로 둔다. 다른 사람이 로그인하면 그때 앞 사람의 기록과 맞추는 설정을 비운다([[ADR-099]] 결정 14) | 고른 그룹의 기록을 지운다. 강화는 다시 받고, 나머지는 되살릴 수 없거나 최근 기간만 다시 받는다([[ADR-053]] 결정 1) |
| 결과 | 로그인 화면으로 돌아간다 | 앱을 리로드한다 |

데이터 삭제는 그룹 다섯 중에서 고른다. 처음에는 아무것도 골라져 있지 않다. 지우는 것이 되살릴 수 없거나 다시 받는 데 호출이 몰리는 기록이라서,
확인 창을 열고 바로 누른 한 번에 아무것도 지워지지 않게 하려는 것이다.

| 그룹 | 지우는 것 |
|---|---|
| `manual`(수동 선택 항목) | Preferences 의 `manualTrackedContent:*` · `worldSharedProgress:*` · `accountSharedProgress:*` · `lastHunts` · `typedMesoRates` · `lastHuntSelection` · `lastHuntToggles` · `lastPointRate` · `hexaStorageChecks` · `lastBossIncomeTransfers` · `lastEpicDungeonRewards` + 보스 분배 설정 표(`boss_split_settings`)와 처치 전 수익 건의 분배 칸(그 기간만 고친 값, 줄 단위) |
| `boss`(보스 처치 · 드롭) | 보스 드롭과 처치한 수익 건(줄 단위) |
| `cashbook`(가계부) | 가계부 기록 표 일곱(`cashbook_entries` · `cashbook_entry_items` · `cashbook_entry_hunt_inputs` · `cashbook_entry_hunt_cores` · `cashbook_entry_fragment_uses` · `cashbook_entry_transfer_inputs` · `cashbook_entry_exchange_inputs`) · `inventory_items` · `remembered_levels` |
| `enhancement`(강화) | `enhancement_totals` · `enhancement_history_checks` · `enhancement_recomputes` · `enhancement_refetches` · `character_dated_names` · `character_first_days` |
| `cache`(캐시) | `query_cache` · `schedulerCache:*` · `characterBasicCache:*` · `mesoRateCache:*` · `eventWorldNames`. `characterBasicCache:*` 의 프로필 중 표에 없는 것은 `character_profiles` 에 심은 뒤 지운다 |

수익 건 표(`boss_profit_entries`)는 통째로 지우지 않고 줄 단위로 지운다. 한 줄에 처치(`boss`)와 그 기간 값(`manual`)이 섞여
있고, 수익 건이 드롭의 부모라서 표를 통째로 지우면 외래키를 따라 드롭까지 사라지기 때문이다. `manual` 은 분배 설정 표를 비우고,
드롭이 없는 처치 전 수익 건을 지우고, 드롭이 남은 처치 전 수익 건은 분배 칸만 비운다. `boss` 는 드롭을 모두 지우고, 처치한
수익 건과 분배 칸이 빈 수익 건을 지운다. 지우는 문장은 `storage/cache-data.ts` 의 `CLEAR_BOSS_RECORDS` · `CLEAR_BOSS_SPLITS`
에 있다([[ADR-078]] 결정 10).

그룹 목록에 없는 키와 테이블은 어떤 선택에서도 남긴다. 사용자가 그룹 이름을 보고 고르는 기능이라, 화면에 적지 않은 것을
함께 지우면 사용자가 모르는 것을 잃기 때문이다. 게임 데이터 사본과 받은 그림, 조회 원장, 캐릭터 이력, 이전 버전 사본 표,
추적 캐릭터, 인증과 사용자 설정이 여기에 든다. 새 Preferences 키와 새 테이블은 그룹 목록에 더해야만 지워진다.

기록 그룹을 하나라도 고르면 서버에서 먼저 지운다(`POST /v1/sync/clear`, [[ADR-053]] 결정 6). 기기에서만 지우면 다음 받기가 서버의
기록을 다시 넣는다. 서버가 지우지 못하면 기기에서 아무것도 지우지 않고 앱을 다시 띄우지도 않는다. 신원이 없거나 `캐시` 만 고르면
서버를 부르지 않는다. 기기에서 지우는 쓰기는 대기 표(`server_sync_queue`)에 넣지 않고, 지운 그룹의 대기 줄을 함께 지운다. 고르지
않은 그룹의 대기 줄은 남는다. 지우면 못 보낸 기록이 서버에 가지 않는다.

테이블은 `DROP` 이 아니라 `DELETE FROM` 으로 비우므로 스키마는 남는다. 표 지우기는 트랜잭션 하나로 묶어, 중간에 실패하면
아무 표도 지워지지 않는다. 끝나면 `VACUUM` 으로 DB 파일을 다시 써서 지운 행이 차지하던 공간을 돌려준다. 확인 창은
용량 대신 그룹마다 지울 기록의 건수를 보인다. 이렇게 정한 이유는 [[ADR-053]] 에 있다.

데이터를 지워도 추적 모드와 추적 캐릭터는 남는다. `수동 선택 항목` 을 고르면 캐릭터마다 고른 수동 추적 항목이 지워진다.

## 리로드까지 하는 삭제

확인 창의 `삭제` 는 `clearRecordGroupsAndReload`(`features/server-sync/clear.ts`)를 부른다. 동기화를 멈추고, 기록 그룹을 골랐으면
서버에서 먼저 지운다. 서버가 지웠거나 부를 일이 없으면 `clearCacheDataAndReload` 가 아래 순서로 진행한다. 동기화는 멈춘 채 다시
띄운다. 풀면 미룬 동기화가 3 에서 닫은 DB 를 다시 연다.

1. `clearCacheData(selection)` 를 10초 타임아웃과 경쟁시킨다.
2. 실패하거나 시간을 넘기면 `setPendingNotice('cacheClearFailed')` 로 Preferences 에 표시를 남긴다. 다시 띄운 뒤
   `AppShell` 이 `showPendingCacheClearNotice` 로 읽고 오류 토스트를 띄운다.
3. `closeBossProfitDb()` 로 SQLite 커넥션을 닫는다(5초 상한, [[ADR-007]] 결정 3).
4. `closeNativeModals()` 로 확인 창을 닫고 iOS 가 다 닫을 때까지 기다린다(1.5초 상한, [[ADR-012]] 결정 13). 창이 떠 있는 채
   리로드하면 iOS 에서 그 창의 투명한 화면이 남아 리로드한 앱의 터치를 모두 막는다.
5. `showSplashScreen()` 을 부른다. RN 에는 스플래시를 다시 띄우는 API 가 없어서 이 호출은 아무 일도 하지 않는다([[ADR-013]] 결정 9).
6. 실패했어도 리로드한다. 지운 데이터가 이미 화면 곳곳에 반영돼 있어, 리로드하지 않고 어중간한 상태로 두는 편이 더 나쁘다.

OTA 적용도 같은 이유로 리로드 전에 DB 를 닫고 모달을 닫는다([[ADR-011]] · [[ADR-012]] 결정 6).

## OS 와 라이브러리가 보관하는 것

| 무엇 | 보관하는 곳 | 앱이 아는 것 |
|---|---|---|
| 예약된 로컬 알림 | OS 알림 스케줄러(notifee) | 예약 내용을 다시 읽을 수 없어서 `notificationLedger` 에 따로 적는다([[ADR-056]]) |
| 받은 OTA 번들 | `expo-updates` 의 파일 저장소 | 지금 실행 중인 번들의 정보만 읽는다 |

둘 다 데이터 삭제 범위 밖이다. `notificationLedger` 도 데이터 삭제의 그룹 목록에 없어 남는다. 지우면 OS
에 남은 예약을 지목해 취소할 방법이 없다.
