import type { NexonCredential } from '../../types/auth'
import { fetchSchedulerCharacterState } from '../../nexon/schedule'
import { SCHEDULE_NAME_RESOLVERS } from '../../lib/scheduler/schedule-name-resolvers'
import { mergeSchedulerState, type MergeOutput } from '../../lib/scheduler/scheduler-merge'
import { getBackfillDateKeys } from '../../lib/scheduler/reset-clock'
import {
  isDailySectionMissing,
  isWeeklySectionMissing,
  toProbeObservation,
  type SchedulerSectionPresence,
} from '../../lib/scheduler/scheduler-activity'
import {
  getScheduleProbeLedger,
  markScheduleProbeUnavailable,
  recordScheduleProbe,
} from '../../storage/schedule-probe-ledger'
import {
  getAccountSharedProgress,
  getWorldSharedProgress,
  setAccountSharedProgressEntry,
  setWorldSharedProgressEntry,
} from '../../storage/shared-progress-cache'
import { splitWorldSharedProgress } from '../../storage/preferences-conversion'
import type { MapleCharacter, SchedulerCharacterState, SharedProgressEntry } from '../../types'

import { isMaintenanceSyncError, toScheduleSyncError } from './errors'
import type { ScheduleSyncError } from './errors'
import { useRefreshProgress } from '../refresh/progress'
import { refreshSettlement, settlingYesterdayOf } from '../settlement/store'
import { fetchCharacterBasicCached } from './character-basic-fetch'
import { readScheduleEntry } from './read-schedule'
import {
  linkWorldLeapsFromRoster,
  probeStrandedTrackedCharacters,
  resolveTrackedCharacterContext,
} from './character-roster'
import type { TrackedCharacterContext, UnlistedTrackedCharacter } from './character-roster'
import { seedBasicFromList } from './seed-basic'
import { persistUnavailable } from './stranded-characters'
import { resolveDisplayRepresentative } from '../character-manage/derivations'
import { getRepresentativeCharacter } from '../../storage/character-selection'
import { apiKeyValueOf, groupByCredential, isSameCredential } from '../../lib/nexon-credential'
// 공개 API 는 그대로 둔다. 옮긴 것은 구현 위치이지 호출부가 알 바가 아니다.
export { toScheduleSyncError } from './errors'
export type { ScheduleSyncError } from './errors'

export interface CharacterScheduleSync {
  ocid: string
  characterName: string
  // 시즌 보스를 보일지 가르는 월드 key. character/list 의 worldKey 를 그대로 담는다.
  worldKey?: string | null
  state: SchedulerCharacterState | null
  syncedAt: string | null
  isStale: boolean
  error: ScheduleSyncError | null
  /**
   * 이번 응답이 담아 보낸 보스 key. 보스 목록이 줄어든 주기의 보스는 뺀다. 캐시로 채운 결과에는 없다. 병합한 상태에는
   * 캐시에서 되살린 보스가 미완료로 섞여 있어, 넥슨이 미완료라고 말한 보스는 이것으로만 가린다.
   */
  reportedBossKeys?: string[]
}
export { getCharacterPickerRoster } from './character-roster'
export type { CharacterPickerRosterOptions } from './character-roster'










async function buildFallbackResult(
  character: MapleCharacter,
  error: ScheduleSyncError,
): Promise<CharacterScheduleSync> {
  // 캐시로 채운다. 마지막으로 받은 값은 쿼리 캐시가 든다.
  const cached = readScheduleEntry(character.ocid)
  return {
    ocid: character.ocid,
    characterName: character.name,
    worldKey: character.worldKey,
    state: cached?.state ?? null,
    syncedAt: cached?.syncedAt ?? null,
    isStale: true,
    error,
  }
}

// 네 섹션(daily/weekly/weeklyBoss/monthlyBoss) 중 하나라도 stale 이면(리셋 이후 미접속) 과거
// 날짜 조회로 항목 단위 선채움을 시도한다. daily/weekly 는 character 범위 항목 유무로 판정한다.
function needsBackfill(state: SchedulerCharacterState): boolean {
  return (
    isDailySectionMissing(state) ||
    isWeeklySectionMissing(state) ||
    state.isWeeklyBossStale ||
    state.isMonthlyBossStale
  )
}

