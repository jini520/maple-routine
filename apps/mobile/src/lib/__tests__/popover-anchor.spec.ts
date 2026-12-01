import { CARET_HEIGHT, CARET_OVERLAP, CARET_WIDTH, anchorPopover, centerBubble, sideBubble } from '../popover-anchor'

// 팝오버는 트리거(실패 아이콘) x에 맞춰 열려야 하는데, 그 아이콘은 금액 위에
// 붙어 있고 금액은 자릿수에 따라 폭이 변해 x를 고정값으로 알 수 없다. jsdom은 레이아웃을 계산하지
// 않아(모든 rect가 0) 렌더 테스트로는 검증할 수 없으므로 계산만 순수 함수로 떼어 검증한다.
describe('anchorPopover', () => {
  const base = { containerWidth: 343, popoverWidth: 220, edgeGap: 12, caretSize: 8 }

  it('꼬리가 트리거 중심을 가리킨다. 트리거 x가 달라도 따라간다', () => {
    for (const anchorCenterX of [199, 264, 120]) {
      const { left, caretLeft } = anchorPopover({ ...base, anchorCenterX })
      expect(left + caretLeft + base.caretSize / 2).toBe(anchorCenterX)
    }
  })

  it('팝오버가 컨테이너 밖으로 나가지 않는다. 좌우 여백 안쪽으로 clamp한다', () => {
    const farRight = anchorPopover({ ...base, anchorCenterX: 335 })
    expect(farRight.left + base.popoverWidth).toBeLessThanOrEqual(base.containerWidth - base.edgeGap)

    const farLeft = anchorPopover({ ...base, anchorCenterX: 6 })
    expect(farLeft.left).toBeGreaterThanOrEqual(base.edgeGap)
  })

  it('clamp된 뒤에도 꼬리는 팝오버 안에 머문다. 둥근 모서리에 잘리지 않는다', () => {
    for (const anchorCenterX of [0, 343]) {
      const { caretLeft } = anchorPopover({ ...base, anchorCenterX })
      expect(caretLeft).toBeGreaterThanOrEqual(10)
      expect(caretLeft).toBeLessThanOrEqual(base.popoverWidth - 10 - base.caretSize)
    }
  })

  it('컨테이너가 팝오버보다 좁으면 여백을 지키는 쪽을 택한다(음수 left를 만들지 않는다)', () => {
    const narrow = anchorPopover({ ...base, containerWidth: 100, anchorCenterX: 50 })
    expect(narrow.left).toBe(base.edgeGap)
  })
})

// 차트 말풍선은 고른 막대 · 점 위에 가운데로 서고, 차트 끝에서는 밀린다. 밀려도 꼬리는 막대 · 점을 가리켜야 어느 값인지 보인다.
describe('centerBubble', () => {
  const base = { containerWidth: 312, bubbleWidth: 120, caretSize: 12 }
  const caretCenter = (input: Parameters<typeof centerBubble>[0]): number => {
    const { left, caretLeft } = centerBubble(input)
    return left + caretLeft + input.caretSize / 2
  }

  it('자리가 있으면 앵커 가운데에 서고 꼬리도 가운데다', () => {
    const { left, caretLeft } = centerBubble({ ...base, anchorCenterX: 156 })
    expect(left).toBe(96)
    expect(caretLeft).toBe(54)
  })

  it('끝에서 밀려도 꼬리는 앵커를 가리킨다', () => {
    for (const anchorCenterX of [20, 60, 250, 295]) {
      const { left } = centerBubble({ ...base, anchorCenterX })
      expect(left).toBeGreaterThanOrEqual(0)
      expect(left + base.bubbleWidth).toBeLessThanOrEqual(base.containerWidth)
      expect(caretCenter({ ...base, anchorCenterX })).toBe(anchorCenterX)
    }
  })

  it('끝 여백을 주면 상자는 그 안쪽에서 멈추고 꼬리는 앵커를 가리킨다', () => {
    const { left } = centerBubble({ ...base, anchorCenterX: 280, edgeGap: 12 })
    expect(left + base.bubbleWidth).toBe(base.containerWidth - 12)
    expect(caretCenter({ ...base, anchorCenterX: 280, edgeGap: 12 })).toBe(280)
  })

  it('꼬리는 둥근 모서리 안쪽에서 멈춘다', () => {
    expect(centerBubble({ ...base, anchorCenterX: 0 }).caretLeft).toBe(10)
    expect(centerBubble({ ...base, anchorCenterX: 0, caretInset: 18 }).caretLeft).toBe(18)
  })
})

// 말풍선이 앵커 위에 설 자리가 없으면 옆에 선다. 맨 오른쪽 막대 · 끝 점을 가장 자주 누르는데 그 오른쪽에는 자리가 없어 왼쪽이 먼저다.
describe('sideBubble', () => {
  const base = { containerWidth: 312, containerHeight: 162, bubbleWidth: 120, bubbleHeight: 48, gap: 4 }
  const caretCenterY = (input: Parameters<typeof sideBubble>[0]): number => {
    const { top, caretTop } = sideBubble(input)
    return top + caretTop + CARET_WIDTH / 2
  }

  it('왼쪽에 자리가 있으면 앵커 왼쪽에 서고, 꼬리 끝이 앵커에서 간격만큼 떨어진다', () => {
    const { side, left } = sideBubble({ ...base, anchorLeft: 250, anchorRight: 266, anchorY: 80 })
    expect(side).toBe('left')
    expect(left + base.bubbleWidth + CARET_HEIGHT - CARET_OVERLAP + base.gap).toBe(250)
  })

  it('왼쪽에 안 들어가면 오른쪽에 선다', () => {
    const { side, left } = sideBubble({ ...base, anchorLeft: 54, anchorRight: 70, anchorY: 80 })
    expect(side).toBe('right')
    expect(left - (CARET_HEIGHT - CARET_OVERLAP) - base.gap).toBe(70)
  })

  it('상자는 앵커 높이의 가운데에 서고 꼬리가 그 높이를 가리킨다', () => {
    const { top } = sideBubble({ ...base, anchorLeft: 250, anchorRight: 266, anchorY: 80 })
    expect(top).toBe(56)
    expect(caretCenterY({ ...base, anchorLeft: 250, anchorRight: 266, anchorY: 80 })).toBe(80)
  })

  it('위아래로 넘치면 상자만 컨테이너 안으로 밀고 꼬리는 앵커 높이를 따라간다', () => {
    for (const anchorY of [20, 140]) {
      const input = { ...base, anchorLeft: 250, anchorRight: 266, anchorY }
      const { top } = sideBubble(input)
      expect(top).toBeGreaterThanOrEqual(0)
      expect(top + base.bubbleHeight).toBeLessThanOrEqual(base.containerHeight)
      expect(caretCenterY(input)).toBe(anchorY)
    }
  })

  it('꼬리는 둥근 모서리 안쪽에서 멈춘다', () => {
    const { caretTop } = sideBubble({ ...base, anchorLeft: 250, anchorRight: 266, anchorY: 0, caretInset: 8 })
    expect(caretTop).toBe(8)
  })

  it('양쪽 모두 모자라면 넓은 쪽에 서고 컨테이너 밖으로 나가지 않는다', () => {
    const { side, left } = sideBubble({ ...base, bubbleWidth: 200, anchorLeft: 140, anchorRight: 156, anchorY: 80 })
    expect(side).toBe('right')
    expect(left + 200).toBeLessThanOrEqual(base.containerWidth)
  })
})
