/**
 * 강화 사용 내역 수집기. 큐브·스타포스·잠재·소울 잠재 넷을 **날짜별로** 받는다.
 *
 * 계정 단위 API 라 ocid 축이 없다. 하루가 4콜이고 캐릭터 수를 안 곱한다.
 *
 * 창 채우기와 다른 점이 하나 있다. 창은 캐릭터 × 날짜가 작업이고 여기는 **종류 × 날짜**다.
 * 하루가 1000줄을 넘기면 커서로 콜이 더 나가는데, 콜을 세면 분모가 도는 중에 늘어난다. 커서는
 * 작업 **안쪽** 일이라 밖에서는 1이다.
 *
 * 서버의 기록을 일부만 받은 기기는 받은 주의 날만 받는다. 받지 않은 주에 쓰면 그 주에 이 기기가 받은 날만 남아 합계가 모자라 보이고,
 * 다른 기기가 이미 받은 날을 넥슨에서 다시 받는다.
 */
import { currentCredentials } from '../auth/current-credential'
import { fillLegacyAccountIds } from '../auth/legacy-account-ids'
import { ensureEnhancementTotals } from './legacy-totals'
import type { NexonCredential } from '../../types/auth'
import { fetchCharacterListCached } from '../mvp-grade/character-list'
import type { EnhancementHistoryRow, EnhancementKind } from '../../nexon/history/client'
import { equipmentItemKeyOfApiName } from '../../lib/equipment/equipment-items'
import { fetchEnhancementHistory } from '../../nexon/history/client'
import { getOwnerSightings } from '../../storage/character-accounts'
import { getCharacterWorldLeaps } from '../../storage/character-world-leaps'
import { checkKey, loadEnhancementChecks, markEnhancementChecked } from '../../storage/enhancement-history'
import { loadEnhancementRefetches, removeEnhancementRefetch } from '../../storage/enhancement-refetches'
import { findPreLeapWorldKey, replaceEnhancementTotals } from '../../storage/enhancement-totals'
import { eventWorldOf, hasSuperiorItem, summarizeEnhancement, type EnhancementSource, type EntryOwner } from './spending'
import { enhancementAnomaliesOf, reportEnhancementAnomalies, type AccountAnomaly } from './anomalies'
import { saveEventWorldNames } from './event-world-names'
import { eventWorldCharacterNames } from '../../lib/enhancement/world'
import { createOwnerResolver, type LineOwner, type OwnerResult } from './owners'
import { SOUL_POTENTIAL_FROM } from '../../lib/enhancement/cost'
import { isDateReceived, weeksBetween, type RecordScope } from '../../lib/record-scope'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { batchRecordWrites } from '../../storage/record-revision-batch'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { mapWithLimit } from '../schedule-window/gate'
import { dataStartFloorDateKey, historyFloorDateKey } from '../cashbook/range'
import { getDataStartDate } from '../../storage/data-start-date'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { loadRecomputeProgress, saveRecomputeProgress } from '../../storage/enhancement-recomputes'
import { RECOMPUTE_REQUESTS, type RecomputeRequest } from '../../lib/enhancement/recompute-requests'
import { recomputeDatesOf } from './recompute'
import { tryFillRecords } from '../server-sync/fill'
import { settlingYesterdayOf } from '../settlement/store'

/** 네 종류. 순서가 진행 표시에 보이지 않으므로 아무래도 된다. */
export const ENHANCEMENT_KINDS: readonly EnhancementKind[] = ['cube', 'starforce', 'potential', 'soul_potential']

/** 그 날짜에 있을 수 있는 종류. 소울은 패치 전 날짜에 빈 응답만 오므로 안 부른다. */
function kindsOn(dateKey: string): readonly EnhancementKind[] {
  return dateKey < SOUL_POTENTIAL_FROM ? ENHANCEMENT_KINDS.filter((kind) => kind !== 'soul_potential') : ENHANCEMENT_KINDS
}

/**
 * API 키 자격이 한 번에 내는 조회 수. 창(6)보다 낮게 잡는다. 둘이 같은 회차에 돌 수 있어 합이 한도를 친다.
 * 로그인 자격에는 걸지 않는다. 서버 스트림이 요청 하나로 묶고 넥슨을 부르는 속도도 서버가 정한다.
 */
export const HISTORY_CALL_LIMIT = 3

