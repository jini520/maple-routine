// 튜토리얼 층이 무엇을 눌러야 넘어가는지, 다른 창이 섰을 때 비키는지, 캐릭터와 말풍선이 읽는 동안 가만히 서는지를 본다.
import { act, fireEvent } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

import { neededTutorialTopics } from '@maple-routine/core/features/tutorial/eligibility'
import type { AnchorRect } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import { __resetTutorialForTest, enterTutorial, holdTutorial, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'

import { flattenStyle, renderOverlay, 테스트_안전영역 } from '../../../components/__tests__/render-atom'
import { measureTutorialAnchor } from '../../../lib/tutorial-anchor-registry'
import { TutorialHost } from '../TutorialHost'

jest.mock('@maple-routine/core/features/tutorial/eligibility', () => ({ neededTutorialTopics: jest.fn() }))
jest.mock('@maple-routine/core/features/usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('@maple-routine/core/features/tutorial/use-tutorial-figure', () => ({
  useTutorialFigure: () => ({ name: '아델', imageUrl: 'https://open.api.nexon.com/adele' }),
}))
// Reanimated 는 움직임을 스타일에서 걷어 내고 그린다. 그대로 넘겨야 무엇에 걸렸는지 보인다.
jest.mock('../../../lib/nativewind-interop', () => ({
  ...jest.requireActual('../../../lib/nativewind-interop'),
  AnimatedView: jest.requireActual('react-native').View,
}))
jest.mock('../../../lib/tutorial-anchor-registry', () => ({
  measureTutorialAnchor: jest.fn(),
  scrollToTutorialAnchor: jest.fn(() => false),
}))
const mockDemo = jest.fn<null, [{ scene: { screen: string }; rises: boolean }]>(() => null)
jest.mock('../demo/TutorialDemo', () => ({ TutorialDemo: (props: never) => mockDemo(props) }))

const { default: nativeMethods } = jest.requireActual<{ default: { measure: jest.Mock } }>('@react-native/jest-preset/jest/MockNativeMethods')

const SCREEN = { width: 390, height: 844 }
const BUBBLE_HEIGHT = 130
const BUTTON: AnchorRect = { left: 300, top: 400, width: 60, height: 40 }

type View = Awaited<ReturnType<typeof renderOverlay>>

beforeEach(() => {
  jest.useFakeTimers()
  installFakePreferences()
  installNoopNativePorts()
  __resetTutorialForTest()
  mockDemo.mockClear()
  jest.mocked(neededTutorialTopics).mockResolvedValue(['weekly-time'])
  jest.mocked(measureTutorialAnchor).mockResolvedValue(BUTTON)
  nativeMethods.measure.mockImplementation((done: (...box: number[]) => void) => done(0, 0, 264, BUBBLE_HEIGHT))
})

afterEach(() => {
  nativeMethods.measure.mockReset()
  jest.useRealTimers()
})

/** 한 번에 넘기면 되풀이 타이머를 콜백 안에서 지울 때 가짜 타이머가 던진다. 나누어 넘긴다. */
async function settle(ms = 300): Promise<void> {
  for (let passed = 0; passed < ms; passed += 60) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(60)
    })
  }
}

async function open(metrics = 테스트_안전영역): Promise<View> {
  const view = await renderOverlay(<TutorialHost />, metrics)
  await act(() => enterTutorial('party-schedule', 'app'))
  await act(async () => {
    fireEvent(view.getByTestId('tutorial-layer'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, ...SCREEN } } })
  })
  await settle()
  return view
}

/** 밝힌 곳을 누르거나, 결과를 보여 주는 동작이면 `다음` 을 누른다. */
async function goOn(view: View): Promise<void> {
  await act(async () => fireEvent.press(view.queryByTestId('tutorial-press') ?? view.getByTestId('tutorial-next')))
  await settle()
}

const indexNow = (): number | undefined => useTutorialStore.getState().run?.index

/** 그 요소와 그것을 담은 상자에 걸린 움직임의 이름 */
function motionsAround(view: View, testID: string): string[] {
  const names: string[] = []
  for (let node: ReturnType<View['getByTestId']> | null = view.getByTestId(testID, { includeHiddenElements: true }); node !== null; node = node.parent) {
    const { animationName, transitionProperty } = flattenStyle(node.props.style ?? {}) as Record<string, unknown>
    if (animationName !== undefined) names.push('animation')
    if (transitionProperty !== undefined) names.push('transition')
  }
  return names
}

const bubbleTop = (view: View): unknown => flattenStyle(view.getByTestId('tutorial-bubble').parent!.props.style).top