/** 이번 응답이 담아 보낸 보스 key. 접속하지 않은 캐릭터처럼 보스 목록이 줄어든 주기는 남은 보스도 뺀다. */
function reportedBossKeysOf(fresh: SchedulerCharacterState): string[] {
  return fresh.bossContents.flatMap((boss) => {
    const shrunk = boss.cycle === 'weekly' ? fresh.isWeeklyBossStale : fresh.isMonthlyBossStale
    return boss.bossKey === null || shrunk ? [] : [boss.bossKey]
  })
}

// 이미 조회한 날짜를 다시 부를 가치가 있는가. 원장은 그 날짜에 각 섹션의 내용이 있었는지만
// 기억하므로(값은 기억하지 않는다), 지금 비어 있는 섹션 중 하나라도 그 날짜에 있었다면 값을
// 가져오러 다시 부른다. 하나도 없었다면 불러 봐야 같은 0건이라 건너뛴다. 보스 0건 캐릭터가
// 매번 13일을 소진하던 고리가 여기서 끊긴다.
function canResolveAnyStaleSection(
  originallyStale: SchedulerSectionPresence,
  known: { kind: 'observed'; sections: SchedulerSectionPresence } | { kind: 'outOfRange' },
): boolean {
  if (known.kind === 'outOfRange') {
    return false
  }
  return (
    (originallyStale.daily && known.sections.daily) ||
    (originallyStale.weekly && known.sections.weekly) ||
    (originallyStale.weeklyBoss && known.sections.weeklyBoss) ||
    (originallyStale.monthlyBoss && known.sections.monthlyBoss)
  )
}

