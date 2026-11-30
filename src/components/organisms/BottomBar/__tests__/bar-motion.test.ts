// 누르기 · 끌기 · 놓기의 판정. 제스처는 jest 에서 실제 손가락으로 움직일 수 없어서, 제스처 워크릿이 부르는 순수 함수를
// 손가락 경로대로 차례로 불러 본다.
import {
  BAR_PADDING,
  SUB_ROW_SLOTS,
  resolveBarRowLayout,
  resolveBottomBarMetrics,
  type BarRowLayout,
} from '../../../../lib/bottom-bar-metrics'
import {
  DRAG_THRESHOLD,
  END_PULL_MAX,
  beginPress,
  deferNavigation,
  endPress,
  movePress,
  restPosition,
  slotCenter,
  spreadOffset,
  type PressState,
  type Slots,
} from '../bar-motion'

/** 그룹 행 다섯 칸. 둘째(스케줄러) · 셋째(수입·지출)가 하위 행을 연다. */
const 그룹행: Slots = { first: 35, spacing: 69, count: 5 }
const 하위를여는칸 = [0, 1, 1, 0, 0]
const 지금칸 = 0

/** 손가락 경로를 따라 함수를 부르고, 마지막 알약 자리와 놓은 결과를 낸다. */
function 따라가기(start: number, path: number[]) {
  const begin = beginPress(start, 그룹행, 하위를여는칸, 지금칸)
  let press: PressState = begin.press
  let pill = begin.pillTarget ?? slotCenter(지금칸, 그룹행)
  const pills: (number | null)[] = []
  for (const pos of path) {
    const move = movePress(press, pos, pos - start, pill, 그룹행)
    press = move.press
    if (move.pillPos !== null) pill = move.pillPos
    pills.push(move.pillPos)
  }
  return { begin, press, pill, pills, end: endPress(press, pill, 그룹행) }
}

describe('누르는 순간 알약이 누른 칸으로 바로 간다', () => {
  // 시스템 탭 바는 손을 떼기 전에 알약이 출발한다. 떼기를 기다리면 누름이 굼떠 보인다.
  it('같은 행 안의 다른 칸을 누르면 그 칸으로 출발하고, 놓으면 그 칸으로 이동한다', () => {
    const { begin, end } = 따라가기(slotCenter(3, 그룹행), [])

    expect(begin.pillTarget).toBe(slotCenter(3, 그룹행))
    expect(begin.travel).toBe(true)
    expect(end).toEqual({ commitIndex: 3, pillTarget: slotCenter(3, 그룹행) })
  })

  // 하위가 있는 그룹 칸은 곧 사라질 칸이다. 알약이 그리로 갔다가 행이 바뀌면 불필요한 움직임이 보인다.
  it('하위가 있는 그룹을 누르면 알약이 움직이지 않고 렌즈도 띄우지 않으며, 놓을 때 그 칸을 고른다', () => {
    const { begin, end } = 따라가기(slotCenter(1, 그룹행), [])

    expect(begin.pillTarget).toBeNull()
    expect(begin.lens).toBe(false)
    expect(end).toEqual({ commitIndex: 1, pillTarget: null })
  })
})

