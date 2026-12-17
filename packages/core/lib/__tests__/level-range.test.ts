// 강화 전 · 강화 후 레벨 격자의 계산. 탭이 고르는 쪽을 정하고 칸이 그 값을 바꾼다. 앱 시트와 웹 창의 격자가 같은 칸 · 같은 띠를 세운다.
import { canPick, gridColumns, levelCellsOf, pickLevel } from '../cashbook/level-range'

describe('pickLevel: 칸을 누른 뒤', () => {
  it('강화 전을 고르면 탭이 강화 후로 넘어간다', () => {
    expect(pickLevel({ from: 10, to: 15 }, 'from', 12)).toEqual({ range: { from: 12, to: 15 }, editing: 'to' })
  })

  // 거꾸로 된 범위는 저장할 수 없다. 강화 전을 강화 후 위로 올리면 강화 후를 한 칸 위로 민다.
  it('강화 전이 강화 후 이상이 되면 강화 후를 그 한 칸 위로 민다', () => {
    expect(pickLevel({ from: 10, to: 15 }, 'from', 20)).toEqual({ range: { from: 20, to: 21 }, editing: 'to' })
  })

  it('강화 후를 고르면 강화 후만 바뀌고 탭은 그대로다', () => {
    expect(pickLevel({ from: 10, to: 15 }, 'to', 28)).toEqual({ range: { from: 10, to: 28 }, editing: 'to' })
  })
})

describe('canPick: 지금 고를 수 있는 칸', () => {
  // 강화 후를 고르는 중에 시작이 바뀌면 어느 쪽이 바뀌는지 헷갈린다(사용자 지정 2026-10-30).
  it('강화 전은 만렙을 못 고르고, 강화 후는 강화 전보다 높아야 한다', () => {
    expect(canPick({ from: 10, to: 15 }, 'from', 30, 30)).toBe(false)
    expect(canPick({ from: 10, to: 15 }, 'from', 0, 30)).toBe(true)
    expect(canPick({ from: 10, to: 15 }, 'to', 10, 30)).toBe(false)
    expect(canPick({ from: 10, to: 15 }, 'to', 11, 30)).toBe(true)
    expect(canPick({ from: 10, to: 15 }, 'to', 5, 30)).toBe(false)
  })
})

it('칸이 스물을 넘는 헥사는 한 줄 여덟, 심볼은 열이다', () => {
  expect(gridColumns(0, 30)).toBe(8)
  expect(gridColumns(1, 20)).toBe(10)
})

describe('levelCellsOf: 격자 칸의 모양', () => {
  // 띠가 줄을 넘으면 줄 끝에서 둥글게 끊고 다음 줄 처음에서 다시 둥글게 연다. 안 끊으면 띠가 격자 밖으로 이어져 보인다.
  it('헥사 6 → 10 은 6 칸 가운데에서 시작해 줄 끝(7)과 다음 줄 처음(8)에서 둥글게 끊기고 10 칸 가운데에서 끝난다', () => {
    const { columns, cells } = levelCellsOf({ min: 0, max: 30, range: { from: 6, to: 10 }, editing: 'to', disabled: false })
    const band = (level: number) => cells[level]!.band

    expect(columns).toBe(8)
    expect(band(5)).toBeNull()
    expect(band(6)).toEqual({ halfStart: true, halfEnd: false, roundStart: true, roundEnd: false })
    expect(band(7)).toEqual({ halfStart: false, halfEnd: false, roundStart: false, roundEnd: true })
    expect(band(8)).toEqual({ halfStart: false, halfEnd: false, roundStart: true, roundEnd: false })
    expect(band(10)).toEqual({ halfStart: false, halfEnd: true, roundStart: false, roundEnd: true })
    expect(cells.filter((cell) => cell.end).map((cell) => cell.level)).toEqual([6, 10])
    // 강화 후를 고르는 중이라 강화 전 이하는 못 누른다.
    expect(cells[6]!.pickable).toBe(false)
    expect(cells[7]!.pickable).toBe(true)
  })

  // 심볼의 마지막 칸(20)은 줄 끝이기도 하고 만렙이기도 하다. 만렙 칸에서 띠가 끝나야 빈 칸까지 이어져 보이지 않는다.
  it('심볼 만렙까지 고르면 만렙 칸에서 띠가 둥글게 끝난다', () => {
    const { cells } = levelCellsOf({ min: 1, max: 20, range: { from: 18, to: 20 }, editing: 'to', disabled: false })
    expect(cells[cells.length - 1]!.band).toEqual({ halfStart: false, halfEnd: true, roundStart: false, roundEnd: true })
  })

  // 대상을 고르기 전에는 고를 범위가 없다. 칸이 모두 꺼져 있어야 기본 범위가 고른 값처럼 읽히지 않는다.
  it('대상을 고르기 전에는 끝 · 띠 · 누를 칸이 없다', () => {
    const { cells } = levelCellsOf({ min: 1, max: 20, range: { from: 1, to: 2 }, editing: 'from', disabled: true })
    expect(cells.some((cell) => cell.inside || cell.end || cell.pickable || cell.band !== null)).toBe(false)
  })
})