// 당일 응답에서 stale 이었던 섹션을 `getBackfillDateKeys` 가 주는 날짜 목록을 조회하며 항목
// (컨텐츠 key 또는 보스 key+난이도) 단위로 채운다. 각 날짜 응답을 previous 로 삼아 `mergeSchedulerState`
// 를 한 번씩 더 태우되, world/account 원장은 이 루프의 범위 밖이라 네 플래그를 모두 true 로
// 강제해 character 범위 항목 병합만 일어나게 한다. 그 날짜 응답이 더 이상 stale 이 아니면 그
// 시점에 멈추고, 끝까지 못 찾으면 -13일까지 다 써 본 뒤 누적된 결과를 그대로 쓴다. 특정 날짜
// 조회가 실패해도 그 날짜만 건너뛰고 계속한다.
//
// 조회와 병합이 갈렸다. 날짜는 한꺼번에 나가고 접는 것은 그대로 날짜 순 폴드다. 순서가
// 결과를 정하는 것은 조회가 아니라 병합이라 `resolved` 중단을 포함해 아래 루프의 의미는
// 한 글자도 안 바뀐다.
//
// 그 갈림이 만드는 새 사실 하나. 폴드가 일찍 멈춰도 뒷 날짜 응답은 이미 손에 있다. 버리면
// 원장이 안 차 다음 동기화가 같은 13일을 다시 훑으므로, 기록은 폴드가 아니라 발사 지점에서
// 한다. 최적화가 아니라 병렬화의 성립 조건이다.
async function fillMissingSections(
  credential: NexonCredential,
  ocid: string,
  stage1: MergeOutput,
  worldLedger: Record<string, SharedProgressEntry>,
  accountLedger: Record<string, SharedProgressEntry>,
  now: Date,
): Promise<MergeOutput> {
  if (!needsBackfill(stage1.characterState)) {
    return stage1
  }

  const originallyStale = {
    daily: isDailySectionMissing(stage1.characterState),
    weekly: isWeeklySectionMissing(stage1.characterState),
    weeklyBoss: stage1.characterState.isWeeklyBossStale,
    monthlyBoss: stage1.characterState.isMonthlyBossStale,
  }
  const mergedWorldLedger = { ...worldLedger, ...stage1.worldLedgerUpdates }
  const mergedAccountLedger = { ...accountLedger, ...stage1.accountLedgerUpdates }

  // 이미 조회한 날짜를 다시 부르지 않는다. 보스가 0건인 캐릭터(특수 월드·저레벨)는 과거 날짜도
  // 0건이라 이 루프가 13일을 다 쓰고도 해결하지 못하고, 상태가 안 변해 매 동기화 14회 호출이
  // 영구 반복된다.
  const probeLedger = await getScheduleProbeLedger(ocid, now)
  if (probeLedger.unavailable) {
    return stage1
  }

  // 결산 중이면 어제를 묻지 않는다. 원장에 안 남아 결산이 끝난 뒤의 회차가 채운다.
  const settlingYesterday = await settlingYesterdayOf(now)
  const dateKeys = getBackfillDateKeys(now).filter((dateKey) => {
    if (dateKey === settlingYesterday) return false
    const known = probeLedger.dates[dateKey]
    return known === undefined || canResolveAnyStaleSection(originallyStale, known)
  })

  // 발사와 기록이 여기 함께 있다. 실패 종류별 기록 정책은 그대로다.
  const fetched = await Promise.all(
    dateKeys.map(async (dateKey) => {
      try {
        const response = await fetchSchedulerCharacterState(credential, ocid, SCHEDULE_NAME_RESOLVERS, dateKey)
        await recordScheduleProbe(ocid, dateKey, { kind: 'observed', ...toProbeObservation(response) })
        return { response, failure: null }
      } catch (error) {
        const failure = toScheduleSyncError(error).kind
        if (failure === 'characterUnavailable') {
          await markScheduleProbeUnavailable(ocid)
        } else if (failure === 'periodOutOfRange') {
          await recordScheduleProbe(ocid, dateKey, { kind: 'outOfRange' })
        }
        // notCollected(집계 전)·네트워크는 기록하지 않는다. 나중에 다시 시도한다.
        return { response: null, failure }
      }
    }),
  )

  let acc = stage1

  for (const { response: dayResponse, failure } of fetched) {
    // 조회 불가는 캐릭터 단위 확정이라 남은 날짜를 접을 이유가 없다.
    if (failure === 'characterUnavailable') {
      break
    }
    if (dayResponse === null) {
      continue
    }

    const dayMerge = mergeSchedulerState({
      previous: dayResponse,
      fresh: {
        ...acc.characterState,
        isDailyStale: true,
        isWeeklyStale: true,
        isWeeklyBossStale: true,
        isMonthlyBossStale: true,
      },
      worldLedger: mergedWorldLedger,
      accountLedger: mergedAccountLedger,
      now,
    })

    acc = {
      characterState: dayMerge.characterState,
      worldLedgerUpdates: { ...acc.worldLedgerUpdates, ...dayMerge.worldLedgerUpdates },
      accountLedgerUpdates: { ...acc.accountLedgerUpdates, ...dayMerge.accountLedgerUpdates },
    }

    const resolved =
      (!originallyStale.daily || !isDailySectionMissing(dayResponse)) &&
      (!originallyStale.weekly || !isWeeklySectionMissing(dayResponse)) &&
      (!originallyStale.weeklyBoss || !dayResponse.isWeeklyBossStale) &&
      (!originallyStale.monthlyBoss || !dayResponse.isMonthlyBossStale)

    if (resolved) {
      break
    }
  }

  return acc
}

