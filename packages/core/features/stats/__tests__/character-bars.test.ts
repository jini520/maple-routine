// 캐릭터별 카드의 막대와 단상. 앱 카드와 웹 카드가 같은 함수로 그리므로 같은 기간에 같은 캐릭터가 같은 길이 · 같은 자리에 선다.
import type { CharacterTotals } from '../aggregate'
import { characterBarsOf } from '../character-bars'

function row(key: string, incomeMeso: number, expenseMeso: number, accountId?: string): CharacterTotals {
  return { key, ocid: accountId === undefined ? key : null, ...(accountId === undefined ? {} : { accountId }), name: key, incomeMeso, expenseMeso, netMeso: incomeMeso - expenseMeso }
}

const ROWS = [row('a', 300, 100), row('b', 0, 100), row('c', 50, 0), row('d', 0, 0), row('id', 400, 0, 'maple')]

describe('characterBarsOf', () => {
  it('값이 0 인 캐릭터는 빼고 큰 순서로 세운다', () => {
    expect(characterBarsOf(ROWS, '순수익').bars.map((bar) => bar.row.key)).toEqual(['id', 'a', 'c', 'b'])
    expect(characterBarsOf(ROWS, '지출').bars.map((bar) => bar.row.key)).toEqual(['a', 'b'])
  })

  // 순수익은 양 · 음을 한 축에 놓는다. 0 축은 가장 큰 음수 몫만큼 오른쪽에 서고, 음수 막대는 0 축에서 왼쪽으로 뻗는다.
  it('순수익의 0 축은 음수 몫만큼 오른쪽이고 음수 막대는 0 축에서 끝난다', () => {
    const { bars, zero } = characterBarsOf(ROWS, '순수익')
    expect(zero).toBeCloseTo(20)
    const negative = bars.find((bar) => bar.row.key === 'b')!
    expect(negative.positive).toBe(false)
    expect(negative.left + negative.width).toBeCloseTo(zero)
    expect(bars.every((bar) => bar.percent === null)).toBe(true)
  })

  it('수입 · 지출은 0 축이 왼쪽 끝이고 합계에 대한 몫을 적는다', () => {
    const { bars, zero, total } = characterBarsOf(ROWS, '수입')
    expect(zero).toBe(0)
    expect(total).toBe(750)
    expect(bars.map((bar) => bar.percent)).toEqual([53, 40, 7])
  })

  // 단상은 전신 그림이 서는 자리라 그림이 없는 메이플 ID 줄은 막대에만 선다.
  it('단상은 메이플 ID 줄을 빼고 셋까지다', () => {
    expect(characterBarsOf(ROWS, '순수익').podium.map((one) => one.key)).toEqual(['a', 'c', 'b'])
  })
})