/** 한 날짜에서 따라갈 커서의 최대 쪽수. 무한 루프를 막는 안전핀이지 정책이 아니다. */
const MAX_PAGES = 50

export interface EnhancementHistoryJob {
  kind: EnhancementKind
  dateKey: string
  /** 받은 줄에 슈페리얼 장비의 스타포스 줄이 있을 때만 갈아 끼운다. `superiorOnly` 요청의 날만 참이다 */
  superiorOnly?: true
}

/**
 * 넥슨 로그인 계정이 한 회차에 다시 받는 날 수. 늘릴 때는 서버 스트림 요청 하나의 한도(16MB) 안인지 볼 것. 넘으면 남은 날이
 * 실패해 같은 날들을 끝없이 다시 받는다.
 */
export const LOGIN_RECOMPUTE_DAYS = 60

/** 이번 회차에 다시 받는 요청 하나의 날들. */
interface RecomputeChunk {
  request: RecomputeRequest
  dates: string[]
  /** 이 날들을 받으면 요청이 끝난다 */
  last: boolean
}

/** 진행. **분모는 한 콜도 나가기 전에 확정**되고 도는 중에 안 늘어난다. */
export type HistoryProgress = (done: number, total: number) => void


/**
 * 부를 `(종류, 날짜)` 를 센다. **콜이 한 건도 안 나간다.**
 *
 * 굳은 칸은 뺀다. 그래서 지난 달 두 번째 방문이 0콜이다. 오늘은 굳을 수 없어 언제나 든다.
 * 조회 기록은 넥슨 계정마다 따로다. 계정 칸이 생기기 전의 기록을 메인 계정으로 채운 뒤에 읽는다.
 * 끝나지 않은 다시 매기기 요청의 날은 굳었어도 든다. 화면 범위 밖이어도 든다.
 *
 * @param nexonAccountId 부를 자격의 넥슨 계정 id
 * @param todayDateKey KST `YYYY-MM-DD`. 이보다 뒤는 아직 없는 날이라 안 부른다
 * @param recomputeDays 한 회차에 다시 받는 날 수의 한도. 넥슨 로그인 계정만 있다
 */
export async function planEnhancementHistory(
  nexonAccountId: string,
  dateKeys: readonly string[],
  todayDateKey: string,
  recomputeDays: number | null = null,
): Promise<EnhancementHistoryJob[]> {
  return (await planRound(nexonAccountId, dateKeys, todayDateKey, recomputeDays, 'range')).jobs
}

/**
 * 회차가 받는 것. `range` 는 화면 회차라 화면이 연 날과 다시 매기기의 날을 받는다. `refetch` 는 이관이 지운 날만 받는다. 이관이 지운
 * 날은 화면 회차에 넣으면 화면이 그 끝을 기다린다.
 */
type RoundScope = 'range' | 'refetch'

