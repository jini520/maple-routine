/**
 * 기간 네비게이션이 기대는 물음. **이전·다음 기간이 어디인가**와 **더 뒤로 갈 수 있나**.
 *
 * 넥슨 조회는 여기 없다. 창 동기화(`features/schedule-window`)가 진입할 때 창 안 기간을 다 채운다.
 *
 * 서버의 기록을 일부만 받은 기기는 받지 않은 기간을 서버의 요약(`server-sync/record-summary.ts`)에서 찾는다. 요약을 모르면 바로 옆
 * 기간이다. 가지 못하게 막으면 지난 기록을 여는 방법이 없다.
 */

import { getAdjacentPeriodKey, getCurrentBossProfitPeriod } from '../../lib/boss/boss-profit-period'
import { periodKeyOfCode } from '../../lib/boss/period-code'
import { resetWeekStartOf } from '../../lib/calendar'
import { isDateReceived, weeksOfPeriod } from '../../lib/record-scope'
import type { SyncSummary } from '../../server/sync'
import { findAdjacentPeriodKeyWithRecords, getMonthlyDefeatDates } from '../../storage/boss-profit'
import { getStartWeekKey } from '../../storage/data-start-date'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import type { BossCycle } from '../../types'
import { loadHiddenMapleIds } from '../maple-id/inactive'
import { nexonIdHashOf } from '../server-sync/push-records'
import { askRecordSummary, cachedRecordSummary } from '../server-sync/record-summary'
import { withSqliteFallback } from './sqlite-guards'

/** 서버의 요약을 보는 방법. `ask` 는 받아 둔 것이 없으면 서버를 기다리고, `cached` 는 받아 둔 것만 본다. */
export type SummarySource = 'ask' | 'cached'

/**
 * 이전 기간. **기록이 있는 가장 가까운 기간**이고 없으면 `null`(안 움직인다).
 *
 * 한 칸씩 걸으면 오래 쉬었다 돌아온 사용자가 예전 기록에 닿는 데 수십 번이 든다. 그 사이는
 * 전부 조회 불가라 같은 화면이다.
 *
 * **조회 가능성을 안 본다.** 창 안의 0건도 건너뛴다(사용자 선택). 찾는 것은 기록이지 0 이 아니다.
 * 대가로 조회해서 0건을 확인한 주를 화살표로는 못 본다. 월간 탭의 주차 소계 행에는 남는다.
 *
 * 스케줄러 하한(`MIN_SCHEDULER_DATE`)도 안 본다. **기록이 있다는 것이 곧 보여줄 수 있다는 뜻**
 * 이고, 그 아래에는 애초에 기록이 안 생긴다. 시작 주 목요일 앞의 기간은 숨긴 기록만 있어 건너뛴다.
 */
export async function resolvePreviousPeriodKey(
  tab: BossCycle,
  periodKey: string,
  ocids: string[],
  source: SummarySource = 'ask',
): Promise<string | null> {
  const startWeekKey = await readStartWeekKey()
  const unreceived = await unreceivedPeriodKeys(tab, startWeekKey, source)
  if (unreceived === null) {
    const beside = getAdjacentPeriodKey(tab, periodKey, 'prev')
    return isShownPeriod(beside, startWeekKey) ? beside : null
  }
  const [byRecords, byMonthlyKill] = await Promise.all([
    withSqliteFallback(findAdjacentPeriodKeyWithRecords(ocids, tab, periodKey, 'prev', startWeekKey), null),
    monthlyKillWeeks(tab, ocids, startWeekKey),
  ])
  const earlier = [...byMonthlyKill, ...unreceived].filter((key) => key < periodKey)
  if (byRecords !== null) earlier.push(byRecords)
  return earlier.sort().at(-1) ?? null
}

/**
 * 서버에 기록이 있고 이 기기는 받지 않은 기간. 주간 탭이면 월간 처치가 선 주도 든다. 전부 받은 기기면 빈 목록이고, 요약을 모르면
 * `null` 이다.
 *
 * 받은 주의 기간은 뺀다. 이 기기가 지웠는데 아직 올리지 않은 기록이 요약에는 남아 있다.
 */
