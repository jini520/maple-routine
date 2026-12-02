// 남은 스케줄의 캐릭터 차례. 앱 위젯과 웹 위젯이 같은 함수로 세워 같은 캐릭터가 같은 자리에 선다.
import { cycleChecklistOf, orderScheduleRows, type OrderableScheduleRow } from '../order'
import type { ScheduleChecklist } from '../remaining-schedule'

function row(name: string, overrides: Partial<OrderableScheduleRow> = {}): OrderableScheduleRow & { name: string } {
  return { name, dailyNames: [], weeklyNames: [], weeklyBosses: [], monthlyBosses: [], syncIssue: null, ...overrides }
}

const BOSS = { bossKey: 'lotus', name: '스우', difficulty: 'normal' as const }

describe('orderScheduleRows', () => {
  it('그 탭에 남은 수가 많은 순이고, 같으면 받은 차례다', () => {
    const rows = [row('a', { dailyNames: ['d'] }), row('b', { weeklyNames: ['w'], weeklyBosses: [BOSS] }), row('c', { dailyNames: ['d'] })]

    expect(orderScheduleRows(rows, 'daily').map((item) => item.name)).toEqual(['a', 'c', 'b'])
    expect(orderScheduleRows(rows, 'weekly').map((item) => item.name)).toEqual(['b', 'a', 'c'])
  })

  // 실패한 캐릭터는 남은 수를 모른다. 수로 견주면 모르는 값이 가장 밀린 캐릭터 자리를 차지한다.
  it('실패한 캐릭터는 남은 수와 상관없이 맨 뒤다', () => {
    const rows = [row('a', { syncIssue: 'failed', monthlyBosses: [BOSS, BOSS] }), row('b'), row('c', { monthlyBosses: [BOSS] })]

    expect(orderScheduleRows(rows, 'monthly').map((item) => item.name)).toEqual(['c', 'b', 'a'])
  })
})

describe('cycleChecklistOf', () => {
  const checklist: ScheduleChecklist = {
    daily: [
      { contentKey: 'a', name: '가', done: true, score: null },
      { contentKey: 'b', name: '나', done: false, score: null },
    ],
    weekly: [],
    weeklyBosses: [{ ...BOSS, done: false }],
    monthlyBosses: [{ ...BOSS, bossKey: 'black_mage', name: '검은 마법사', done: true }],
  }

  // 일일 탭에 보스 묶음을, 월간 탭에 퀘스트 묶음을 그리면 그 탭에 없는 일이 `0/0` 으로 선다.
  it('탭에 없는 묶음과 하나도 없는 묶음은 그리지 않는다', () => {
    expect(cycleChecklistOf(checklist, 'daily').bosses).toBeNull()
    expect(cycleChecklistOf(checklist, 'weekly').quests).toBeNull()
    expect(cycleChecklistOf(checklist, 'monthly').quests).toBeNull()
  })

  it('묶음마다 남은 것과 끝낸 것을 가르고, 탭에 남은 수를 센다', () => {
    const daily = cycleChecklistOf(checklist, 'daily')
    expect(daily.quests?.remaining.map((quest) => quest.name)).toEqual(['나'])
    expect(daily.quests?.done.map((quest) => quest.name)).toEqual(['가'])
    expect(daily.remainingCount).toBe(1)
    expect(cycleChecklistOf(checklist, 'monthly').remainingCount).toBe(0)
  })
})
