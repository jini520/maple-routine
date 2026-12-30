/**
 * 보스를 며칟날 잡았는지 캐내는 모듈.
 *
 * `boss_profit_records` 의 `period_key` 는 주·달이라 날짜를 못 든다. 스케줄러 API 도 직접
 * 안 알려 준다. `date=D` 응답은 D 시점의 완료 현황이라 주간 보스가 완료로 보이면 D 또는 그
 * 이전이다.
 *
 * **답은 두 날의 차이에 있다.** D−1 이 미완료이고 D 가 완료이면 그 보스는 D 에 잡혔다. 그래서
 * 하는 일이 한 날짜 조회가 아니라 **그 기간의 날짜들을 훑어 뒤집힌 지점 찾기**다.
 *
 * 비용이 보스 수가 아니라 날짜 수다. 응답 하나가 그날 보스 전부를 담으므로 한 주를 훑으면 그 주의
 * 모든 보스가 한꺼번에 풀린다. 캐릭터당 주 7회가 상한이고 날짜끼리 서로를 몰라 한꺼번에 나간다.
 *
 * 부르는 자리가 둘이라(보스 수익 동기화 뒤 · 가계부 진입) 겹침을 둘이 막는다. 조회 원장이 이미 본
 * 날짜를 들고, `inFlight` 가 같은 순간에 두 번 도는 것을 막는다.
 */
import { credentialsOfOcids } from '../auth/current-credential'
import type { NexonCredential } from '../../types/auth'
import {
  getAdjacentPeriodKey,
  getCurrentBossProfitPeriod,
  getMaxQueryableDate,
  getPeriodDateKeys,
  schedulerFloorDateKey,
} from '../../lib/boss/boss-profit-period'
import { resetWeekStartOf } from '../../lib/calendar'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { bossCompletionKey, toProbeObservation } from '../../lib/scheduler/scheduler-activity'
import { fetchSchedulerCharacterState } from '../../nexon/schedule'
import { SCHEDULE_NAME_RESOLVERS } from '../../lib/scheduler/schedule-name-resolvers'
import {
  clearAutoBossProfitDefeatDatesOn,
  getBossProfitRecordsRevision,
  getUndatedBossProfitRecords,
  setBossProfitDefeatedOn,
  type UndatedBossProfitRecord,
} from '../../storage/boss-profit'
import { getDataStartDate } from '../../storage/data-start-date'
import {
  getScheduleProbeLedger,
  markScheduleProbeUnavailable,
  recordScheduleProbe,
} from '../../storage/schedule-probe-ledger'
import { batchRecordWrites } from '../../storage/record-revision-batch'
import { BOSS_CYCLES, type BossCycle } from '../../types'
import { toScheduleSyncError } from '../schedule-sync/errors'
import { refreshSettlement, settlingYesterdayOf } from '../settlement/store'
import { withSqliteFallback } from './sqlite-guards'
import type { SaveSession } from '../../storage/save-session'

export interface DefeatDateInput {
  /** 그 기간의 날짜들. **오름차순**(`getPeriodDateKeys`). 오늘 뒤는 안 본다. */
  readonly periodDays: readonly string[]
  /** 관측한 날짜 → 그날 완료로 본 보스 키 집합. 없는 날짜는 못 봤다 이지 완료 0건 이 아니다. */
  readonly observed: ReadonlyMap<string, ReadonlySet<string>>
  readonly todayDateKey: string
  /** `bossCompletionKey(bossKey, difficulty)`. 기록과 같은 보스 key · 같은 난이도여야 한다. */
  readonly bossKey: string
  /**
   * 조회 창 하한(`YYYY-MM-DD`). 이보다 앞선 날은 **영영 못 본다**.
   *
   * 안 주면 아무 날도 안 가린다. 그쪽이 `null` 이 더 나오는 쪽이라 기본값으로 안전하다.
   */
  readonly queryFloorDateKey?: string
  /**
   * 창 안인데 **영영 못 보는 날**. 리프 경계 앞의 `outOfRange` 가 여기 든다(`unobservableDaysOf`).
   *
   * 창 하한 앞의 날과 같이 건너뛴다. 안 주면 창 안의 빈 날은 전부 구멍이다.
   */
  readonly unobservableDays?: ReadonlySet<string>
  /**
   * 뒤집힘을 못 봤을 때 **조회 가능한 가장 빠른 날**을 처치일로 쓸 것인가.
   *
   * 켜면 이 함수가 `그 날이거나 그 앞` 을 `그 날` 로 단정한다. 그 대가를 지는 이유는 창을 매일
   * 채우면 이 경우가 **앱이 알기 전에 지나간 기록**에만 남고, 그 금액이 화면에서 통째로
   * 사라지는 것보다 낫기 때문이다(사용자 지정).
   */
  readonly fallbackToEarliestQueryable?: boolean
}