async function planRound(
  nexonAccountId: string,
  dateKeys: readonly string[],
  todayDateKey: string,
  recomputeDays: number | null,
  scope: RoundScope,
): Promise<{ jobs: EnhancementHistoryJob[]; chunks: RecomputeChunk[]; hasPast: boolean }> {
  // 기록 시작일 앞의 날은 부르지 않는다. 시작일을 못 읽으면 18개월 하한까지 부른다.
  const floor = dataStartFloorDateKey(todayDateKey, await getDataStartDate().catch(() => null))
  const received = await getServerSyncScope()
  const days =
    scope === 'range'
      ? dateKeys.filter((dateKey) => dateKey >= floor && dateKey <= todayDateKey && isDateReceived(received, dateKey))
      : []
  // 받지 않은 주가 든 요청은 이번 회차에서 뺀다. 진행을 앞에서부터 적어, 받은 날만 돌면 건너뛴 날이 옛 계산으로 남는다.
  const chunks =
    scope === 'range'
      ? (await recomputeChunks(nexonAccountId, floor, todayDateKey, recomputeDays)).filter(({ dates }) =>
          dates.every((dateKey) => isDateReceived(received, dateKey)),
        )
      : []
  const refetches = scope === 'refetch' ? await refetchesOf(nexonAccountId, floor, todayDateKey, recomputeDays, received) : []
  if (days.length === 0 && chunks.length === 0 && refetches.length === 0) return { jobs: [], chunks, hasPast: false }

  await fillLegacyAccountIds()
  await ensureEnhancementTotals()
  const checks = await loadEnhancementChecks(nexonAccountId, days)
  const jobs: EnhancementHistoryJob[] = []
  const planned = new Map<string, EnhancementHistoryJob>()
  const add = (kind: EnhancementKind, dateKey: string, superiorOnly = false) => {
    const existing = planned.get(checkKey(kind, dateKey))
    if (existing !== undefined) {
      // 통째로 갈아 끼우는 일이 하나라도 있으면 통째로 갈아 끼운다. 그쪽도 슈페리얼 줄을 함께 매긴다.
      if (!superiorOnly) delete existing.superiorOnly
      return
    }
    const job: EnhancementHistoryJob = superiorOnly ? { kind, dateKey, superiorOnly: true } : { kind, dateKey }
    planned.set(checkKey(kind, dateKey), job)
    jobs.push(job)
  }
  for (const dateKey of days) {
    for (const kind of kindsOn(dateKey)) {
      const check = checks.get(checkKey(kind, dateKey))
      if (dateKey < todayDateKey && check?.settled === true) continue
      add(kind, dateKey)
    }
  }
  // 다시 매기기의 날을 더하기 전에 잰다. 그 날들은 합계가 있어 모달을 세우지 않는다.
  const hasPast = jobs.some((job) => job.dateKey !== todayDateKey)
  for (const chunk of chunks) {
    for (const dateKey of chunk.dates) {
      for (const kind of kindsOn(dateKey)) if (chunk.request.kinds.includes(kind)) add(kind, dateKey, chunk.request.superiorOnly)
    }
  }
  for (const { kind, dateKey } of refetches) add(kind, dateKey)
  return { jobs, chunks, hasPast }
}

/**
 * 이번 회차에 다시 받을, 이관이 지운 날. 넥슨 로그인 계정은 다시 매기기와 같은 한도로 날을 자른다. 조회 하한 앞의 날은 받을 수
 * 없어 지운다.
 *
 * @param floor 받는 가장 이른 날. 기록 시작일과 18개월 하한 가운데 늦은 날이다
 * @param received 서버에서 받은 기록의 범위
 */
async function refetchesOf(
  nexonAccountId: string,
  floor: string,
  todayDateKey: string,
  recomputeDays: number | null,
  received: RecordScope | null,
): Promise<{ kind: EnhancementKind; dateKey: string }[]> {
  const kept = (await keptRefetches(nexonAccountId, todayDateKey)).filter(
    (one) => one.dateKey >= floor && isDateReceived(received, one.dateKey),
  )
  if (recomputeDays === null) return kept
  const allowed = new Set([...new Set(kept.map((one) => one.dateKey))].slice(0, recomputeDays))
  return kept.filter((one) => allowed.has(one.dateKey))
}

/**
 * 받을 수 있는 다시 받을 날 전부. 18개월 하한 앞의 날은 받을 수 없어 지운다. 기록 시작일 앞의 날은 남긴다. 시작일을 다시 앞당기면
 * 받는다.
 */
async function keptRefetches(nexonAccountId: string, todayDateKey: string): Promise<{ kind: EnhancementKind; dateKey: string }[]> {
  const all = await loadEnhancementRefetches(nexonAccountId).catch(() => [])
  const floor = historyFloorDateKey(todayDateKey)
  for (const old of all.filter((one) => one.dateKey < floor)) {
    await removeEnhancementRefetch(nexonAccountId, old.kind, old.dateKey).catch(() => undefined)
  }
  return all.filter((one) => one.dateKey >= floor && one.dateKey <= todayDateKey)
}

/** 끝나지 않은 요청마다 이번 회차에 받을 날. 받을 날이 없어도 끝을 적어야 해서 목록에 든다. */
async function recomputeChunks(
  nexonAccountId: string,
  floor: string,
  todayDateKey: string,
  recomputeDays: number | null,
): Promise<RecomputeChunk[]> {
  if (RECOMPUTE_REQUESTS.length === 0) return []
  const progress = await loadRecomputeProgress(nexonAccountId)
  return RECOMPUTE_REQUESTS.flatMap((request) => {
    const done = progress.get(request.id)
    if (done?.completed === true) return []
    const { dates, last } = recomputeDatesOf(request, done?.doneThroughDate ?? null, floor, todayDateKey, recomputeDays)
    return [{ request, dates, last }]
  })
}

