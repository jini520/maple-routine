/**
 * 남은 스케줄의 캐릭터 차례와 탭마다의 체크리스트. 앱 today 위젯과 웹 today 위젯이 탭을 바꿀 때마다 이 함수로 다시 세운다.
 */
import type { ChecklistBoss, ChecklistQuest, RemainingBossView, ScheduleChecklist } from './remaining-schedule'

/** 남은 스케줄의 탭 */
export type ScheduleCycle = 'daily' | 'weekly' | 'monthly'

/** 한 캐릭터의 남은 것 넷과 주간 한도로 자른 주간 보스 수 */
export interface RemainingLists {
  readonly dailyNames: readonly string[]
  readonly weeklyNames: readonly string[]
  readonly weeklyBosses: readonly RemainingBossView[]
  /** 이번 주에 더 잡을 수 있는 주간 보스 수. 이름(`weeklyBosses`)은 후보를 모두 두어 이보다 많을 수 있다 */
  readonly weeklyBossRemainingCount: number
  readonly monthlyBosses: readonly RemainingBossView[]
}

/** 차례를 세울 수 있는 한 줄. 남은 것과 캐릭터 단위 실패만 본다 */
export interface OrderableScheduleRow extends RemainingLists {
  readonly syncIssue: 'unavailable' | 'failed' | null
}

/** 한 탭에 남은 퀘스트 이름과 보스. 일일은 보스가 없고, 월간은 퀘스트가 없다 */
function cycleRemainingOf(
  row: RemainingLists,
  cycle: ScheduleCycle,
): { readonly quests: readonly string[]; readonly bosses: readonly RemainingBossView[] } {
  if (cycle === 'daily') return { quests: row.dailyNames, bosses: [] }
  if (cycle === 'weekly') return { quests: row.weeklyNames, bosses: row.weeklyBosses }
  return { quests: [], bosses: row.monthlyBosses }
}

/** 그 탭에 남은 수. 주간 보스는 이름 수가 아니라 주간 한도로 자른 수라 접은 행의 `보스 n` 과 같다 */
function remainingCount(row: RemainingLists, cycle: ScheduleCycle): number {
  const items = cycleRemainingOf(row, cycle)
  const bosses = cycle === 'weekly' ? row.weeklyBossRemainingCount : items.bosses.length
  return items.quests.length + bosses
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

/** 체크리스트 묶음 하나. 남은 것과 끝낸 것을 갈라 둔다 */
export interface ChecklistSection<T> {
  readonly total: number
  /** 묶음 머리의 남은 수. 주간 보스만 주간 한도로 잘라 `remaining` 의 길이보다 작을 수 있다 */
  readonly remainingCount: number
  readonly remaining: readonly T[]
  readonly done: readonly T[]
}

/** 한 탭의 체크리스트. 그 탭에 없는 묶음(일일의 보스 · 월간의 퀘스트)과 하나도 없는 묶음은 `null` 이다 */
export interface CycleChecklist {
  readonly quests: ChecklistSection<ChecklistQuest> | null
  readonly bosses: ChecklistSection<ChecklistBoss> | null
  /** 그 탭에 남은 수. 0 이면 그 탭을 모두 끝낸 것이다 */
  readonly remainingCount: number
}

function sectionOf<T extends { readonly done: boolean }>(items: readonly T[]): ChecklistSection<T> | null {
  if (items.length === 0) return null
  const remaining = items.filter((item) => !item.done)
  return { total: items.length, remainingCount: remaining.length, remaining, done: items.filter((item) => item.done) }
}

/**
 * 주간 보스 묶음. 수는 `weeklyBossTally` 가 주간 한도로 자른 것이고 이름은 체크리스트 그대로다.
 *
 * 모두 마감이면 이름이 하나도 없어도 수가 남는다. 그때 묶음을 걷으면 보스를 추적하지 않는 캐릭터처럼 읽혀 다 끝낸 묶음으로 세운다.
 */
function weeklyBossSectionOf(checklist: ScheduleChecklist): ChecklistSection<ChecklistBoss> | null {
  const { remaining, total } = checklist.weeklyBossTally
  if (total === 0) return null
  return {
    total,
    remainingCount: remaining,
    remaining: checklist.weeklyBosses.filter((boss) => !boss.done),
    done: checklist.weeklyBosses.filter((boss) => boss.done),
  }
}

/**
 * 한 탭의 체크리스트. 앱과 웹 today 의 남은 스케줄이 이것으로 남은 수와 끝낸 것까지 그린다. 탭과 묶음의 짝은 `cycleRemainingOf` 와 같다.
 *
 * @param checklist 캐릭터 하나의 체크리스트
 * @param cycle 지금 고른 탭
 */
export function cycleChecklistOf(checklist: ScheduleChecklist, cycle: ScheduleCycle): CycleChecklist {
  const quests = sectionOf(cycle === 'daily' ? checklist.daily : cycle === 'weekly' ? checklist.weekly : [])
  const bosses = cycle === 'weekly' ? weeklyBossSectionOf(checklist) : sectionOf(cycle === 'monthly' ? checklist.monthlyBosses : [])
  return { quests, bosses, remainingCount: (quests?.remainingCount ?? 0) + (bosses?.remainingCount ?? 0) }
}