// 스케줄 동기화가 실제로 도는 회차에 그 대상 캐릭터의 character/basic 을 함께 받아 캐시를
// 갱신한다. 이 갱신의 상시 경로가 피커 하나뿐이면 레벨·외형이 피커를 마지막으로 연 시점의
// 스냅샷으로 굳는다.
//
// 네 호출부가 공유하는 5분 TTL 가드를 통과한다. 동기화가 실제로 도는 회차인데 basic 만 그
// 가드에 걸려 건너뛰는 구간이 최대 5분 생기고, 다음 동기화가 받는다(가드 5분이 동기화 TTL 5분보다 길지 않다).
//
// 예외가 하나 있다. `forcedOcid` 는 그 가드를 건너뛴다. today 의 대표 위젯이 그 캐릭터의 EXP 를
// 그리는데 가드에 걸리면 새로고침을 눌러도 숫자가 안 움직인다. 전원에 켜지 않는 것은 추적 45명
// 계정에서 새로고침 한 번이 45건이 되기 때문이다.
//
// 절대 throw 하지 않는다. 실패는 그 캐릭터의 기존 캐시를 그대로 두거나 빈 캐시를 목록의 값으로 채우는 것으로 끝나고
// 사용자에게 알리지도 않는다. `syncOneCharacter` 의 try 안이 아니라 별도 경로인 이유도 같다. 거기 넣으면
// basic 실패가 catch 로 떨어져 스케줄 조회는 성공했는데도 그 캐릭터가 isStale: true 가 된다.
//
// 자격(eligibility) 스윕은 하지 않는다. 추가 호출을 낳고, 추적 캐릭터는 사용자가 이미 고른
// 대상이라 판정이 필요 없다. 그 스윕은 피커 경로의 몫이다.
async function refreshCharacterBasics(
  credential: NexonCredential,
  targets: TrackedCharacterContext[],
  forcedOcid: string | null,
): Promise<void> {
  // 라운드 하나가 기준 시각 하나를 공유한다. 캐릭터마다 새로 읽으면 같은 라운드 안에서 TTL
  // 판정 기준이 흔들린다.
  const now = new Date()

  await Promise.all(
    targets.map(async ({ character }) => {
      try {
        // 이름과 직업은 character/list 의 것을 실어 보낸다. basic 은 옛 이름을 줄 수 있고 직업은 안 준다.
        await fetchCharacterBasicCached(credential, character.ocid, now, character, {
          force: character.ocid === forcedOcid,
        })
      } catch (error) {
        // best-effort. 기존 캐시를 그대로 두고, 비어 있으면 목록의 값으로 채운다. 조회 불가는 넥슨에 없는 캐릭터라 채우지 않는다.
        if (toScheduleSyncError(error).kind !== 'characterUnavailable') await seedBasicFromList(character)
      }
    }),
  )
}

