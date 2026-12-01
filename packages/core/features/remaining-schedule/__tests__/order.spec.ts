// 남은 스케줄의 캐릭터 차례. 앱 위젯과 웹 위젯이 같은 함수로 세워 같은 캐릭터가 같은 자리에 선다.
import { orderScheduleRows, type OrderableScheduleRow } from '../order'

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