/**
 * 이 보스를 **며칟날 잡았나**. 모르면 `null` 이다.
 *
 * 시작일부터 훑는다. 만나는 것마다:
 *
 * | 만나는 것 | 답 |
 * |---|---|
 * | 창 하한보다 앞선 날 · `unobservableDays` | **건너뛴다**. 영영 못 본다 |
 * | 못 본 날인데 그날이 **오늘**이다 | **오늘이다**(소거법. 어제까지 미완료인데 기록이 있다) |
 * | 못 본 날인데 오늘이 아니다 | **건너뛴다**. 다시 물을 수 있는 구멍이다 |
 * | 그날 미완료로 관측됐다 | 계속 훑는다. **앞의 못 본 날들이 여기서 전부 무효가 된다** |
 * | 그날 완료로 관측됐다 | 앞에 못 본 날이 없으면 **그날이다**. 구멍이 있으면 `null`, 영영 못 보는 날뿐이면 상한을 적는다 |
 *
 * **미완료를 한 번 보면 그 앞의 못 본 날들이 무효가 된다.** 그때 이 보스는 아직 안 잡혀 있었고,
 * 완료는 그 기간 안에서 한 방향이라 되돌아가지 않는다. 그래서 다음 완료가 곧 처치일이고 그 앞이
 * 무엇이었는지는 답을 안 바꾼다.
 *
 * 소거법이 (a)앱이 기록한 날 과 다른 점: **어제가 미완료였다는 관측**이 있어야만 오늘이라고
 * 말한다. 하루 뒤에 열었다면 어제가 완료로 관측되어 어제로 적힌다. 이 함수는 **틀린 날짜를 만들
 * 수 없고**, 만들 수 있는 것은 `null` 뿐이다.
 */
export function resolveDefeatedOn(input: DefeatDateInput): string | null {
  const floorDateKey = input.queryFloorDateKey ?? ''
  // 앞에 **못 본 날이 있는가**. 참이면 그 뒤의 첫 완료가 그날이라고 말할 수 없다.
  //
  // 둘로 가르는 것은 **상한 단정을 걸 자리**가 갈려서다. 영영 못 보는 날은 다시 물어도 답이 안
  // 오므로 상한을 처치일로 적는다. 아직 못 본 날은 다음 회차가 채워 확정할 수 있어, 단정으로
  // 덮으면 확정 가능한 것을 추측으로 바꾼다.
  let blindForever = false
  let blindForNow = false

  for (const day of input.periodDays) {
    // 아직 오지 않은 날에 잡을 수는 없다. 기간은 오늘 뒤로도 이어질 수 있다(진행 중인 주).
    if (day > input.todayDateKey) {
      return null
    }
    if (day < floorDateKey || input.unobservableDays?.has(day) === true) {
      blindForever = true
      continue
    }

    const seen = input.observed.get(day)
    if (seen === undefined) {
      // 오늘은 조회로 영영 못 본다(400). 어제까지 끊김 없이 미완료를 봤으면 소거법으로 오늘이다.
      if (day === input.todayDateKey && !blindForever && !blindForNow) return day
      blindForNow = true
      continue
    }
    if (seen.has(input.bossKey)) {
      if (!blindForever && !blindForNow) return day
      // 앞을 못 봐 며칟날인지는 못 캔다. 그 날이거나 그 앞이므로 **상한**은 안다. 다시 물을 수
      // 있는 구멍이면 그 상한을 안 적고 기다린다.
      if (blindForNow) return null
      return input.fallbackToEarliestQueryable === true ? day : null
    }
    // **미완료를 봤다.** 그때 안 잡혀 있었고 완료는 그 기간 안에서 한 방향이라, 그 앞이 구멍이든
    // 건너뛴 날이든 답을 안 바꾼다.
    blindForever = false
    blindForNow = false
  }
  return null
}