// fetch 자체는 성공했지만 캐릭터가 리셋 이후 미접속이라 daily/weekly/boss 섹션이
// 비어있을 수 있고, 몬스터파크·에픽 던전처럼 월드/계정 전체가 공유하는 콘텐츠도 있다. 이 두
// 문제를 mergeSchedulerState(순수 함수, lib/scheduler/scheduler-merge)가 흡수한 "실효 상태"를 캐싱·반환한다.
async function syncOneCharacter(
  credential: NexonCredential,
  character: MapleCharacter,
  accountId: string,
): Promise<CharacterScheduleSync> {
  try {
    const fresh = await fetchSchedulerCharacterState(credential, character.ocid, SCHEDULE_NAME_RESOLVERS)
    // 직전 상태는 쿼리 캐시의 값이다. 회차가 나눠 넣은 그 값이라 다른 사본이 없다.
    const previousCache = readScheduleEntry(character.ocid)
    const [worldLedger, accountLedger] = await Promise.all([
      // 월드 key 가 없으면 월드 공유 원장을 읽지도 쓰지도 않는다. 월드를 모르는 것과 같다.
      fresh.worldKey === null ? {} : getWorldSharedProgress(accountId, fresh.worldKey),
      getAccountSharedProgress(accountId),
    ])

    const now = new Date()
    const stage1 = mergeSchedulerState({
      previous: previousCache?.state ?? null,
      fresh,
      worldLedger,
      accountLedger,
      now,
    })

    const { characterState, worldLedgerUpdates, accountLedgerUpdates } = await fillMissingSections(
      credential,
      character.ocid,
      stage1,
      worldLedger,
      accountLedger,
      now,
    )

    const syncedAt = new Date().toISOString()

    await Promise.all([
      ...(characterState.worldKey === null
        ? []
        : Object.entries(worldLedgerUpdates).map(([contentKey, entry]) =>
            setWorldSharedProgressEntry(accountId, characterState.worldKey!, contentKey, entry),
          )),
      ...Object.entries(accountLedgerUpdates).map(([name, entry]) =>
        setAccountSharedProgressEntry(accountId, name, entry),
      ),
    ])

    return {
      ocid: character.ocid,
      characterName: character.name,
      worldKey: character.worldKey,
      // 닉네임을 바꾼 캐릭터를 화면마다 다른 이름으로 부르지 않게 이름은 character/list 의 것만 쓴다.
      state: { ...characterState, characterName: character.name },
      syncedAt,
      isStale: false,
      error: null,
      reportedBossKeys: reportedBossKeysOf(fresh),
    }
  } catch (error) {
    return buildFallbackResult(character, toScheduleSyncError(error, apiKeyValueOf(credential)))
  }
}

  // 넥슨 계정마다 첫 캐릭터를 프리플라이트로 먼저 호출해 401/403·429처럼 그 계정의 모든 캐릭터에 똑같이 적용되는 전역
  // 실패인지 확인한다. 전역 실패면 그 계정의 나머지는 API 를 더 호출하지 않고 캐시 폴백만 한다. 아니면 나머지 캐릭터는
  // 서로 기다리지 않고 병렬로 호출한다. 서비스 단계 키(초당 500건)라 병렬 호출이 한도와 충돌하지 않는다. 병렬 구간에서 개별
  // 캐릭터가 401/429 를 반환해도 이미 발사된 형제 호출은 못 막으므로 그 캐릭터만 개별 폴백한다.
  //
  // 프리플라이트가 계정마다인 것은 자격이 계정마다 달라서다. 한 계정의 키가 막혀도 다른 계정은 그대로 부른다.
  //
  // ocids 로 지정된 캐릭터만 동기화한다. 계정의 전체 캐릭터를 대상으로 하면 추적 대상이 아닌
  // 캐릭터까지 호출해 로딩이 느려진다.
