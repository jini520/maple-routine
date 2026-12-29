// 수입 내역 · 지출 내역 도넛의 글자 자리. 앱 카드와 웹 카드가 같은 함수로 놓으므로, 좁은 조각의 글자가 겹치거나 그림 밖으로 나가면 두 곳이 함께 깨진다.
import { categoryDonutBox, categoryDonutLayout, categoryDonutScaleForHeight } from '../category-donut'

const 억 = 100_000_000
const slices = (values: readonly number[]) => values.map((meso, index) => ({ key: `s${index}`, meso }))

describe('categoryDonutLayout', () => {
  const box = categoryDonutBox(1)

  it('넓은 조각은 글자를 안에, 좁은 조각은 반원 오른쪽에 적는다', () => {
    const { inside, outside } = categoryDonutLayout(slices([354.3 * 억, 40.18 * 억, 33.7 * 억, 11 * 억]), box)
    expect(inside.map((part) => part.slice.key)).toEqual(['s0'])
    expect(outside.map((part) => part.slice.key)).toEqual(['s1', 's2', 's3'])
    expect(outside.every((part) => part.left === box.labelX)).toBe(true)
  })

  // 작은 조각이 오른쪽 끝에 몰리면 글자가 같은 높이를 원한다. 겹치지 않게 밀고, 밀어서 바닥을 넘으면 통째로 올린다.
  it('바깥 글자끼리 32 이상 떨어지고 그림 바닥을 넘지 않는다', () => {
    const { outside } = categoryDonutLayout(slices([100 * 억, 1 * 억, 1 * 억, 1 * 억, 1 * 억]), box)
    expect(outside).toHaveLength(4)
    outside.slice(1).forEach((part, index) => expect(part.top - outside[index].top).toBeGreaterThanOrEqual(32 - 1e-9))
    // 글자 상자는 두 줄 30 이고 위끝이 이음선보다 14 위다.
    expect(outside[outside.length - 1].top + 14 + 15).toBeLessThanOrEqual(box.height)
  })
})

describe('categoryDonutScaleForHeight', () => {
  // 웹 카드는 줄 높이를 지키려고 그림의 가장 큰 높이를 정해 둔다. 그 높이에서 낸 배율의 그림이 정한 높이를 넘으면 카드가 늘어난다.
  it('정한 높이에서 낸 배율의 그림은 그 높이다', () => {
    expect(categoryDonutBox(categoryDonutScaleForHeight(143)).height).toBeCloseTo(143)
  })
})