/** 일부만 받은 기기가 이번 회차에 다시 매길 날의 주를 받는다. 받지 못한 요청은 회차가 빼고 다음 회차가 다시 온다. */
async function receiveRecomputeWeeks(todayDateKey: string): Promise<void> {
  if (RECOMPUTE_REQUESTS.length === 0 || (await getServerSyncScope()) === null) return
  const floor = dataStartFloorDateKey(todayDateKey, await getDataStartDate().catch(() => null))
  const weeks = new Set<string>()
  for (const credential of await currentCredentials()) {
    if (credential.accountId === null) continue
    for (const { dates } of await recomputeChunks(credential.accountId, floor, todayDateKey, recomputeDaysOf(credential))) {
      if (dates.length > 0) for (const week of weeksBetween(dates[0], dates[dates.length - 1])) weeks.add(week)
    }
  }
  if (weeks.size > 0) await tryFillRecords({ weeks: [...weeks], whole: [] })
}

/** 이 자격이 한 회차에 다시 받는 날 수의 한도. */
function recomputeDaysOf(credential: NexonCredential): number | null {
  return credential.type === 'login' ? LOGIN_RECOMPUTE_DAYS : null
}

/** 회차를 시작하기 전에 원장만 읽어 낸 크기. **콜이 한 건도 안 나간다.** */
export interface HistoryPlanSize {
  /** 이 회차의 작업 수. 그대로 **진행 바의 분모**가 된다 */
  total: number
  /**
   * 오늘이 아닌 날의 작업이 있나. 모달을 띄울지의 근거다.
   *
   * **오늘은 빼고 센다.** 오늘 칸은 굳을 수 없어 어느 회차에나 들고, 세면 이미 받아 둔 달로
   * 돌아올 때도 참이 된다. 오늘 셋만 받는 회차는 3콜이라 눈에 안 띈다.
   *
   * **다시 매기기 요청의 날도 안 센다.** 이미 합계가 있어 그릴 것이 있다. 분모에는 든다.
   */
  hasPast: boolean
}

/**
 * 기간을 옮기기 전에 이 범위의 회차가 얼마짜리인지 잰다. SQLite 한 번이다.
 *
 * 두 가지에 쓴다. **모달을 띄울지**(`hasPast`)와 **진행 바의 분모**(`total`)다. 분모를 여기서
 * 넘겨받지 않으면 바가 모달보다 늦게 뜬다 - 회차 안에서 분모가 정해지는데 그 앞에 저장소 왕복이
 * 셋 있어서, 모달은 이미 서 있는데 카드가 짧게 떴다가 자란다.
 *
 * @param now 오늘이 어느 날인지 KST 로 잰다
 */
export async function measureEnhancementHistory(
  dateKeys: readonly string[],
  now: Date,
): Promise<HistoryPlanSize> {
  const plans = await planAccounts(dateKeys, getCurrentKstDateKey(now), 'range', await settlingYesterdayOf(now))
  return {
    total: plans.reduce((sum, plan) => sum + plan.jobs.length, 0),
    hasPast: plans.some((plan) => plan.hasPast),
  }
}

/** 넥슨 계정 하나의 이번 회차. */
interface AccountPlan {
  credential: NexonCredential
  accountId: string
  /** 메인 계정인가. 옛 원본을 합계로 옮기는 단계가 메인 계정의 스페셜 캐릭터 이름만 쓴다 */
  main: boolean
  jobs: EnhancementHistoryJob[]
  chunks: RecomputeChunk[]
  hasPast: boolean
}

/**
 * 넥슨 계정마다 회차를 센다. 강화 내역은 계정 단위 API 라 계정마다 그 계정의 자격으로 따로 받고, 조회 기록도 계정 id 로 나뉜다.
 * **콜이 한 건도 안 나간다.**
 */
async function planAccounts(
  dateKeys: readonly string[],
  todayDateKey: string,
  scope: RoundScope,
  settlingYesterday: string | null,
): Promise<AccountPlan[]> {
  const credentials = await currentCredentials()
  const plans: AccountPlan[] = []
  for (const [index, credential] of credentials.entries()) {
    const accountId = credential.accountId
    if (accountId === null) continue
    const round = await planRound(accountId, dateKeys, todayDateKey, recomputeDaysOf(credential), scope)
    // 결산 중이면 어제를 받지 않는다. 굳지 않은 날이라 결산이 끝난 뒤의 회차가 받는다.
    const jobs = round.jobs.filter((job) => job.dateKey !== settlingYesterday)
    plans.push({ credential, accountId, main: index === 0, ...round, jobs })
  }
  return plans
}