async function runSyncRound(
  ocids: string[],
  onProgress?: (completed: number, total: number) => void,
): Promise<CharacterScheduleSync[]> {
  // 추적 목록이 넥슨 계정 · 메이플 ID 경계를 넘으므로 모든 계정에서 찾고, 각 캐릭터가 자기 메이플 ID 와 자격을 들고 다닌다.
  // 단일 계정에서는 결과가 완전히 같다.
  const { characters: targets, allCharacters, probeCredentialOf, unlisted, uncallable } =
    await resolveTrackedCharacterContext(ocids)

  // 목록을 못 받은 계정의 캐릭터는 부르지 않고 캐시로 폴백한다. 그 계정의 실패를 실어 알림이 그 키만 다룬다.
  const unlistedResults = (await Promise.all(unlisted.map(fallbackOfUnlisted))).filter(
    (result): result is CharacterScheduleSync => result !== null,
  )
  // 판정(조회 불가 표식 · 리프)은 목록을 받은 계정의 캐릭터만 한다. 목록을 못 받았거나 자격이 없는 캐릭터는 이번 회차에 알게 된
  // 것이 없다.
  const skipped = new Set([...unlisted.map((one) => one.ocid), ...uncallable])
  const judged = ocids.filter((ocid) => !skipped.has(ocid))

  // 월드로만 묶던 옛 월드 공유 원장을 메이플 ID 마다 나눈다. 기기 변환이 메이플 ID 를 다 찾은 기기는 이미 나눠 아무것도 안 한다.
  // 목록을 못 받은 캐릭터가 있으면 그 메이플 ID 가 옛 원장을 못 받아 다음 회차로 미룬다.
  if (skipped.size === 0) {
    await splitWorldSharedProgress(
      targets.flatMap(({ character, accountId }) =>
        character.worldKey === null || character.worldKey === undefined ? [] : [{ accountId, worldKey: character.worldKey }],
      ),
    ).catch(() => undefined)
  }

  const total = targets.length

  // 추적 캐릭터가 전부 목록에서 빠졌다(캐릭터 하나만 관리하다 리프한 경우). 부를 캐릭터는 없어도
  // 리프 판정과 조회 불가 기록은 돌아야 모달과 표식이 선다.
  if (total === 0) {
    await settleStrandedCharacters(probeCredentialOf, judged, allCharacters, [])
    return unlistedResults
  }

  onProgress?.(0, total)
  let completed = 0
  const report = (count: number): void => {
    completed += count
    onProgress?.(completed, total)
  }

  // 대표 하나는 5분 가드를 건너뛴다. today 의 대표 위젯이 그 캐릭터의 EXP 를 그리는데, 가드에
  // 걸리면 사용자가 새로고침을 눌러도 그 숫자가 안 움직인다. 화면이 대표 자리에 세우는 캐릭터와
  // 같은 함수로 고른다. 둘이 갈리면 보이는 캐릭터가 아닌 쪽을 다시 받는다.
  const forcedOcid = resolveDisplayRepresentative(ocids, await getRepresentativeCharacter())

  const rounds = await Promise.all(
    groupByCredential(targets, (target) => target.credential).map(({ credential, items }) =>
      syncAccountGroup(credential, items, forcedOcid, report),
    ),
  )
  const results = [...rounds.flatMap((round) => round.results), ...unlistedResults]

  // 모든 계정이 막혔다(401·429·점검). 그 상태에서는 프로브도 같은 실패를 받아 아무것도 못 짚는다. 폴백 결과로 되던 캐릭터의
  // 표식만 내린다.
  if (rounds.every((round) => round.blocked)) {
    await persistUnavailable(judged, results)
    return results
  }

  // 막힌 계정의 캐릭터는 묻지 않는다. 물어도 같은 실패를 받는다.
  const blocked = rounds.filter((round) => round.blocked).map((round) => round.credential)
  const credentialOf = (ocid: string): NexonCredential | null => {
    const credential = probeCredentialOf(ocid)
    return credential === null || blocked.some((one) => isSameCredential(one, credential)) ? null : credential
  }
  await settleStrandedCharacters(credentialOf, judged, allCharacters, results)
  return results
}

/**
 * 넥슨 계정 하나의 추적 캐릭터를 동기화한다. 첫 캐릭터로 그 계정의 자격 전체가 막혔는지 먼저 본다.
 *
 * @param report 끝난 캐릭터 수를 더한다. 진행률의 분모는 모든 계정의 캐릭터 수다
 */
async function syncAccountGroup(
  credential: NexonCredential,
  targets: TrackedCharacterContext[],
  forcedOcid: string | null,
  report: (count: number) => void,
): Promise<{ credential: NexonCredential; results: CharacterScheduleSync[]; blocked: boolean }> {
  const [first, ...rest] = targets
  if (first === undefined) return { credential, results: [], blocked: false }

  const firstResult = await syncOneCharacter(credential, first.character, first.accountId)
  report(1)

  // 앞 셋은 **자격 한 벌 전체**가, 점검은 넥슨 전체가 막힌 것이라 남은 캐릭터도 똑같이 실패한다.
  // 안 세우면 같은 실패를 N 번 더 부른다.
  const isGlobalFailure =
    firstResult.error?.kind === 'invalidApiKey' ||
    firstResult.error?.kind === 'rateLimited' ||
    firstResult.error?.kind === 'signInRequired' ||
    isMaintenanceSyncError(firstResult.error)

  if (isGlobalFailure) {
    const fallbackRest = await Promise.all(
      rest.map(({ character }) => buildFallbackResult(character, firstResult.error as ScheduleSyncError)),
    )
    report(fallbackRest.length)
    return { credential, results: [firstResult, ...fallbackRest], blocked: true }
  }

  // character/basic 편승 갱신을 스케줄 병렬 구간과 같은 `Promise.all` 로 묶어 동시에 내보낸다.
  // 체감 대기 시간이 안 는다. 자리는 isGlobalFailure 를 걸러 낸 뒤여야 한다. 401/429 인데
  // 캐릭터 수만큼 호출을 낭비하지 않는다. 대상은 이 계정의 targets 전체다.
  const [restResults] = await Promise.all([
    Promise.all(
      rest.map(async ({ character, accountId }) => {
        const result = await syncOneCharacter(credential, character, accountId)
        report(1)
        return result
      }),
    ),
    refreshCharacterBasics(credential, targets, forcedOcid),
  ])

  return { credential, results: [firstResult, ...restResults], blocked: false }
}

