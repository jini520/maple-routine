export const STORAGE_KEYS = {
  // 저장된 인증 수단 전부(JSON). 넥슨 로그인 0~1개 + 이름 붙은 API 키 0개 이상.
  authMethods: 'authMethods',
  // **레거시로 내려갔다**(#536). 옛 설치본의 키 하나가 여기 있고, 새 칸이 비어 있을 때만
  // 읽어 목록으로 올린다. **읽고 나서 안 지운다** - 구버전으로 되돌아가도 키를 잃지 않아야
  // 한다. 치우는 것은 로그아웃 한 자리뿐이다.
  apiKey: 'apiKey',
  // 레거시. 계정 선택 단계가 사라져 아무도 읽고 쓰지 않는다. 옛 설치본에
  // 남은 값을 치우기 위해 이름만 남긴다(로그아웃이 지운다).
  legacySelectedAccountId: 'selectedAccountId',
  theme: 'theme',
  // 오버 프레임(머리를 원 밖으로 그리는 얼굴) 켜짐. 'on' · 'off', 없으면 켜짐.
  overFrame: 'overFrame',
  textSize: 'textSize',
  trackingType: 'trackingType',
  dropEffect: 'dropEffect',
  // 앱 안 리뷰 요청의 기록. 첫 실행일 · 핵심 저장 횟수 · 마지막 요청일 JSON 한 칸이다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 지워지면 90일 간격을 처음부터 다시 세서 Play 에서 한 달 안에 다시 묻는다.
  appReview: 'appReview',
  // 마지막으로 실행된 OTA 번들 버전. 부팅 때 지금 도는 버전과 비교해 "방금
  // 업데이트했다"를 판정한다.
  lastRunBundleVersion: 'lastRunBundleVersion',
  // 다시 띄운 뒤 한 번 띄울 알림.
  pendingNotice: 'pendingNotice',
  // 이 기기에서 본 OS 키보드 높이. 입력 카드가 자체 숫자 판을 쓸지 정한다.
  keyboardHeight: 'keyboardHeight',
  // 금액 칸마다 마지막으로 고른 단위(기본 · 만 · 억). 사용자가 고른 것이라 데이터 삭제 그룹에 넣지 말 것.
  mesoUnits: 'mesoUnits',
  // 마지막으로 넣은 메소마켓 시세(1억 메소당 메포). 메포 지출은 시세가 필수인데 그 칸이 매번
  // 비어 있으면 입력이 막힌다. 금액은 매번 다르지만 시세는 좀처럼 안 바뀌므로 기억하는 쪽이
  // 맞다. 드롭 판매가가 금액을 일부러 안 기억하는 것과 경계가 자주 바뀌는가 로 갈린다.
  //
  // 데이터 삭제의 `manual` 그룹이 지운다. 지워져도 다음 입력이 다시 채우고, 그때 생기는 것은 거짓 값이
  // 아니라 한 번 더 물어보기다. 지난 기록의 시세는 이미 그 행에 박혀 있어 영향이 없다.
  lastPointRate: 'lastPointRate',
  // 캐릭터별 마지막 사냥. `{ [ocid]: { groundKey, boosts } }` JSON 한 칸이고 사냥 계산기에서 캐릭터를
  // 고르면 그 몫이 선다.
  //
  // 데이터 삭제의 `manual` 그룹이 지운다. 한 번 적으면 다시 생기는 값이고 지워지면 캐릭터를 골라도 빈
  // 칸이 설 뿐이다.
  lastHunts: 'lastHunts',
  // 캐릭터별 친 메소 획득량. `{ [ocid]: 캐릭터 메소 획득량 % }` JSON 한 칸이고, 사냥 계산기 · 핸즈의 새 기록을 저장할 때만
  // 적고 지운다. 데이터 삭제의 `manual` 그룹이 지운다. 지워지면 캐릭터를 골라도 넥슨 값이 설 뿐이다.
  typedMesoRates: 'typedMesoRates',
  // 헥사 매트릭스 폼의 두 체크(보관 중인 조각 사용 · 지출 체크)의 마지막 상태. 새 기록을 저장할 때만 적는다.
  // 데이터 삭제의 `manual` 그룹이 지운다. 지워지면 다음 폼이 둘 다 꺼진 채로 열릴 뿐이다.
  hexaStorageChecks: 'hexaStorageChecks',
  // 보내는 캐릭터마다 마지막 `주간 보스 수입 이전` 의 받는 캐릭터 · 수수료 · 체크. `{ [ocid]: { ... } }` JSON 한 칸이고 새
  // 기록을 저장할 때만 적는다. 데이터 삭제의 `manual` 그룹이 지운다. 지워지면 보내는 캐릭터를 골라도 빈 칸이 설 뿐이다.
  lastBossIncomeTransfers: 'lastBossIncomeTransfers',
  // 에픽던전마다 마지막에 적은 캐릭터나 메이플 ID 와, 그 주인마다 고른 형태별 항목 key. 새 기록을 저장할 때만 적는다.
  // 데이터 삭제의 `manual` 그룹이 지운다. 지워지면 던전 타일을 눌러도 처음 상태로 열릴 뿐이다.
  lastEpicDungeonRewards: 'lastEpicDungeonRewards',
  // 옛 한 벌 둘. `lastHunts` 가 없을 때 한 번 읽어 그 캐릭터 몫으로 옮기고 지운다.
  lastHuntSelection: 'lastHuntSelection',
  lastHuntToggles: 'lastHuntToggles',
  // 이벤트 월드(스페셜) 캐릭터 이름. 수집기가 `character/list` 에서 받아 남기고, 지출을 읽는
  // 쪽이 그대로 쓴다.
  //
  // 읽을 때마다 계정 목록을 부를 수는 없다(칸 하나 그릴 때마다 한 콜). 큐브·잠재 응답에는
  // `world_name` 이 없어서 이 이름 집합이 스페셜을 가리는 **유일한 단서**다.
  //
  // 값이 없는 것과 빈 집합은 다르다. 앞은 아직 못 받았다는 뜻이고 뒤는 스페셜 캐릭터가 없는
  // 계정이다. 앞을 뒤로 읽으면 스페셜 지출이 그대로 샌다.
  eventWorldNames: 'eventWorldNames',
  // 공지 토픽 구독 여부. 켠 사람만 받는다. 기본은 꺼짐이고, 알림 권한을 허용하는 순간 켜진다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 지워지면 구독은 FCM 쪽에 남아 있는데 앱은 껐다고 믿어, 스위치가
  // 꺼져 있는데 알림이 오는 상태가 된다.
  noticeSubscribed: 'noticeSubscribed',
  // 구독 토글 넷의 상태. `{ app, game, updateEvent, cashshop }` JSON 한 칸이다.
  //
  // 키를 넷으로 안 쪼개는 것은 읽는 쪽이 언제나 넷을 한 번에 쓰기 때문이다(설정 화면이 넷을
  // 함께 그리고 스토어가 부팅 때 한 번 읽는다).
  //
  // 이 칸이 없으면 위 `noticeSubscribed` 에서 `app` 만 물려받는다. 토글이 하나였던 시절의
  // 값이고, 그것이 앱 공지 자리로 이어진다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 지워지면 구독은 FCM 쪽에 남아 있는데 앱은 껐다고 믿어, 스위치가
  // 꺼져 있는데 알림이 오는 상태가 된다.
  noticeSubscriptions: 'noticeSubscriptions',
  // 알림 권한을 **물어본 적 있는가**. OS 에 물어서는 이 값을 알 수 없다. 안드로이드의 `denied` 는
  // 거부했다와 아직 안 물었다를 구분해 주지 않는 상태가 있고, 그것을 안 물었다로 읽으면 거부한
  // 사용자에게 팝업이 계속 뜬다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 지워지면 iOS 에서 다시 묻게 되는데, 그 시스템 팝업은 이미 답한
  // 사용자에게 두 번째로는 아예 안 뜬다. 그래서 사용자는 아무 일도 안 일어난 것을 본다.
  notificationPermissionAsked: 'notificationPermissionAsked',
  // 파티 스케줄 알림 스위치(설정 > 알림 설정). 없으면 켜짐이다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 사용자가 끈 스위치가 지워져 되살아나면 끈 약속 알림이 다시 온다.
  partyAlarmEnabled: 'partyAlarmEnabled',
  // 미완료 스케줄 알림 스위치(설정 > 알림 설정). 없으면 켜짐이다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 사용자가 끈 스위치가 지워져 되살아나면 끈 알림이 다시 온다.
  scheduleAlertEnabled: 'scheduleAlertEnabled',
  // 파티 스케줄 화면에서 마지막으로 고른 보기 `list` · `board`. 없으면 목록이다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 사용자가 고른 보기라 지워져 목록으로 돌아가면 안 된다.
  partyScheduleView: 'partyScheduleView',
  // 지금 기기에 예약해 둔 로컬 알림 `{ id, kind, fireAt, title, body }[]`. OS 는 예약 목록을 못 읽어 우리가 적는다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 지우면 OS 에 남은 예약을 지목할 길이 없어 유령 알림이 된다.
  notificationLedger: 'notificationLedger',
  // today 배너에서 닫은 공지 id. 최근 50건의 JSON 배열이다. 닫은 것은 배너이지 공지가 아니라
  // 설정의 목록·상세에는 그대로 보인다. 앱 공지 조회가 성공하면 서버에 없는 id 가 빠진다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. `notices` 는 지워도 서버가 다시 주지만 **닫았다는 사실은 기기에만
  // 있어** 아무도 복원해 주지 않는다. 지워지면 이미 닫은 공지가 첫 화면에 되살아난다.
  dismissedNotices: 'dismissedNotices',
  // 결산 안내 줄을 닫을 때 기억하는 **그 결산의 시작 시각**(서버가 준 ISO 한 칸). 서버가 주는
  // 시작 시각이 이 값과 같으면 줄을 안 세우고, 다음 밤 결산이면 값이 달라 다시 선다.
  //
  // 열쇠가 **닫았다** 라는 불리언이 아니라 시작 시각인 이유는, 결산이 끝나는 순간 앱이 꺼져
  // 있어도 다음 밤에 다시 서야 하기 때문이다. 불리언이면 그것을 지울 사람이 없다.
  dismissedSettlement: 'dismissedSettlement',
  // 직접 완료 안내 줄을 닫을 때 기억하는 **그때의 주간 기간 키**(목요일 `YYYY-MM-DD`).
  // 지금 주간 키가 이 값과 같으면 줄을 안 세우고, 주가 바뀌면 다시 선다.
  //
  // 주간이 기준인 것은 월간 보스만 열려 있어도 주가 바뀌면 다시 물을 일이기 때문이다.
  dismissedManualCompletion: 'dismissedManualCompletion',
  // 본 튜토리얼의 이름과 다시 보기를 눌렀는지. `{ seen, replay }` JSON 한 칸이다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 봤다는 사실은 기기에만 있어, 지워지면 이미 본 튜토리얼이 다시 뜬다.
  seenGuides: 'seenGuides',
  // 통계의 누적 순수익이 더하기 시작하는 날(KST `YYYY-MM-DD`). 없으면 기록이 처음 있는 날부터다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 재조회로 복구되지 않는, 사용자가 고른 값이다.
  statsCumulativeStartDate: 'statsCumulativeStartDate',
  // 넥슨 Open API 의 기록을 불러오기 시작하는 날(KST `YYYY-MM-DD`). 없으면 18개월 하한부터 받고 아무것도 숨기지 않는다.
  //
  // 데이터 삭제 그룹에 넣지 말 것. 사용자가 고른 값이고, 지우면 숨겼던 기록이 다시 보인다.
  dataStartDate: 'dataStartDate',
  // today 빠른 이동 구성(JSON `{ rowCount, keys }`). 사용자가 고른 것이라 데이터 삭제 그룹에 넣지 말 것.
  quickLinks: 'quickLinks',
  // 대표 캐릭터가 할 행동 · 표정(JSON `{ [ocid]: { actions, emotions, durationMs, restsBetweenActions } }`). 사용자가 고른 것이라 데이터 삭제 그룹에 넣지 말 것.
  figureMotions: 'figureMotions',
  // 옛 설치본이 남긴 today 공유 컨텐츠 위젯의 메이플 ID. 고른 것은 메모리에만 두므로 앱을 켤 때 지우기만 한다.
  todaySharedMapleId: 'todaySharedMapleId',
  // 사용자가 바꾼 메이플 ID 이름(JSON `{ [메이플 ID]: 이름 }`). 사용자가 지은 것이라 데이터 삭제 그룹에 넣지 말 것.
  mapleIdNames: 'mapleIdNames',
  // 하단바 순서(JSON `{ groupKeys, subPageKeys }`). 사용자가 고른 것이라 데이터 삭제 그룹에 넣지 말 것.
  barOrder: 'barOrder',
  // MVP 등급 주간 확인을 끈 체크박스(`앞으로 등급은 직접 바꿀게요`). 데이터 삭제 그룹에 넣지 말 것.
  isMvpWeeklyCheckOff: 'isMvpWeeklyCheckOff',
  // 마지막으로 등급을 확인한 주의 주차 값(`W202647`).
  mvpLastCheckedWeekCode: 'mvpLastCheckedWeekCode',
  // 기존 사용자의 첫 흐름을 마쳤다는 표시. 일괄 적용 체크박스를 다시 안 세운다. 데이터 삭제 그룹에 넣지 말 것.
  isMvpBulkApplyAsked: 'isMvpBulkApplyAsked',
  // 캐릭터 설정을 마치고 온보딩 MVP 등급 화면에 들어갔다는 표시. 시작하기를 마치면 지운다. 등급 이력이 없는 것만으로는
  // 온보딩 중인 사용자와 업데이트한 기존 사용자를 못 가른다.
  mvpOnboardingPending: 'mvpOnboardingPending',
  // 온보딩 기록 시작일 화면에 들어갔다는 표시. 시작하기를 마치면 지운다. 시작일이 없는 것만으로는 온보딩 중인 사용자와
  // 업데이트한 기존 사용자를 못 가른다.
  dataStartOnboardingPending: 'dataStartOnboardingPending',
  // 끝나지 않은 작업 표시. 지워지면 반쯤 바뀐 기록이 그대로 굳는다. 데이터 삭제 그룹에 넣지 말 것.
  pendingTasks: 'pendingTasks',
  // 파티 약속 목록(JSON). 사용자가 적은 것이라 아무도 되살려 주지 않는다. 데이터 삭제 그룹에 넣지 말 것.
  partyAppointments: 'partyAppointments',
  // 매주 시간을 정하는 파티 목록(JSON). 사용자가 적은 것이다. 데이터 삭제 그룹에 넣지 말 것.
  parties: 'parties',
  // 서버가 계정마다 마지막으로 돌려준 메이플 ID 해시와 등록한 부계정 키(로그인마다 키 해시).
  serverAccounts: 'serverAccounts',
  // 동기화의 받기가 주인마다 마지막으로 받은 변경 번호. 지워지면 처음부터 다시 받는다.
  serverSyncCursors: 'serverSyncCursors',
  // 로그인한 뒤 첫 받기가 서버의 목록으로 앞 사람의 기록을 비울 표시와 앞 계정의 메이플 ID 해시. 지워지면 그 비우기를 건너뛴다.
  serverSyncSignIn: 'serverSyncSignIn',
  // 받기가 줄을 넣지 않고 건너뛰는 메이플 ID 해시와 까닭(이 기기가 모름 · 이 기기에서 지움). 지워지면 키 없는 부계정의 기록이 들어온다.
  serverSyncSkippedMapleIds: 'serverSyncSkippedMapleIds',
  // 메이플 ID 를 모르고 넣은 옛 `#` 기록을 한 번 비웠나. 지워지면 그 기록을 다시 비우고 메이플 ID 를 처음부터 다시 받는다.
  serverSyncUnmatchedCleared: 'serverSyncUnmatchedCleared',
  // 파티 표를 모르던 버전이 버린 줄을 다시 받으려고 사람의 번호를 한 번 비웠나. 지워지면 사람의 기록을 처음부터 다시 받는다.
  serverSyncPartiesRepulled: 'serverSyncPartiesRepulled',
  // 이 기기가 서버에서 받은 기록의 범위. 지워지면 전부 받은 기기로 읽어, 받지 않은 달이 기록이 없는 달로 보인다.
  serverSyncScope: 'serverSyncScope',
  // 처음 동기화가 기기의 기록을 모두 대기 표에 넣은 시각과 받기를 끝냈는지. 지워지면 다시 넣어 받은 기록까지 서버로 되돌아간다.
  firstServerSync: 'firstServerSync',
  // 옛 강화 원본 표를 합계로 옮겼나. 옮긴 뒤 원본 표를 지운다.
  enhancementTotalsMoved: 'enhancementTotalsMoved',
  // 월드로만 묶던 옛 월드 공유 원장을 메이플 ID 마다 베꼈나. 베낀 뒤 옛 원장을 지운다.
  worldSharedProgressSplit: 'worldSharedProgressSplit',
  // 1.1.0 기기 변환이 Preferences 의 기록을 새 모양으로 바꾼 판. 지워져도 변환이 이미 바꾼 키를 건너뛰어 결과가 같다.
  preferencesConversion: 'preferencesConversion',
  // 주간 보스 수입 계산기의 기록(JSON). 사용자가 남긴 것이라 아무도 되살려 주지 않는다. 데이터 삭제 그룹에 넣지 말 것.
  bossProfitCalculatorRecords: 'bossProfitCalculatorRecords',
  // 1.0.13 전의 게임 데이터 사본(TanStack Query 캐시). 사본은 이제 SQLite 에 있어 안 읽고 켤 때 지우기만 한다.
  queryCache: 'queryCache',
  // 1.0.12+3 까지 보스 표만 들던 사본. 이제 안 읽고 켤 때 지우기만 한다.
  legacyBossCatalog: 'bossCatalog',
  // 1.0.12 까지의 공지 사본(분류 다섯의 응답을 한 JSON 에). 공지는 이제 쿼리 캐시가 든다. 안 읽고 켤 때 지우기만 한다.
  legacyNotices: 'notices',
  // 옛 키 정리가 끝났다는 표식. 있으면 부팅이 정리를 건너뛴다.
  legacyCleanupDone: 'legacyCleanupDone',
  // 옛 표를 다 지운 뒤 사본 파일을 지우고 VACUUM 했다는 표식. 있으면 다시 돌지 않는다.
  legacySpaceReclaimed: 'legacySpaceReclaimed',
} as const