/**
 * 한 칸(종류 · 날짜)의 모든 쪽을 받는다. 1 쪽의 커서와 받은 줄 전부를 돌려준다.
 *
 * 합계에는 응답 줄의 id 가 없어 이미 받은 줄을 가릴 수 없다. 그래서 그 날을 통째로 받아 합계를 다시 만든다. 하루 기록은
 * 보통 한 쪽(1000 줄) 안이다.
 */
async function fetchDay(
  credential: NexonCredential,
  job: EnhancementHistoryJob,
): Promise<{ firstCursor: string | null; rows: EnhancementHistoryRow[] }> {
  const rows: EnhancementHistoryRow[] = []
  let cursor: string | null = null
  let firstCursor: string | null = null
  for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex += 1) {
    const query = cursor === null ? { dateKey: job.dateKey } : { cursor }
    const page = await fetchEnhancementHistory(credential, job.kind, equipmentItemKeyOfApiName, query)
    if (pageIndex === 0) firstCursor = page.nextCursor
    rows.push(...page.rows)
    if (page.nextCursor === null) break
    cursor = page.nextCursor
  }
  return { firstCursor, rows }
}

/**
 * 창의 형제. **던지지 않는다.** 못 채운 칸은 원장에 안 남아 다음 회차가 다시 온다.
 *
 * 넥슨 계정마다 그 계정의 자격으로 받는다. 부계정의 강화 내역도 그 계정 id 로 따로 적혀 가계부 합계에 더해진다.
 */
export async function collectEnhancementHistory(
  dateKeys: readonly string[],
  now: Date,
  onProgress?: HistoryProgress,
): Promise<void> {
  const todayDateKey = getCurrentKstDateKey(now)
  await receiveRecomputeWeeks(todayDateKey)
  const plans = await planAccounts(dateKeys, todayDateKey, 'range', await settlingYesterdayOf(now))
  const total = plans.reduce((sum, plan) => sum + plan.jobs.length, 0)

  // 분모가 여기서 확정된다. 부를 것이 없어도 한 번은 알린다(화면이 바를 안 그리게).
  onProgress?.(0, total)
  if (plans.length === 0) return
  if (total === 0) {
    for (const plan of plans) await saveRecomputes(plan.accountId, plan.chunks, new Set(), now)
    return
  }

  let done = 0
  const advance = (): void => {
    done += 1
    onProgress?.(done, total)
  }
  // 회차가 끝날 때 한 번에 보낸다. 날마다 보내면 로그인 자격이 날들을 한꺼번에 받을 때 요청이 같은 순간에 몰린다.
  const anomalies: AccountAnomaly[] = []
  // 한 회차의 쓰기를 한 묶음으로. 판 알림이 끝날 때 한 번이라 첫 수집의 93칸이 가계부를 93번 다시 읽게 하지 않는다.
  // 넥슨 계정끼리는 나란히 받는다. 한 계정의 실패는 그 계정의 날만 굳히지 않는다.
  const results = await batchRecordWrites(() =>
    Promise.all(plans.map((plan) => collectAccount(plan, todayDateKey, now, anomalies, advance))),
  )
  await reportEnhancementAnomalies(anomalies)
  for (const [index, plan] of plans.entries()) {
    const ok = results[index] ?? []
    const failed = new Set(plan.jobs.flatMap((job, at) => (ok[at] === true ? [] : [checkKey(job.kind, job.dateKey)])))
    await saveRecomputes(plan.accountId, plan.chunks, failed, now)
  }

  // 오늘이 든 회차만 실시간이다. 머리의 `hh:mm:ss 기준` 이 이 시각과 스케줄 회차의 시각 중 늦은 쪽을 그린다. 지난 달은
  // 확정된 기록이라 시각을 안 움직인다.
  if (dateKeys.includes(todayDateKey)) {
    queryClient.setQueryData(queryKeys.enhancementToday(), { fetchedAt: new Date().toISOString() })
  }
}