interface ResolvablePeriod {
  cycle: BossCycle
  periodKey: string
}

/**
 * 지금 **캐낼 수 있는** 기간들. 조회 창에 **하루라도 걸치면** 담는다.
 *
 * 첫 날이 창 밖이어도 창 안에서 미완료가 완료로 뒤집히는 것을 보면 그 보스는 확정이다. 답이
 * 안 나오는 것은 그런 보스가 아니라 **관측 가능한 첫 날에 이미 완료인** 보스 쪽이고, 그 판단은
 * `resolveDefeatedOn` 이 보스마다 한다.
 *
 * 월간(달 1일)은 담기지만 대개 NULL 로 남는다. 검은마법사는 달의 앞쪽에 잡혀 있기 마련이라
 * 창 하한 뒤 첫 관측에서 이미 완료로 보인다.
 */
function resolvablePeriods(now: Date, floorDateKey: string): ResolvablePeriod[] {
  const periods: ResolvablePeriod[] = []
  for (const cycle of BOSS_CYCLES) {
    let periodKey = getCurrentBossProfitPeriod(cycle, now).periodKey
    // 한 칸씩 과거로 간다. 마지막 날이 단조 감소라 반드시 끝난다.
    for (;;) {
      const days = getPeriodDateKeys(cycle, periodKey)
      if (days[days.length - 1] < floorDateKey) break
      periods.push({ cycle, periodKey })
      periodKey = getAdjacentPeriodKey(cycle, periodKey, 'prev')
    }
  }
  return periods
}

/** 이 캐릭터를 위해 **아직 안 본 날짜**들. 창 안이고, 원장이 답을 안 들고 있는 날. */
function missingDays(
  ledgerDates: Record<string, { kind: string; bosses?: readonly string[] }>,
  periods: ResolvablePeriod[],
  floorDateKey: string,
  ceilingDateKey: string,
): string[] {
  const days = new Set<string>()
  for (const period of periods) {
    for (const day of getPeriodDateKeys(period.cycle, period.periodKey)) {
      if (day < floorDateKey || day > ceilingDateKey) continue
      const record = ledgerDates[day]
      // `outOfRange` 는 그 날짜에 대해 영구다. 다시 부르지 않는다.
      if (record?.kind === 'outOfRange') continue
      // **`bosses` 가 없는 관측은 미조회로 친다.** 이 칸이 생기기 전에 남은 기록이라 보스를 안 봤고,
      // 빈 배열(**그날 완료 0건**)로 읽으면 처치일이 그 뒤 어느 날로 밀린다.
      if (record?.kind === 'observed' && record.bosses !== undefined) continue
      days.add(day)
    }
  }
  return [...days]
}

/**
 * 한 캐릭터의 미조회 날짜를 훑어 관측을 모은다. 실패한 날은 **비워 둔다**(구멍 → 확정 안 함).
 *
 * `outOfRange` 로 굳은 날도 함께 돌려준다. 원장에 적히는 사실이라 같은 회차의 리프 경계에 든다.
 */
async function probeDays(
  credential: NexonCredential,
  ocid: string,
  days: string[],
): Promise<{ observed: Map<string, ReadonlySet<string>>; outOfRange: string[] }> {
  const observed = new Map<string, ReadonlySet<string>>()
  const outOfRange: string[] = []

  await Promise.all(
    days.map(async (dateKey) => {
      let state
      try {
        state = await fetchSchedulerCharacterState(credential, ocid, SCHEDULE_NAME_RESOLVERS, dateKey)
      } catch (error) {
        const kind = toScheduleSyncError(error).kind
        if (kind === 'characterUnavailable') {
          await markScheduleProbeUnavailable(ocid)
          return
        }
        if (kind === 'periodOutOfRange') {
          await recordScheduleProbe(ocid, dateKey, { kind: 'outOfRange' })
          outOfRange.push(dateKey)
          return
        }
        // 집계 전(00009)·네트워크·파싱은 **기록하지 않는다**. 나중에 풀린다.
        return
      }

      const observation = toProbeObservation(state)
      await recordScheduleProbe(ocid, dateKey, { kind: 'observed', ...observation })
      observed.set(dateKey, new Set(observation.bosses))
    }),
  )

  return { observed, outOfRange }
}