/**
 * 목록을 못 받은 넥슨 계정의 추적 캐릭터를 캐시로 세운다. 캐시가 없으면 `null` 이다.
 *
 * 목록을 못 받은 것이지 캐릭터가 사라진 것이 아니다. 결과를 안 내면 화면이 그 캐릭터를 목록 밖(조회 불가)으로 세운다.
 */
async function fallbackOfUnlisted({ ocid, credential, error }: UnlistedTrackedCharacter): Promise<CharacterScheduleSync | null> {
  const cached = readScheduleEntry(ocid)
  if (cached === null) return null
  return {
    ocid,
    characterName: cached.state.characterName,
    worldKey: cached.state.worldKey,
    state: cached.state,
    syncedAt: cached.syncedAt,
    isStale: true,
    error: toScheduleSyncError(error, apiKeyValueOf(credential)),
  }
}

/**
 * 회차 끝의 리프 판정 · 연결 · 조회 불가 기록.
 *
 * 여기 있는 것은 이 판정이 캐릭터 관리 화면에만 있어 그 화면을 안 여는 사용자에게 영영 안
 * 닿았기 때문이다. 콜드 스타트는 이 경로를 반드시 지난다.
 *
 * @param credentialOf 목록 밖 추적 캐릭터를 물을 자격. `null` 이면 묻지 않는다
 */
async function settleStrandedCharacters(
  credentialOf: (ocid: string) => NexonCredential | null,
  ocids: string[],
  allCharacters: MapleCharacter[],
  results: CharacterScheduleSync[],
): Promise<void> {
  // 목록 밖 추적 ocid 를 따로 물어 월드 리프를 짚는다. **`persistUnavailable` 보다 앞이어야
  // 한다** - 그쪽이 원장에 표식을 먼저 적으면 프로브가 건너뛰어, 목록에 없다는 것만으로 판정한
  // 셈이 된다. 빠진 것은 물어볼 이유이지 답이 아니다.
  await probeStrandedTrackedCharacters(credentialOf, new Set(ocids), allCharacters, new Date())
  // 모달을 안 거친 리프의 연결. 뒤에서 스토어가 기록을 쓰고 정리할 때 이 연결을 읽는다.
  await linkWorldLeapsFromRoster(allCharacters, new Date())

  // 조회 불가를 **여기서** 표에 남긴다. 이 사실을 배우는 자리가 동기화다. 화면 스토어에 두면
  // 그 화면을 안 여는 사용자에게는 표가 영영 안 찬다.
  await persistUnavailable(ocids, results)
}

// 진행 중인 회차가 있으면 새 회차를 시작하지 않고 그 프라미스를 함께 기다린다.
//
// 게이트는 이번 실행에서 시도함 AND 캐시가 신선한 시간 안 인데, 플래그는 호출이 시작될 때 서고
// 신선도는 호출이 끝나야 갱신된다. 그 사이에 다른 화면이 진입하면 시도함 = true · 신선함 =
// false 를 보고 같은 호출을 한 번 더 낸다. today 가 첫 화면이라 이 경로는 지배 경로다.
//
// 키는 회차 하나다. ocid 집합이 아니다. 스케줄러 셋과 today 가 같은 추적 목록을 보므로 집합이
// 늘 같고, 집합별 슬롯을 두면 목록이 조금 다른 조합에서 같은 캐릭터가 여전히 두 번 나간다.
//
// 다만 합류에는 자격이 있다. 진행 중인 회차가 요청 ocid 를 전부 덮어야 한다. 수동 모드 시드는
// 자기가 자기와 부딪쳐 그 창이 100% 였다. ocid 마다 회차를 동시에 내면 첫 호출이 슬롯을 잡고
// 나머지가 전부 거기 합류해, 추적 캐릭터 전원이 첫 캐릭터의 스케줄로 시드된다. 못 덮는 요청은
// 그 회차가 정산된 뒤에 자기 회차를 잇는다.
//
// 대가는 합류한 호출의 `onProgress` 가 안 불린다는 것이다. 진행률은 회차를 소유한 호출이 받는다.
let inFlightRound: { ocids: ReadonlySet<string>; promise: Promise<CharacterScheduleSync[]> } | null =
  null

