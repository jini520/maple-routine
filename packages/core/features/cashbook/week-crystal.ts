/**
 * 한 캐릭터의 그 주 결정석 몫. `주간 보스 수입 이전` 시트의 체크 박스가 금액 칸에 채운다.
 *
 * @see docs/features/cashbook.md 의 `입력`
 */
import { isMonthlyRowInWeek, monthsOfWeek } from '../../lib/boss/monthly-boss-week'
import { resetWeekStartOf } from '../../lib/calendar'
import { getBossProfitRecords, getWeeklyPeriodKeysWithRecords } from '../../storage/boss-profit'
import { getStartWeekKey } from '../../storage/data-start-date'
import { receivePeriodRecords } from '../boss-profit/receive-period'

/**
 * 보스 수익 주간 탭에서 그 캐릭터 카드의 결정석 몫과 같은 값을 내는 함수. 그 주에 선 월간 보스의 몫도 들고 드롭은 들지 않는다.
 *
 * @param dateKey 시트에서 고른 날짜. 그 날이 든 주(목요일부터 수요일까지)를 센다
 * @param onWait 그 주의 기록을 서버에서 받아야 할 때만 받기 전에 부른다
 * @returns 받지 못하면 던진다. 기기의 기록만 세면 처치한 주가 0 메소가 된다
 * @example const meso = await loadWeekCrystalMeso(senderOcid, dateKey, new Date())
 */
export async function loadWeekCrystalMeso(ocid: string, dateKey: string, now: Date, onWait?: () => void): Promise<number> {
  const weekKey = resetWeekStartOf(dateKey)
  if (!(await receivePeriodRecords(weekKey, onWait))) throw new Error('그 주의 기록을 받지 못했다')
  const monthKeys = monthsOfWeek(weekKey)
  // 보스 수익 주간 탭과 같은 값이어야 해서, 그 탭처럼 시작 주 목요일 앞에 잡은 월간 보스를 그 목요일의 주에 세운다.
  const startWeekKey = await getStartWeekKey().catch(() => null)
  const [records, weekLists] = await Promise.all([
    getBossProfitRecords([ocid], [weekKey, ...monthKeys], startWeekKey),
    Promise.all(monthKeys.map((monthKey) => getWeeklyPeriodKeysWithRecords([ocid], monthKey, startWeekKey))),
  ])
  const weeksWithRecords = weekLists.flat()
  return records
    .filter((record) =>
      record.cycle === 'weekly'
        ? record.periodKey === weekKey
        : isMonthlyRowInWeek({
            weeklyPeriodKey: weekKey,
            monthlyPeriodKey: record.periodKey,
            isComplete: true,
            defeatedOn: record.defeatedOn ?? null,
            now,
            weeksWithRecords,
          }),
    )
    .reduce((sum, record) => sum + record.payoutMeso, 0)
}