/**
 * 리프 경계 앞의 `outOfRange` 날. 원장에서 **가장 이른 `observed` 보다 앞선** 것만 든다.
 *
 * 월드 리프로 새로 생긴 ocid 는 리프 전 날짜를 영영 못 부르고, 그 날이 주 첫날이면 구멍으로 읽혀
 * 리프한 주가 영구 `NULL` 로 굳는다. `outOfRange` 전부를 넣으면 안 된다. 오늘 날짜도 같은 코드라
 * 기기 시계가 빠르면 자정 직후 주 첫날이 영구 `outOfRange` 로 적히고, 그 앞에는 전 주의 관측이 있다.
 *
 * `bosses` 가 없는 옛 관측도 첫 관측으로 센다. 그 날에 조회가 됐다는 사실은 같다.
 */
function unobservableDaysOf(kindByDate: ReadonlyMap<string, string>): Set<string> {
  let earliestObserved: string | null = null
  for (const [dateKey, kind] of kindByDate) {
    if (kind === 'observed' && (earliestObserved === null || dateKey < earliestObserved)) {
      earliestObserved = dateKey
    }
  }
  const days = new Set<string>()
  if (earliestObserved === null) {
    return days
  }
  for (const [dateKey, kind] of kindByDate) {
    if (kind === 'outOfRange' && dateKey < earliestObserved) {
      days.add(dateKey)
    }
  }
  return days
}

const EMPTY_OBSERVED: ReadonlyMap<string, ReadonlySet<string>> = new Map()
const EMPTY_DAYS: ReadonlySet<string> = new Set()

/** 기록 하나의 날짜 판정. 기간의 날짜들과 보스 키를 그 기록에서 뽑아 순수 함수에 넘긴다. */
function resolveFor(
  record: UndatedBossProfitRecord,
  observed: ReadonlyMap<string, ReadonlySet<string>>,
  unobservableDays: ReadonlySet<string>,
  todayDateKey: string,
  floorDateKey: string,
): string | null {
  return resolveDefeatedOn({
    periodDays: getPeriodDateKeys(record.cycle, record.periodKey),
    observed,
    unobservableDays,
    todayDateKey,
    bossKey: bossCompletionKey(record.bossKey, record.difficulty),
    queryFloorDateKey: floorDateKey,
    fallbackToEarliestQueryable: true,
  })
}

/** 이 기록들이 걸쳐 있는 기간들. 조회할 날짜를 그 기간에서만 뽑는다. */
function periodsOf(records: readonly UndatedBossProfitRecord[]): ResolvablePeriod[] {
  const seen = new Map<string, ResolvablePeriod>()
  for (const record of records) {
    seen.set(`${record.cycle}:${record.periodKey}`, {
      cycle: record.cycle,
      periodKey: record.periodKey,
    })
  }
  return [...seen.values()]
}

/** 도는 회차와 그 회차가 후보를 읽기 전의 보스 기록 판. 합류한 쪽이 그 뒤에 기록이 생겼는지 이 판으로 안다. */
let inFlight: { promise: Promise<number>; recordsRevision: number } | null = null

/**
 * 아직 날짜를 모르는 보스 기록을 캐내 `defeated_date` 을 채우는 회차. 채운 건수를 돌려준다. 0 이면
 * 화면이 다시 읽을 이유가 없다.
 *
 * 한 번도 API 를 안 부르는 길이 넷이다. 캐릭터가 없다 · 캘 수 있는 기간에 미확정 기록이 없다 ·
 * 가진 관측만으로 다 풀렸다 · 키가 없다. 정상 상태(전부 캐 놓은 뒤)가 그 둘째라, 화면을 오갈
 * 때마다 호출이 나가지 않는다.
 *
 * 키가 없어도 채울 수 있는 것은 채운다. 소거법과 리셋 당일은 조회가 필요 없다.
 */
