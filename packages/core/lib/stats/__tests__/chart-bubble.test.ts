// 차트 말풍선이 서는 자리. 앱 카드와 웹 카드가 같은 함수로 띄운다.
import { pointBubbleAt, trendBubbleAt } from '../chart-bubble'

const size = { width: 120, height: 50 }

describe('trendBubbleAt', () => {
  it('막대 위에 말풍선이 들어갈 자리가 있으면 막대 위에 서고 꼬리가 막대 가운데를 가리킨다', () => {
    const placed = trendBubbleAt({ chartWidth: 560, chartHeight: 190, barCenterX: 300, barWidth: 18, barTop: 120, size })
    expect(placed.caret.edge).toBe('bottom')
    expect(placed.top + size.height).toBeLessThanOrEqual(120)
    if (placed.caret.edge === 'bottom') expect(placed.left + placed.caret.left + 6).toBeCloseTo(300)
  })

  // 가장 높은 막대는 위끝이 차트 위 여백에 붙어 위에 설 자리가 없다.
  it('자리가 없으면 막대 옆에 서고 꼬리는 막대 쪽 변에 붙는다', () => {
    const placed = trendBubbleAt({ chartWidth: 560, chartHeight: 190, barCenterX: 300, barWidth: 18, barTop: 8, size })
    expect(placed.caret).toEqual({ edge: 'right', top: expect.any(Number) })
    expect(placed.left + size.width).toBeLessThanOrEqual(300 - 9)
  })
})

describe('pointBubbleAt', () => {
  // 누적 선의 끝 점은 차트 오른쪽 끝이라 오른쪽에 설 자리가 없다.
  it('왼쪽에 자리가 있으면 점 왼쪽에 서고, 없으면 오른쪽에 선다', () => {
    expect(pointBubbleAt({ chartWidth: 357, chartHeight: 96, anchorLeft: 353, anchorRight: 361, anchorY: 10, size }).caret.edge).toBe('right')
    expect(pointBubbleAt({ chartWidth: 357, chartHeight: 96, anchorLeft: -4, anchorRight: 4, anchorY: 80, size }).caret.edge).toBe('left')
  })
})