export function schedulerCacheKey(ocid: string): string {
  return `schedulerCache:${ocid}`
}

// 캐릭터별 최대 메소 획득량(%)의 마지막 성공값. ocid 별 개별 키이고 **TTL 이
// 없다**. 장비를 갈아입을 때만 변하는 값이라, 캐릭터를 다시 고르는 것이 곧 갱신이다.
export function mesoRateCacheKey(ocid: string): string {
  return `mesoRateCache:${ocid}`
}

export function characterBasicCacheKey(ocid: string): string {
  return `characterBasicCache:${ocid}`
}

// 역인덱스를 계정별로 나눈다. 전역 인덱스였을 때는 피커의 stub 단계가 그것을
// 통째로 읽어 **이전 계정 캐릭터까지** 그렸다(계정 변경 후 관측된 증상).
export function characterBasicCacheIndexKey(accountId: string): string {
  return `characterBasicCache:index:${accountId}`
}

export const LEGACY_CHARACTER_BASIC_CACHE_INDEX_KEY = 'characterBasicCache:index'

// (ocid, 날짜) 조회 원장. 같은 캐릭터를 같은 날짜로 두 번 조회하지 않는다.
export function scheduleProbeKey(ocid: string): string {
  return `scheduleProbe:${ocid}`
}