describe('TutorialHost', () => {
  it('누르는 동작은 밝힌 곳을, 결과를 보여 주는 동작은 다음을 눌러야 넘어간다', async () => {
    const view = await open()
    expect(view.queryByTestId('tutorial-next')).toBeNull()
    expect(flattenStyle(view.getByTestId('tutorial-press').props.style)).toMatchObject({ left: 295, top: 395, width: 70, height: 50 })
    await goOn(view)
    expect(indexNow()).toBe(1)

    await goOn(view)
    await goOn(view)
    expect(useTutorialStore.getState().run?.moves[3]?.advance).toBe('look')
    expect(view.queryByTestId('tutorial-press')).toBeNull()
    await act(async () => fireEvent.press(view.getByTestId('tutorial-next')))
    expect(indexNow()).toBe(4)
  })

  // 앞 동작의 위치가 남은 동안 누르면 아직 보지 못한 다음 동작까지 넘어간다.
  it('다음 동작의 위치를 재는 동안은 눌리지 않는다', async () => {
    const view = await open()
    jest.mocked(measureTutorialAnchor).mockResolvedValue(null)
    await goOn(view)
    expect(indexNow()).toBe(1)
    expect(view.queryByTestId('tutorial-press')).toBeNull()
  })

  // 아이폰 듀오의 바깥 화면은 상태 표시줄이 오른쪽에 선다. 그 밑에 든 `건너뛰기` 는 눌리지 않는다.
  it('말풍선은 오른쪽 안전 영역을 비운다', async () => {
    const view = await open({ ...테스트_안전영역, insets: { ...테스트_안전영역.insets, right: 84 } })
    const { left, width } = flattenStyle(view.getByTestId('tutorial-bubble').parent!.props.style) as { left: number; width: number }
    expect(left + width).toBeLessThanOrEqual(SCREEN.width - 84)
  })

  it('끝까지 가면 닫히고, 마지막 글자는 확인이다', async () => {
    const view = await open()
    const { moves } = useTutorialStore.getState().run!
    for (let left = moves.length; left > 1; left -= 1) await goOn(view)
    expect(view.getByText('확인')).toBeTruthy()
    await goOn(view)
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
  })

  it('시트는 처음 열리는 동작에서만 올라온다', async () => {
    const view = await open()
    const { moves } = useTutorialStore.getState().run!
    for (let left = moves.length; left > 1; left -= 1) await goOn(view)
    const rising = moves.filter(({ scene }) => mockDemo.mock.calls.some(([props]) => props.scene === scene && props.rises))
    expect(rising.map(({ anchor }) => anchor)).toEqual<TutorialAnchor[]>(['party-weekly-time', 'party-time-band'])
  })

  it('다른 창이 서면 감추고, 닫히면 보던 동작에서 이어 간다', async () => {
    const view = await open()
    await goOn(view)
    let release = (): void => undefined
    await act(async () => {
      release = holdTutorial()
    })
    expect(view.queryByTestId('tutorial-layer')).toBeNull()

    await act(async () => release())
    await settle()
    expect(view.getByTestId('tutorial-layer')).toBeTruthy()
    expect(indexNow()).toBe(1)
  })

  it('캐릭터와 말풍선은 움직이지 않고 다음 위치에 바로 선다', async () => {
    const view = await open()
    expect(motionsAround(view, 'tutorial-figure-frame')).toEqual([])
    expect(motionsAround(view, 'tutorial-bubble')).toEqual([])
    expect(motionsAround(view, 'tutorial-finger')).not.toEqual([])
  })

  it('같은 설명이 이어지는 동안 말풍선은 다음에 밝힌 곳을 가릴 때만 옮긴다', async () => {
    const view = await open()
    const first = bubbleTop(view)
    // 말풍선은 버튼 위에 있다. 버튼이 아래로 옮겨 가도 가리지 않는다.
    jest.mocked(measureTutorialAnchor).mockResolvedValue({ ...BUTTON, top: 600 })
    await goOn(view)
    expect(bubbleTop(view)).toBe(first)

    await goOn(view)
    const second = Number(bubbleTop(view))
    jest.mocked(measureTutorialAnchor).mockResolvedValue({ ...BUTTON, top: second })
    await goOn(view)
    expect(bubbleTop(view)).not.toBe(second)
  })

  it('안드로이드의 뒤로 가기는 건너뛰기다', async () => {
    let goBack: Parameters<typeof BackHandler.addEventListener>[1] | undefined
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      goBack = handler
      return { remove: jest.fn() }
    })
    const view = await open()
    await act(async () => {
      expect(goBack?.({} as never)).toBe(true)
    })
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
    spy.mockRestore()
  })

  it('밝힐 곳을 3초 안에 찾지 못하면 닫아서 화면을 막은 채 남지 않는다', async () => {
    jest.mocked(measureTutorialAnchor).mockResolvedValue(null)
    const view = await open()
    expect(view.getByTestId('tutorial-layer')).toBeTruthy()
    await settle(3_000)
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
  })
})