describe('3 을 넘게 움직여야 끌기다', () => {
  it(`${DRAG_THRESHOLD} 이하로 떨리면 누름이라 알약 자리를 건드리지 않고 누른 칸을 고른다`, () => {
    const start = slotCenter(3, 그룹행) + 30
    const { pills, end, press } = 따라가기(start, [start + 2, start - 3, start + 3])

    expect(press.dragging).toBe(false)
    expect(pills).toEqual([null, null, null])
    expect(end.commitIndex).toBe(3)
  })

  // 끌기는 처음 잡은 자리 기준이다. 손가락 자리로 알약 가운데를 옮기면 끌기를 시작하는 순간 알약이 튄다.
  it('끌기가 시작되면 알약은 손가락이 움직인 만큼만 따라간다', () => {
    const start = slotCenter(0, 그룹행) + 20
    const { pills } = 따라가기(start, [start + 4, start + 50])

    // 끌기가 시작되는 순간 알약은 제자리이고, 그 뒤 손가락이 간 46 만큼 간다. 손가락과의 거리를 지킨다.
    expect(pills[0]).toBe(slotCenter(0, 그룹행))
    expect(pills[1]).toBe(slotCenter(0, 그룹행) + 46)
  })

  // 시스템 탭 바는 끝 칸 밖으로 밀면 렌즈가 끝 칸을 조금 넘어 따라가다 멈춘다. 끝 칸 가운데에서 딱 멈추면 손가락을 더 밀어도
  // 렌즈가 그 자리에 붙어 있어 시스템보다 덜 움직여 보인다.
  it.each([
    ['끝 칸', 4, 1],
    ['첫 칸', 0, -1],
  ] as const)('%s 밖으로 밀면 알약이 끝 칸을 넘어 손가락보다 덜 따라가고, 멀리 밀어도 END_PULL_MAX 를 넘지 않는다', (_name, index, sign) => {
    const start = slotCenter(index, 그룹행)
    const 넘은거리 = (path: number[]) => sign * (따라가기(start, path).pill - start)

    const 조금 = 넘은거리([start + sign * 10, start + sign * 20])
    const 많이 = 넘은거리([start + sign * 10, start + sign * 60])
    const 끝까지 = 넘은거리([start + sign * 10, start + sign * 2000])

    expect(조금).toBeGreaterThan(0)
    expect(조금).toBeLessThan(20)
    expect(많이).toBeGreaterThan(조금)
    expect(끝까지).toBeGreaterThan(많이)
    expect(끝까지).toBeLessThan(END_PULL_MAX)
  })

  it('끝 칸 밖에서 놓으면 끝 칸으로 돌아온다', () => {
    const start = slotCenter(4, 그룹행)
    const { pill, end } = 따라가기(start, [start + 10, start + 60])

    expect(pill).toBeGreaterThan(slotCenter(4, 그룹행))
    expect(end).toEqual({ commitIndex: 4, pillTarget: slotCenter(4, 그룹행) })
  })

  it('놓으면 알약이 있는 자리에서 가장 가까운 칸으로 간다', () => {
    const start = slotCenter(0, 그룹행)
    const { end } = 따라가기(start, [start + 10, slotCenter(3, 그룹행) + 30])

    expect(end).toEqual({ commitIndex: 3, pillTarget: slotCenter(3, 그룹행) })
  })
})

describe('하위가 있는 그룹에서 시작한 끌기', () => {
  it('끌기가 시작되면 알약을 들어 렌즈를 띄운다', () => {
    const start = slotCenter(1, 그룹행)
    const move = movePress(beginPress(start, 그룹행, 하위를여는칸, 지금칸).press, start + 5, 5, slotCenter(0, 그룹행), 그룹행)

    expect(move.startedDrag).toBe(true)
    expect(move.startedLens).toBe(true)
    expect(move.press.quiet).toBe(false)
  })

  // 놓은 칸이 다른 칸이면 그 칸으로 가는 이동이다. 그 그룹으로 돌아와 놓았을 때만 행이 바뀐다.
  it('다른 칸에 놓으면 그 칸을 고른다', () => {
    const start = slotCenter(1, 그룹행)
    // 알약은 지금 칸(0)에서 출발해 끌기를 시작한 자리부터 손가락이 움직인 만큼 간다.
    const { end } = 따라가기(start, [start + 10, start + 10 + 69 * 4])

    expect(end.commitIndex).toBe(4)
  })

  it('그 그룹 칸에 다시 놓으면 그 그룹을 고른다', () => {
    const start = slotCenter(1, 그룹행)
    const { end } = 따라가기(start, [start + 10, start + 10 + 69])

    expect(end.commitIndex).toBe(1)
  })
})