// 컨텐츠/보스로 갈려 있던 추적 목록을 앱 전역 단일 키로 통합했다.
export function trackedCharactersKey(): string {
  return 'trackedCharacters'
}

/** 옛 설치본이 남긴 고른 캐릭터의 키. 고른 캐릭터는 저장하지 않으므로 앱을 켤 때 지우기만 한다. */
export function lastSelectedCharacterKey(): string {
  return 'lastSelectedCharacter'
}

// 사용자가 "대표"라고 말한 캐릭터(ocid 하나). 미지정이면 키 자체가 없다.
// "첫 번째가 임시 대표"는 읽는 쪽의 규칙이고, 그 파생값을 여기 적어두면 사용자가 고른 대표와
// 앱이 계산한 대표 두 진실이 갈린다.
export function representativeCharacterKey(): string {
  return 'representativeCharacter'
}

// 수동 트래킹 모드의 캐릭터별 추적 항목(멤버십) 키
export function manualTrackedContentKey(ocid: string): string {
  return `manualTrackedContent:${ocid}`
}

// 월드 단위로 완료가 공유되는 콘텐츠의 진행 상태 원장 키. 같은 월드라도 메이플 ID 가 다르면 따로 센다. 월드는 월드 줄 id 다.
export function worldSharedProgressKey(accountId: string, worldId: string): string {
  return `worldSharedProgress:${accountId}:${worldId}`
}

// 월드로만 묶던 옛 원장의 키. 월드 부분은 월드 key 이거나, 그보다 옛 원장은 월드 이름이다. 메이플 ID 마다 베낀 뒤 지운다.
export function legacyWorldSharedProgressKey(world: string): string {
  return `worldSharedProgress:${world}`
}

// 계정 단위로 완료가 공유되는 콘텐츠의 진행 상태 원장 키. 계정은 메이플 ID 다.

export function accountSharedProgressKey(accountId: string): string {
  return `accountSharedProgress:${accountId}`
}