async function unreceivedPeriodKeys(
  tab: BossCycle,
  startWeekKey: string | null,
  source: SummarySource,
): Promise<string[] | null> {
  const scope = await getServerSyncScope().catch(() => null)
  if (scope === null) return []
  const summary: SyncSummary | null = source === 'ask' ? await askRecordSummary() : cachedRecordSummary()
  if (summary === null) return null

  // 서버는 이 기기가 어느 메이플 ID 의 기록을 숨기는지 모른다.
  const hidden = new Set([...(await loadHiddenMapleIds()).mapleIds].map(nexonIdHashOf))
  const keys = Object.entries(summary.periods)
    .filter(([mapleIdHash]) => !hidden.has(mapleIdHash))
    .flatMap(([, { codes, monthlyClearedDates }]) => [
      ...codes.flatMap((code) => periodKeyOfCode(code) ?? []),
      ...(tab === 'weekly' ? monthlyClearedDates.map(resetWeekStartOf) : []),
    ])
    .filter((key) => isShownPeriod(key, startWeekKey) && weeksOfPeriod(key).some((week) => !isDateReceived(scope, week)))
  return tab === 'weekly' ? keys.filter((key) => key.length > 'YYYY-MM'.length) : keys.map((key) => key.slice(0, 'YYYY-MM'.length))
}

/** 시작 주 목요일 앞의 기간인지 본다. 월간은 그 목요일이 든 달부터 보인다. */
function isShownPeriod(periodKey: string, startWeekKey: string | null): boolean {
  return startWeekKey === null || periodKey >= startWeekKey.slice(0, periodKey.length)
}

/**
 * 월간 처치가 선 주들(주간 탭에서만). **그 주에 주간 기록이 없어도 열려야 한다.**
 *
 * 월간 기록의 `period_key` 는 달이라 주간 키 비교에 안 걸린다. 달 경계 주가 특히 그렇다 - 9/1
 * 에 잡은 9월 보스는 8/27 주에 서는데, 그 주에 주간 처치가 없으면 화살표가 안 열려 그 금액에
 * 닿을 길이 사라진다.
 *
 * 날짜를 모르는 기록은 안 본다. 그쪽은 `resolveUndatedWeek` 이 **기록이 있는 주차**만 고르므로
 * 이미 열리는 자리에 선다.
 */
async function monthlyKillWeeks(tab: BossCycle, ocids: string[], startWeekKey: string | null): Promise<string[]> {
  if (tab !== 'weekly') {
    return []
  }
  const dates = await withSqliteFallback(getMonthlyDefeatDates(ocids, startWeekKey), [])
  return dates.map(resetWeekStartOf)
}

/** 시작 주 목요일. 못 읽으면 숨기지 않는다. */
function readStartWeekKey(): Promise<string | null> {
  return getStartWeekKey().catch(() => null)
}

/**
 * 다음 기간. **기록이 있는 가장 가까운 기간**이고, 앞에 없으면 **지금 기간**이다.
 *
 * 지금은 기록이 없어도 갈 수 있어야 하는 자리다. 이번 주에 아직 안 잡았다고 돌아올 길이
 * 막히면 안 된다. 이미 지금 기간이면 `null` 이다(그보다 뒤는 미래다).
 */
export async function resolveNextPeriodKey(
  tab: BossCycle,
  periodKey: string,
  ocids: string[],
  now: Date,
  source: SummarySource = 'ask',
): Promise<string | null> {
  const current = getCurrentBossProfitPeriod(tab, now).periodKey
  if (periodKey >= current) {
    return null
  }
  const startWeekKey = await readStartWeekKey()
  const unreceived = await unreceivedPeriodKeys(tab, startWeekKey, source)
  if (unreceived === null) return getAdjacentPeriodKey(tab, periodKey, 'next')
  const [byRecords, byMonthlyKill] = await Promise.all([
    withSqliteFallback(findAdjacentPeriodKeyWithRecords(ocids, tab, periodKey, 'next', startWeekKey), null),
    monthlyKillWeeks(tab, ocids, startWeekKey),
  ])
  const later = [...byMonthlyKill, ...unreceived].filter((key) => key > periodKey)
  if (byRecords !== null) later.push(byRecords)
  const found = later.sort()[0]
  // 찾은 것이 지금보다 뒤일 수는 없지만, 값이 그렇게 오더라도 지금에서 멈춘다.
  return found === undefined || found > current ? current : found
}

/**
 * 이전 화살표가 사는가. `resolvePreviousPeriodKey` 와 **같은 판정**이라 눌렀는데 안 움직이는
 * 일이 없다. 서버를 기다리지 않아, 일부만 받은 기기가 요약을 받기 전에는 살아 있다. today 도 이 판정이 든 스냅샷을 그린다.
 */
export async function canReachPreviousPeriod(
  tab: BossCycle,
  periodKey: string,
  ocids: string[],
): Promise<boolean> {
  return (await resolvePreviousPeriodKey(tab, periodKey, ocids, 'cached')) !== null
}