describe('행이 바뀌는 동안 칸은 바 안에서 펼쳐지고 모인다', () => {
  // 칸 수 스프링이 바 시작점과 길이를 함께 옮긴다. 칸을 최종 자리에 두고 바 시작점만 따라가게 하면, 그룹 행으로 돌아올 때
  // 끝 칸이 ← 원 자리(62)만큼 오른쪽, 바와 화면 밖에서 출발했다.
  const 바폭 = resolveBottomBarMetrics(402, { platform: 'ios', bottomSafeAreaPx: 34, buttonNavigation: false }).widthPx
  const 그룹 = resolveBarRowLayout({ fullLengthPx: 바폭, groupSlots: 5, sub: false, paddingPx: BAR_PADDING })
  const 하위 = resolveBarRowLayout({ fullLengthPx: 바폭, groupSlots: 5, sub: true, paddingPx: BAR_PADDING })
  const 진행 = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]

  /** 바가 옛 행에서 새 행으로 p 만큼 갔을 때 바와 새 행 칸 가운데의 자리. 그룹 행 바 시작이 0 이다. */
  function 칸자리(옛: BarRowLayout, 새: BarRowLayout, 격자: number, 칸수: number, p: number) {
    const start = 옛.offsetPx + (새.offsetPx - 옛.offsetPx) * p
    const length = 옛.lengthPx + (새.lengthPx - 옛.lengthPx) * p
    const centers = Array.from(
      { length: 칸수 },
      (_, index) => start + 새.firstCenterPx + index * 새.spacingPx + spreadOffset(index, length, 새.lengthPx, 격자),
    )
    return { start, length, centers }
  }

  it.each([
    ['하위 행 → 그룹 행', 하위, 그룹, 5, 5],
    ['그룹 행 → 하위 행 네 칸', 그룹, 하위, SUB_ROW_SLOTS, 4],
    ['그룹 행 → 하위 행 세 칸', 그룹, 하위, SUB_ROW_SLOTS, 3],
  ])('%s: 어느 순간에도 칸의 알약 자리가 바 안쪽 여백 안에 있다', (_, 옛, 새, 격자, 칸수) => {
    for (const p of 진행) {
      const { start, length, centers } = 칸자리(옛, 새, 격자, 칸수, p)
      for (const center of centers) {
        expect(center - 새.pillLengthPx / 2).toBeGreaterThanOrEqual(start + BAR_PADDING - 1e-6)
        expect(center + 새.pillLengthPx / 2).toBeLessThanOrEqual(start + length - BAR_PADDING + 1e-6)
      }
    }
  })

  // 바 끝이 서 있는데 끝 칸이 움직이면 칸이 바 끝을 넘나든다.
  it('바 끝은 서 있으므로 그룹 행의 끝 칸도 창에서 제자리다', () => {
    const ends = 진행.map((p) => 칸자리(하위, 그룹, 5, 5, p).centers[4])

    for (const end of ends) expect(end).toBeCloseTo(ends[ends.length - 1], 6)
  })

  // 칸 판정은 다 펼쳐진 칸 간격으로 한다. 그려진 자리를 그대로 넘기면 바 폭이 바뀌는 동안 누른 칸 옆 칸이 골라진다.
  it.each([
    ['하위 행 → 그룹 행', 하위, 그룹, 5, 5],
    ['그룹 행 → 하위 행', 그룹, 하위, SUB_ROW_SLOTS, 4],
  ])('%s: 어느 순간에 눌러도 그려진 칸이 골라진다', (_, 옛, 새, 격자, 칸수) => {
    const 칸: Slots = { first: 새.firstCenterPx, spacing: 새.spacingPx, count: 칸수 }
    for (const p of 진행) {
      const { start, length, centers } = 칸자리(옛, 새, 격자, 칸수, p)
      centers.forEach((center, index) => {
        // 손가락 자리는 바 상자(시작점이 움직인다) 기준이다. 칸 가운데에서 알약 폭의 1/4 비껴 눌러도 그 칸이다.
        for (const nudge of [-새.pillLengthPx / 4, 0, 새.pillLengthPx / 4]) {
          const pos = restPosition(center - start + nudge, 칸, length, 새.lengthPx, 격자)
          expect(beginPress(pos, 칸, [0, 0, 0, 0, 0], -1).press.index).toBe(index)
        }
      })
    }
  })
})

describe('화면 이동은 행이 바뀐 다음 프레임에 간다', () => {
  // 같은 프레임에 새 화면을 마운트하면 행 전환의 첫 프레임이 화면 그리기를 기다린다.
  it('부른 자리에서는 이동하지 않고 다음 프레임에 한다', () => {
    jest.useFakeTimers()
    const navigate = jest.fn()

    deferNavigation(navigate)
    expect(navigate).not.toHaveBeenCalled()

    jest.advanceTimersByTime(16)
    expect(navigate).toHaveBeenCalledTimes(1)
    jest.useRealTimers()
  })
})