let refetchRun: Promise<void> | null = null

/**
 * 이관이 지운 날을 뒤에서 받는다. 가계부 · 통계 화면의 회차가 끝난 뒤 부르고, 화면은 기다리지 않는다. **던지지 않는다.**
 *
 * 한 번에 한 받기만 돈다. 넥슨 로그인 계정은 한 번에 60일씩 받고, 남은 날이 줄어드는 동안 이어서 받는다. 줄지 않으면 멈추고 다음
 * 화면 회차를 기다린다. 넥슨이 실패하는 동안 같은 날을 끝없이 부르지 않기 위해서다.
 *
 * @example void collectEnhancementRefetches(new Date()) // 화면 회차가 끝난 자리에서
 */
export function collectEnhancementRefetches(now: Date): Promise<void> {
  refetchRun ??= runRefetches(now)
    .catch(() => undefined)
    .finally(() => {
      refetchRun = null
    })
  return refetchRun
}

async function runRefetches(now: Date): Promise<void> {
  const todayDateKey = getCurrentKstDateKey(now)
  let lastLeft = Number.POSITIVE_INFINITY
  for (;;) {
    const plans = await planAccounts([], todayDateKey, 'refetch', await settlingYesterdayOf(now))
    if (plans.every((plan) => plan.jobs.length === 0)) return
    let left = 0
    for (const plan of plans) left += (await keptRefetches(plan.accountId, todayDateKey)).length
    if (left >= lastLeft) return
    lastLeft = left

    const anomalies: AccountAnomaly[] = []
    await batchRecordWrites(() =>
      Promise.all(plans.map((plan) => collectAccount(plan, todayDateKey, now, anomalies, () => undefined))),
    )
    await reportEnhancementAnomalies(anomalies)
  }
}

/**
 * 넥슨 계정 하나의 날들을 받아 합계를 적는다. **던지지 않는다.** 일마다 받았는지를 돌려준다.
 *
 * 계정 목록을 먼저 한 번 받는다. 큐브·잠재 응답에 `world_name` 이 없어 스페셜 캐릭터를 이름으로
 * 가려야 하고, 그 이름을 여기서만 알 수 있다. **못 받으면 그 날짜를 안 굳힌다** - 지출을 가릴 수
 * 없는 채로 굳히면 다시 올 계기가 사라진다. 줄 자체는 받아 둔다. 사실은 사실이다.
 */
