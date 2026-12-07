// 남은 스케줄의 캐릭터 차례. 앱 위젯과 웹 위젯이 같은 함수로 세워 같은 캐릭터가 같은 자리에 선다.
import { cycleChecklistOf, orderScheduleRows, type OrderableScheduleRow } from '../order'
import type { ScheduleChecklist } from '../remaining-schedule'

/** 주간 보스 남은 수를 따로 주지 않으면 이름 수다. 한도로 자르는 경우만 따로 준다. */
function row(name: string, overrides: Partial<OrderableScheduleRow> = {}): OrderableScheduleRow & { name: string } {
  const weeklyBosses = overrides.weeklyBosses ?? []
  return {
    name,
    dailyNames: [],
    weeklyNames: [],
    weeklyBosses,
    weeklyBossRemainingCount: weeklyBosses.length,
    monthlyBosses: [],
    syncIssue: null,
    ...overrides,
  }
}

const BOSS = { bossKey: 'lotus', name: '스우', difficulty: 'normal' as const }

describe('orderScheduleRows', () => {
  it('그 탭에 남은 수가 많은 순이고, 같으면 받은 차례다', () => {
    const rows = [row('a', { dailyNames: ['d'] }), row('b', { weeklyNames: ['w'], weeklyBosses: [BOSS] }), row('c', { dailyNames: ['d'] })]

    expect(orderScheduleRows(rows, 'daily').map((item) => item.name)).toEqual(['a', 'c', 'b'])
    expect(orderScheduleRows(rows, 'weekly').map((item) => item.name)).toEqual(['b', 'a', 'c'])
  })

  // 실패한 캐릭터는 남은 수를 모른다. 수로 견주면 모르는 값이 가장 밀린 캐릭터 자리를 차지한다.
  // 접은 행의 `보스 n` 이 자른 수라 차례도 그 수로 선다. 이름 수로 세우면 `보스 11` 이 `보스 12` 보다 앞에 선다.
  it('주간 탭은 주간 한도로 자른 보스 남은 수로 센다', () => {
    const rows = [row('a', { weeklyBosses: [BOSS, BOSS, BOSS], weeklyBossRemainingCount: 1 }), row('b', { weeklyBosses: [BOSS, BOSS] })]

    expect(orderScheduleRows(rows, 'weekly').map((item) => item.name)).toEqual(['b', 'a'])
  })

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
    weeklyBossTally: { remaining: 1, total: 1 },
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

// 주간 보스 묶음만 보스 스케줄러의 `weeklyBossTally` 가 주간 한도로 자른 수를 쓴다. 이름은 안 잡은 후보를 모두 둔다.
describe('cycleChecklistOf: 주간 보스 묶음의 수', () => {
  const candidates = Array.from({ length: 12 }, (_, index) => ({ ...BOSS, bossKey: `boss-${index}`, done: false }))
  const offList = { ...BOSS, bossKey: 'damien', name: '데미안', done: true }

  it('남은 수와 전체는 체크리스트의 주간 보스 수이고, 남은 것과 끝낸 것은 이름 그대로다', () => {
    const checklist: ScheduleChecklist = {
      daily: [],
      weekly: [],
      weeklyBosses: [...candidates, offList],
      weeklyBossTally: { remaining: 11, total: 12 },
      monthlyBosses: [],
    }

    const bosses = cycleChecklistOf(checklist, 'weekly').bosses

    expect(bosses?.remainingCount).toBe(11)
    expect(bosses?.total).toBe(12)
    expect(bosses?.remaining).toHaveLength(12)
    expect(bosses?.done.map((item) => item.bossKey)).toEqual(['damien'])
    expect(cycleChecklistOf(checklist, 'weekly').remainingCount).toBe(11)
  })

  // 수동 모드에서 추적한 보스가 모두 마감이면 체크리스트에 보스가 하나도 없다. 묶음을 걷으면 보스를 추적하지 않는 캐릭터처럼 읽힌다.
  it('주간 보스가 모두 마감이라 이름이 없어도 수가 있으면 다 끝낸 묶음으로 선다', () => {
    const checklist: ScheduleChecklist = { daily: [], weekly: [], weeklyBosses: [], weeklyBossTally: { remaining: 0, total: 3 }, monthlyBosses: [] }

    expect(cycleChecklistOf(checklist, 'weekly').bosses).toEqual({ total: 3, remainingCount: 0, remaining: [], done: [] })
  })
})