export async function resolveDefeatDates(ocids: readonly string[], now: Date): Promise<number> {
  // 스케줄 회차와 창 회차가 같은 순간에 부를 수 있다. 원장은 차례로 부를 때만 겹침을 막으므로, 동시에 도는
  // 것은 여기서 하나로 접는다. 아니면 같은 날짜가 두 번 나간다.
  //
  // 합류한 뒤 그 회차가 후보를 읽은 때보다 기록 판이 올랐으면 한 번 더 돈다. 창 회차가 후보를 읽은 뒤에 자동 기록이
  // 오늘 기록을 쓰면 그 기록은 그 회차의 후보에 없어, 그대로 돌아가면 오늘 결정석에 날짜가 안 붙는다.
  if (inFlight !== null) {
    const joined = inFlight
    const dated = await joined.promise
    if (getBossProfitRecordsRevision() === joined.recordsRevision) return dated
    return dated + (await resolveDefeatDates(ocids, now))
  }
  const started = {
    promise: runResolveDefeatDates(ocids, now).finally(() => {
      inFlight = null
    }),
    recordsRevision: getBossProfitRecordsRevision(),
  }
  inFlight = started
  return started.promise
}

async function runResolveDefeatDates(ocids: readonly string[], now: Date): Promise<number> {
  if (ocids.length === 0) {
    return 0
  }

  const floorDateKey = schedulerFloorDateKey(now, await getDataStartDate().catch(() => null))
  const ceilingDateKey = getMaxQueryableDate(now)
  const todayDateKey = getCurrentKstDateKey(now)

  const periods = resolvablePeriods(now, floorDateKey)
  const candidates = await withSqliteFallback(
    getUndatedBossProfitRecords(
      [...ocids],
      periods.map((period) => period.periodKey),
    ),
    [],
  )
  if (candidates.length === 0) {
    return 0
  }

  const byOcid = new Map<string, UndatedBossProfitRecord[]>()
  for (const candidate of candidates) {
    const bucket = byOcid.get(candidate.ocid)
    if (bucket === undefined) byOcid.set(candidate.ocid, [candidate])
    else bucket.push(candidate)
  }

  /**
   * 키는 조회할 때만 필요하다. 여기서 막지 않는다.
   *
   * 소거법과 리셋 당일은 관측이 하나도 없어도 답이 나온다. 키 검사를 함수 맨 앞에 두면 조회할
   * 것이 없는 건까지 0 으로 나가고, 키를 지운 기기에서는 오늘 잡은 보스가 영영 캘린더에 안 찍힌다.
   *
   * 캐릭터마다 그 캐릭터가 속한 넥슨 계정의 자격으로 부른다. 스케줄러는 그 계정의 자격으로만 받을 수 있다.
   */
  const credentials = await credentialsOfOcids([...byOcid.keys()])

  // 여기서부터 스케줄러를 부른다. 결산 여부도 함께 묻는다(안 기다린다). 미확정 기록이 없어 위에서
  // 돌아가는 길은 조회가 0회라 그 재진입을 이 요청으로 유료로 만들지 않는다.
  const callable = [...credentials.values()].some((credential) => credential !== null)
  if (callable) void refreshSettlement()
  // 결산 중이면 어제를 묻지 않는다. 원장에 안 남아 결산이 끝난 뒤의 회차가 캔다.
  const settlingYesterday = callable ? await settlingYesterdayOf(now) : null

  // 조회는 캐릭터끼리 나란히, **쓰기는 뒤에서 차례로**. 단일 공유 커넥션이라 동시에 쓰면 트랜잭션이
  // 겹쳐 던진다(`auto-record.ts` 가 같은 이유로 순차다).
  const knownByOcid = await Promise.all(
    [...byOcid.entries()].map(async ([ocid, records]) => {
      const ledger = await getScheduleProbeLedger(ocid, now)
      if (ledger.unavailable) {
        return [ocid, { observed: EMPTY_OBSERVED, unobservable: EMPTY_DAYS }] as const
      }

      const observed = new Map<string, ReadonlySet<string>>()
      const kindByDate = new Map<string, string>()
      for (const [dateKey, record] of Object.entries(ledger.dates)) {
        kindByDate.set(dateKey, record.kind)
        if (record.kind === 'observed' && record.bosses !== undefined) {
          observed.set(dateKey, new Set(record.bosses))
        }
      }
      let unobservable = unobservableDaysOf(kindByDate)

      // **가진 것으로 먼저 풀어 본다.** 원장이 이미 답을 들고 있으면(다른 경로가 훑어 둔 날짜들)
      // 호출이 0회다. 그러지 않으면 **이미 아는 것** 을 확인하려고 그 주를 다시 훑게 된다.
      const unresolved = records.filter(
        (record) => resolveFor(record, observed, unobservable, todayDateKey, floorDateKey) === null,
      )
      // 키가 없으면 **부를 수가 없다**. 가진 것으로 푼 만큼만 채우고 나머지는 NULL 로 둔다.
      const credential = credentials.get(ocid) ?? null
      if (unresolved.length > 0 && credential !== null) {
        const days = missingDays(ledger.dates, periodsOf(unresolved), floorDateKey, ceilingDateKey).filter(
          (day) => day !== settlingYesterday,
        )
        const probed = await probeDays(credential, ocid, days)
        for (const [dateKey, keys] of probed.observed) {
          observed.set(dateKey, keys)
          kindByDate.set(dateKey, 'observed')
        }
        for (const dateKey of probed.outOfRange) {
          kindByDate.set(dateKey, 'outOfRange')
        }
        unobservable = unobservableDaysOf(kindByDate)
      }
      return [ocid, { observed, unobservable }] as const
    }),
  )
  const knownFor = new Map(knownByOcid)

  let dated = 0
  // 첫 수집은 백 건 넘게 적는다. 판 알림은 반복이 끝날 때 한 번이다. 위의 조회는 안 묶는다.
  await batchRecordWrites(async () => {
    for (const candidate of candidates) {
      const known = knownFor.get(candidate.ocid)
      const defeatedOn = resolveFor(
        candidate,
        known?.observed ?? EMPTY_OBSERVED,
        known?.unobservable ?? EMPTY_DAYS,
        todayDateKey,
        floorDateKey,
      )
      if (defeatedOn === null) continue

      await withSqliteFallback(setBossProfitDefeatedOn(candidate, defeatedOn), undefined)
      dated += 1
    }
  })
  return dated
}