async function collectAccount(
  plan: AccountPlan,
  todayDateKey: string,
  now: Date,
  anomalies: AccountAnomaly[],
  advance: () => void,
): Promise<(boolean | undefined)[]> {
  const { credential, accountId, jobs } = plan
  if (jobs.length === 0) return []

  // 목록을 못 받으면 넥슨에서 그날 이름을 찾을 캐릭터를 모른다. 앱이 본 기간의 줄만 붙이고, 나머지가 있는 날은 굳히지 않는다.
  const accounts = await fetchCharacterListCached(credential).catch(() => null)
  // 옛 원본을 합계로 옮기는 단계가 이것을 쓴다. 옛 원본은 계정 칸이 생기기 전의 메인 계정 기록이다.
  if (accounts !== null && plan.main) saveEventWorldNames(eventWorldCharacterNames(accounts))
  const sightings = await getOwnerSightings().catch(() => [])
  const ownerOf = createOwnerResolver({ credential, nexonAccountId: accountId, accounts, sightings, todayDateKey, now })
  // 앱이 직접 본 기간의 줄은 리프 전 ocid 로 찾는다. 합계는 새 ocid 로 옮겨 두므로 다시 받은 줄도 새 ocid 에 적는다.
  const leaps = await getCharacterWorldLeaps().catch(() => [])
  const currentOcids = new Map(leaps.map((leap) => [leap.fromOcid, leap.toOcid]))
  const accountOcids = [
    ...(accounts ?? []).flatMap((account) => account.characters.map((character) => character.ocid)),
    ...sightings.filter((sighting) => sighting.nexonAccountId === accountId).map((sighting) => sighting.ocid),
  ]

  const checkedAt = now.toISOString()
  return mapWithLimit(
    jobs,
    credential.type === 'login' ? jobs.length : HISTORY_CALL_LIMIT,
    async (job) => {
      const { firstCursor, rows } = await fetchDay(credential, job)
      const sources: EnhancementSource[] = rows.map((row) => ({ ...row, kind: job.kind }))
      // 슈페리얼 장비의 줄이 없는 날은 받은 때의 합계 · 굳음 · 이상 보고를 그대로 둔다. 받은 날이라 진행에는 든다.
      if (job.superiorOnly === true && !hasSuperiorItem(sources)) return true
      const owners = await ownersOf(sources, job.dateKey, ownerOf, currentOcids)
      // 그날 이름을 묻다 실패한 이름이 있으면 그 날을 갈아 끼우지 않는다. 그 이름의 줄이 지워진 채 굳는다.
      if ([...owners.values()].includes('retry')) {
        await markEnhancementChecked(accountId, job.kind, job.dateKey, firstCursor, false, checkedAt)
        return false
      }
      const ownerOfEntry = (entry: EnhancementSource): EntryOwner | null => {
        const owner = owners.get(entry.characterName)
        return owner === undefined || typeof owner === 'string' ? null : owner
      }
      const totals = summarizeEnhancement(sources, ownerOfEntry)
      const counts = enhancementAnomaliesOf(sources, (entry) => {
        const owner = ownerOfEntry(entry)
        return owner === null ? null : eventWorldOf(entry, owner)
      })
      // 서버가 그 계정의 줄에 적도록 받은 계정을 붙인다.
      anomalies.push(...counts.map((count) => ({ ...count, nexonAccountId: accountId })))
      await replaceEnhancementTotals(accountId, job.kind, job.dateKey, totals, now, accountOcids)
      // 표에 없는 월드의 줄이 있으면 굳히지 않는다. 운영자가 월드 표에 넣으면 다음 회차가 다시 받아 판정을 채운다.
      const settled = job.dateKey < todayDateKey && totals.every((total) => total.eventWorld !== null)
      await markEnhancementChecked(accountId, job.kind, job.dateKey, firstCursor, settled, checkedAt)
      if (settled) await removeEnhancementRefetch(accountId, job.kind, job.dateKey).catch(() => undefined)
      return true
    },
    advance,
  )
}

/**
 * 그날 줄의 이름마다 붙인 캐릭터. 리프 전 줄에는 리프 전 월드를 같은 기간의 스타포스 줄에서 찾아 적는다.
 *
 * 응답은 그날 줄만 준다. 그래서 이름 하나를 그 날짜로 한 번만 묻는다.
 *
 * @param currentOcids 리프로 이어진 옛 ocid → 지금 ocid
 */
async function ownersOf(
  sources: readonly EnhancementSource[],
  dateKey: string,
  ownerOf: (name: string, dateKey: string) => Promise<OwnerResult>,
  currentOcids: ReadonlyMap<string, string>,
): Promise<Map<string, OwnerResult>> {
  const owners = new Map<string, OwnerResult>()
  for (const name of new Set(sources.map((source) => source.characterName))) {
    const found = await ownerOf(name, dateKey)
    if (typeof found === 'string') {
      owners.set(name, found)
      continue
    }
    const owner = { ...found, ocid: currentOcids.get(found.ocid) ?? found.ocid }
    owners.set(name, owner.preLeap ? await withPreLeapWorld(owner, dateKey) : owner)
  }
  return owners
}

async function withPreLeapWorld(owner: LineOwner, dateKey: string): Promise<LineOwner> {
  if (owner.leapDate === null) return owner
  const worldKey = await findPreLeapWorldKey(owner.ocid, owner.leapDate, dateKey).catch(() => null)
  return { ...owner, worldKey }
}

/**
 * 요청마다 진행을 적는다. 이번 회차의 날이 하나라도 실패한 요청은 적지 않아 다음 회차가 같은 날부터 다시 받는다.
 *
 * @param failed 실패한 일의 `checkKey`
 */
async function saveRecomputes(
  accountId: string,
  chunks: readonly RecomputeChunk[],
  failed: ReadonlySet<string>,
  now: Date,
): Promise<void> {
  for (const { request, dates, last } of chunks) {
    const ok = dates.every((dateKey) =>
      kindsOn(dateKey).every((kind) => !request.kinds.includes(kind) || !failed.has(checkKey(kind, dateKey))),
    )
    if (!ok) continue
    await saveRecomputeProgress(accountId, request.id, dates.at(-1) ?? null, last, now).catch(() => undefined)
  }
}
