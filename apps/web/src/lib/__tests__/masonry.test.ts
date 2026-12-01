// 컨텐츠 스케줄러의 카드 벽돌 격자. 시안의 카드 자리(일일 · 주간 두 화면)를 그대로 내는지, 좁아져 열이 줄 때 두 열 카드가 넘치지 않는지 본다.
import { placeMasonry } from '../masonry'

const ROW_GAP = 16

describe('카드 벽돌 격자', () => {
  it('시안의 일일 화면처럼 두 열 카드 아래에 다음 두 열 카드가 서고, 한 열 카드는 오른쪽 위 빈 열에 선다', () => {
    // 아델(그란디스 8줄 · 두 열) · 강은호(아케인 리버 6줄 · 두 열) · 진격캐넌(3줄 · 한 열)
    const { placements, height } = placeMasonry(
      [
        { span: 2, height: 354 },
        { span: 2, height: 292 },
        { span: 1, height: 292 },
      ],
      3,
      ROW_GAP,
    )
    expect(placements).toEqual([
      { column: 0, span: 2, top: 0 },
      { column: 0, span: 2, top: 370 },
      { column: 2, span: 1, top: 0 },
    ])
    expect(height).toBe(662)
  })

  it('한 열 카드는 차례대로 가장 짧은 열에 서고, 높이가 같으면 왼쪽이다', () => {
    const { placements } = placeMasonry(
      [
        { span: 1, height: 300 },
        { span: 1, height: 168 },
        { span: 1, height: 168 },
        { span: 1, height: 100 },
      ],
      3,
      ROW_GAP,
    )
    expect(placements.map((placement) => [placement.column, placement.top])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [1, 184],
    ])
  })

  it('두 열 카드는 두 열 가운데 높은 쪽 아래에 선다. 낮은 쪽에 맞추면 다른 카드와 겹친다', () => {
    const { placements } = placeMasonry(
      [
        { span: 1, height: 400 },
        { span: 1, height: 100 },
        { span: 2, height: 200 },
      ],
      3,
      ROW_GAP,
    )
    expect(placements[2]).toEqual({ column: 1, span: 2, top: 116 })
  })

  it('한 열 격자에서는 두 열 카드도 한 열로 줄어 차례대로 쌓인다', () => {
    const { placements, height } = placeMasonry(
      [
        { span: 2, height: 300 },
        { span: 1, height: 100 },
      ],
      1,
      ROW_GAP,
    )
    expect(placements).toEqual([
      { column: 0, span: 1, top: 0 },
      { column: 0, span: 1, top: 316 },
    ])
    expect(height).toBe(416)
  })
})
