// 결정석 위젯의 칸을 줄로 나누는 두 함수. 앱 위젯과 웹 위젯이 함께 쓴다.
import { WEEKLY_CRYSTAL_SALE_LIMIT } from '../../../lib/boss/bosses'
import { crystalCellRows, crystalMidRows } from '../crystal-cells'
import type { CrystalMapleIdView } from '../view-model'

function group(name: string, lineCount: number): CrystalMapleIdView {
  return {
    accountId: name,
    name,
    lines: Array.from({ length: lineCount }, (_, i) => ({
      key: `line-${i}`,
      name: `줄${i}`,
      cleared: 0,
      limit: WEEKLY_CRYSTAL_SALE_LIMIT,
    })),
  }
}

const namesOf = (rows: readonly (readonly CrystalMapleIdView[])[]): string[][] => rows.map((row) => row.map((one) => one.name))

describe('crystalCellRows', () => {
  it('한도 줄이 하나인 칸이 잇달아 오면 둘씩 한 줄에 놓고, 남은 칸은 혼자 한 줄을 쓴다', () => {
    expect(namesOf(crystalCellRows([group('a', 1), group('b', 1), group('c', 1)]))).toEqual([['a', 'b'], ['c']])
  })

  // 넓은 칸을 앞으로 모으면 챌린저스 캐릭터가 있는 부계정이 주계정보다 위에 선다.
  it('한도 줄이 둘인 칸이 있어도 받은 차례를 지킨다', () => {
    expect(namesOf(crystalCellRows([group('주계정', 1), group('부계정', 2)]))).toEqual([['주계정'], ['부계정']])
    expect(namesOf(crystalCellRows([group('a', 1), group('b', 2), group('c', 1), group('d', 1)]))).toEqual([['a'], ['b'], ['c', 'd']])
  })
})

describe('crystalMidRows', () => {
  it('받은 차례대로 한 줄에 셋까지 놓고, 한도 줄이 둘인 칸이 있으면 둘까지 놓는다', () => {
    const narrow = crystalMidRows([group('a', 1), group('b', 1), group('c', 1), group('d', 1)])
    expect(narrow.columns).toBe(3)
    expect(namesOf(narrow.rows)).toEqual([['a', 'b', 'c'], ['d']])

    const wide = crystalMidRows([group('a', 1), group('b', 2), group('c', 1)])
    expect(wide.columns).toBe(2)
    expect(namesOf(wide.rows)).toEqual([['a', 'b'], ['c']])
  })

  it('메이플 ID 가 하나면 칸 하나가 한 줄을 다 쓴다', () => {
    expect(crystalMidRows([group('a', 1)]).columns).toBe(1)
  })
})
