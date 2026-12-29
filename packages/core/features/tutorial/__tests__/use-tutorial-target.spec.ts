/**
 * 가리킬 곳의 위치를 얼마나 빨리 내는지와, 보이지 않을 때만 굴리는지 본다. 창 안의 스크롤 영역에 가려진 칸을 그대로 가리키면 빈 곳만 밝아진다.
 */
import { act, renderHook } from '@testing-library/react-native'

import { cashbook } from '../demo/scenes'
import type { TutorialRun } from '../store'
import { useTutorialTarget, type TutorialRect } from '../use-tutorial-target'

const RUN: TutorialRun = {
  page: 'hunt-income',
  topics: ['loot'],
  moves: [
    { step: 1, action: 1, title: '', text: '', anchor: 'hunt-fragment', advance: 'look', scene: cashbook(), isStart: false, label: '', turn: 1, turns: 1 },
  ],
  index: 0,
}
const SCREEN = { top: 8, bottom: 700 }

async function settle(): Promise<void> {
  for (let passed = 0; passed < 300; passed += 60) await act(async () => void (await jest.advanceTimersByTimeAsync(60)))
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

async function targetOf(first: TutorialRect, scrolled = first) {
  let rect = first
  const scroll = jest.fn(() => {
    rect = scrolled
    return true
  })
  const surface = { measure: () => rect, scroll }
  const hook = await renderHook(() => useTutorialTarget(RUN, surface, SCREEN))
  await settle()
  return { rect: hook.result.current?.rect, scroll }
}

const at = (top: number, clip?: TutorialRect['clip']): TutorialRect => ({ left: 20, top, width: 300, height: 44, clip })

describe('useTutorialTarget', () => {
  // 이 시간만큼 말풍선이 앞 단계에 남는다.
  it('가만히 있는 곳은 60ms 안에 위치를 낸다', async () => {
    const surface = { measure: () => at(300), scroll: jest.fn(() => true) }
    const hook = await renderHook(() => useTutorialTarget(RUN, surface, SCREEN))
    await act(async () => void (await jest.advanceTimersByTimeAsync(60)))
    expect(hook.result.current?.rect.top).toBe(300)
  })

  it('층의 높이를 모르는 동안은 보이는 곳을 굴리지 않는다', async () => {
    const surface = { measure: () => at(300), scroll: jest.fn(() => true) }
    await renderHook(() => useTutorialTarget(RUN, surface, { top: 8, bottom: -96 }))
    await settle()
    expect(surface.scroll).not.toHaveBeenCalled()
  })

  it('다 보이면 굴리지 않는다', async () => {
    const { rect, scroll } = await targetOf(at(300, { top: 100, bottom: 620 }))
    expect(scroll).not.toHaveBeenCalled()
    expect(rect?.top).toBe(300)
  })

  it('화면 안이어도 스크롤 영역의 끝에 가려져 있으면 굴린 뒤의 위치를 낸다', async () => {
    const { rect, scroll } = await targetOf(at(600, { top: 100, bottom: 620 }), at(340, { top: 100, bottom: 620 }))
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(rect?.top).toBe(340)
  })

  it('스크롤 영역보다 길면 보이는 부분만 낸다', async () => {
    const { rect, scroll } = await targetOf({ ...at(300, { top: 100, bottom: 620 }), height: 900 })
    expect(scroll).not.toHaveBeenCalled()
    expect(rect).toMatchObject({ top: 300, height: 320 })
  })

  it('굴려도 다 보이지 않으면 거듭 굴리지 않고 그 위치를 낸다', async () => {
    const { rect, scroll } = await targetOf(at(660))
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(rect?.top).toBe(660)
  })
})