/**
 * 기록 시작일을 앞당긴 뒤, 옛 시작 주 목요일로 적힌 자동 기록의 처치일을 비워 다시 캐게 하는 함수. 비운 기록은 다음 처치 날짜 찾기가 캔다.
 *
 * 그 목요일은 옛 하한이라 그 앞에 잡은 그 달의 월간 보스도 그 날로 적혔다. 처치 날짜 찾기는 틀린 날짜를 만들지 않아, 실제로 그날 잡은
 * 기록은 같은 날로 다시 적힌다. 앞당긴 하한이 옛 목요일보다 이를 때만 한다. 같으면 다시 캐도 같은 날이 나온다.
 *
 * @param previousStartDateKey 옛 기록 시작일
 * @param nextStartDateKey 새 기록 시작일
 * @param session 시작일의 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 비워 시작일과 함께 남음
 */
export async function redigDefeatDatesAfterEarlierStart(
  previousStartDateKey: string,
  nextStartDateKey: string,
  now: Date,
  session?: SaveSession,
): Promise<void> {
  const previousFloor = schedulerFloorDateKey(now, previousStartDateKey)
  if (previousFloor !== resetWeekStartOf(previousStartDateKey)) return
  if (schedulerFloorDateKey(now, nextStartDateKey) >= previousFloor) return
  await clearAutoBossProfitDefeatDatesOn(previousFloor, session)
}