// 호출부 여섯이 전부 결과를 내가 물어본 캐릭터들 로 취급해 map 하므로, 회차가 더 많이
// 물어봤더라도 초과분은 돌려주지 않는다. 순서는 회차 순서 그대로다. 표시 순서는 화면 셀렉터의 몫이다.
function pickRequested(round: CharacterScheduleSync[], ocids: string[]): CharacterScheduleSync[] {
  const wanted = new Set(ocids)
  return round.filter((result) => wanted.has(result.ocid))
}

export async function syncSchedules(
  ocids: string[],
  onProgress?: (completed: number, total: number) => void,
): Promise<CharacterScheduleSync[]> {
  if (ocids.length === 0) {
    return []
  }

  while (inFlightRound !== null) {
    const current = inFlightRound
    if (ocids.every((ocid) => current.ocids.has(ocid))) {
      return pickRequested(await current.promise, ocids)
    }
    // 실패도 정산이다. 앞 회차의 실패를 내 요청의 실패로 삼지 않고 내 회차를 새로 낸다.
    await current.promise.catch(() => undefined)
  }

  // 진행률은 **호출부가 안 맡을 때만 이 함수가 낸다.**
  //
  // 맡는 쪽이 있다(`onProgress`). 그 호출부는 수집기 여럿의 분모를 **미리 다 더해** 칸을
  // 열어 둔 상태다. 여기서 칸을 하나 더 열면 그 총합이 도중에 늘어 바가 뒤로 간다.
  //
  // 안 맡으면 여기가 낸다. 그 자리가 today 와 스케줄러 두 화면이고, 거기서는 이 회차가 곧
  // 회차 전부라 분모가 도중에 안 바뀐다.
  //
  // 칸은 첫 보고에서 연다. 분모가 **자격을 지난 캐릭터 수**라 그 전에는 모른다.
  const owned = onProgress === undefined
  const endRound = owned ? useRefreshProgress.getState().beginRound() : () => undefined
  let slot: number | null = null
  const report = (completed: number, total: number): void => {
    if (owned) {
      if (slot === null) slot = useRefreshProgress.getState().start(total)
      useRefreshProgress.getState().advance(slot, completed)
    }
    onProgress?.(completed, total)
  }

  // 스케줄러를 실제로 부르는 회차다. 결산 여부도 이 자리에서 함께 묻는다. 안 기다리는 것은
  // 그 답이 늦어도 동기화가 늦으면 안 되기 때문이다.
  void refreshSettlement()

  const round = runSyncRound(ocids, report)
  inFlightRound = { ocids: new Set(ocids), promise: round }
  try {
    const results = await round
    return pickRequested(results, ocids)
  } finally {
    // 성공·실패와 무관하게 정산되면 즉시 비운다. 실패한 회차를 들고 있으면 네트워크가 돌아와도
    // 다음 진입이 그 실패를 다시 받는다.
    inFlightRound = null
    endRound()
  }
}

// 테스트 전용. 모듈 수준 상태라 테스트끼리 오염되므로 beforeEach 에서 부른다.
// 프로덕션 코드에서 부르지 말 것. 진행 중인 회차를 잊어버려 그 순간 단일 비행이 무너진다.
export function resetSyncSingleFlightForTests(): void {
  inFlightRound = null
}
