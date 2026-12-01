/**
 * 남은 스케줄의 캐릭터 차례. 앱 today 위젯과 웹 today 위젯이 탭을 바꿀 때마다 이 함수로 다시 세운다.
 */
import type { RemainingBossView } from './remaining-schedule'

/** 남은 스케줄의 탭 */
export type ScheduleCycle = 'daily' | 'weekly' | 'monthly'

/** 한 캐릭터의 남은 것 넷 */
export interface RemainingLists {
  readonly dailyNames: readonly string[]
  readonly weeklyNames: readonly string[]
  readonly weeklyBosses: readonly RemainingBossView[]
  readonly monthlyBosses: readonly RemainingBossView[]
}

/** 차례를 세울 수 있는 한 줄. 남은 것과 캐릭터 단위 실패만 본다 */
export interface OrderableScheduleRow extends RemainingLists {
  readonly syncIssue: 'unavailable' | 'failed' | null
}

/** 한 탭에 남은 퀘스트 이름과 보스. 일일은 보스가 없고, 월간은 퀘스트가 없다 */
export function cycleRemainingOf(
  row: RemainingLists,
  cycle: ScheduleCycle,
): { readonly quests: readonly string[]; readonly bosses: readonly RemainingBossView[] } {
  if (cycle === 'daily') return { quests: row.dailyNames, bosses: [] }
  if (cycle === 'weekly') return { quests: row.weeklyNames, bosses: row.weeklyBosses }
  return { quests: [], bosses: row.monthlyBosses }
}

function remainingCount(row: RemainingLists, cycle: ScheduleCycle): number {
  const items = cycleRemainingOf(row, cycle)
  return items.quests.length + items.bosses.length
}

/**
 * 그 탭의 차례. 실패는 맨 뒤 · 남은 수가 많은 순 · 같으면 받은 차례(캐릭터 관리 순서)다.
 *
 * 실패한 캐릭터는 남은 수를 모르는 것이라 수로 견주지 않는다. 위로 올리면 가장 밀린 캐릭터 자리를 모르는 값이 차지한다.
 * 인덱스를 얹어 정렬하는 것은 정렬의 안정성에 기대지 않기 위해서다.
 *
 * @param rows 캐릭터 관리 순서의 목록
 * @param cycle 지금 고른 탭
 */
export function orderScheduleRows<T extends OrderableScheduleRow>(rows: readonly T[], cycle: ScheduleCycle): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aIssue = a.row.syncIssue !== null
      const bIssue = b.row.syncIssue !== null
      if (aIssue !== bIssue) return aIssue ? 1 : -1
      const countA = remainingCount(a.row, cycle)
      const countB = remainingCount(b.row, cycle)
      if (countA !== countB) return countB - countA
      return a.index - b.index
    })
    .map((entry) => entry.row)
}
