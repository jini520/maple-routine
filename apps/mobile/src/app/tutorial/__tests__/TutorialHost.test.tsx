// 볼지 묻는 첫 화면의 두 버튼과, 튜토리얼 층이 무엇을 눌러야 넘어가는지, 다른 창이 섰을 때 비키는지, 캐릭터와 말풍선이 읽는 동안 가만히 서는지를 본다.
import { act, fireEvent } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

import type { AnchorRect } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import { __resetTutorialForTest, enterTutorial, holdTutorial, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { recordUsageAction } from '@maple-routine/core/features/usage-log/record'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'

import { flattenStyle, renderOverlay, 테스트_안전영역 } from '../../../components/__tests__/render-atom'
import { measureTutorialAnchor } from '../../../lib/tutorial-anchor-registry'
import { TutorialHost } from '../TutorialHost'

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
  jest.mocked(recordUsageAction).mockClear()
  jest.mocked(measureTutorialAnchor).mockResolvedValue(BUTTON)
  nativeMethods.measure.mockImplementation((done: (...box: number[]) => void) => done(0, 0, 264, BUBBLE_HEIGHT))
})

afterEach(() => {
  nativeMethods.measure.mockReset()
  jest.restoreAllMocks()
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

async function ask(metrics = 테스트_안전영역): Promise<View> {
  const view = await renderOverlay(<TutorialHost />, metrics)
  await act(() => enterTutorial('party-schedule', 'app'))
  return view
}

/** 첫 화면에서 `보기` 를 눌러 1단계를 연다. */
async function open(metrics = 테스트_안전영역): Promise<View> {
  const view = await ask(metrics)
  await act(async () => fireEvent.press(view.getByText('보기')))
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

async function goTo(view: View, index: number): Promise<void> {
  while (indexNow()! < index) await goOn(view)
}

/** 안드로이드의 뒤로 가기를 누르는 함수를 낸다. 화면을 그리기 전에 부른다. */
function captureBack(): () => Promise<boolean | null | undefined> {
  let goBack: Parameters<typeof BackHandler.addEventListener>[1] | undefined
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    goBack = handler
    return { remove: jest.fn() }
  })
  return async () => {
    let handled: boolean | null | undefined
    await act(async () => {
      handled = goBack?.({} as never)
    })
    return handled
  }
}

const actions = (): string[] => jest.mocked(recordUsageAction).mock.calls.map(([name]) => name)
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

describe('첫 화면', () => {
  it('데모를 깔지 않고 페이지를 소개하며 묻고, `보기` 를 눌러야 1단계가 시작된다', async () => {
    const view = await ask()
    expect(view.getByText('파티 스케줄')).toBeTruthy()
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
    expect(mockDemo).not.toHaveBeenCalled()

    await act(async () => fireEvent.press(view.getByText('보기')))
    expect(view.queryByTestId('tutorial-ask')).toBeNull()
    expect(view.getByTestId('tutorial-layer')).toBeTruthy()
  })

  it('`건너뛰기` 와 안드로이드의 뒤로 가기는 닫고 다시 띄우지 않는다', async () => {
    const back = captureBack()
    const view = await ask()
    await act(async () => fireEvent.press(view.getByText('건너뛰기')))
    expect(view.queryByTestId('tutorial-ask')).toBeNull()
    await act(() => enterTutorial('party-schedule', 'app'))
    expect(view.queryByTestId('tutorial-ask')).toBeNull()

    await act(() => enterTutorial('boss-manage', 'app'))
    expect(await back()).toBe(true)
    expect(view.queryByTestId('tutorial-ask')).toBeNull()
    expect(actions()).toEqual(['guide-shown:party-schedule', 'guide-decline:party-schedule', 'guide-shown:boss-manage', 'guide-decline:boss-manage'])
  })
})

describe('단계', () => {
  it('시작 화면은 `다음` 을, 누르는 동작은 밝힌 곳을 눌러야 넘어간다', async () => {
    const view = await open()
    expect(view.queryByTestId('tutorial-press')).toBeNull()
    expect(view.queryByTestId('tutorial-scrim')).toBeNull()
    await act(async () => fireEvent.press(view.getByTestId('tutorial-next')))
    await settle()
    expect(indexNow()).toBe(1)

    expect(view.queryByTestId('tutorial-next')).toBeNull()
    expect(flattenStyle(view.getByTestId('tutorial-press').props.style)).toMatchObject({ left: 295, top: 395, width: 70, height: 50 })
    await act(async () => fireEvent.press(view.getByTestId('tutorial-press')))
    expect(indexNow()).toBe(2)
  })

  it('말풍선의 `건너뛰기` 는 다음 단계의 시작 화면으로 가고, 마지막 단계에는 없다', async () => {
    const view = await open()
    const starts = useTutorialStore.getState().run!.moves.flatMap(({ isStart }, index) => (isStart ? [index] : []))
    for (const start of starts.slice(1)) {
      await act(async () => fireEvent.press(view.getByTestId('tutorial-skip')))
      await settle()
      expect(indexNow()).toBe(start)
    }
    expect(view.queryByTestId('tutorial-skip')).toBeNull()
  })

  it('`튜토리얼 종료하기` 와 안드로이드의 뒤로 가기는 바로 닫는다', async () => {
    const back = captureBack()
    const view = await open()
    await act(async () => fireEvent.press(view.getByTestId('tutorial-exit')))
    expect(view.queryByTestId('tutorial-layer')).toBeNull()

    __resetTutorialForTest()
    installFakePreferences()
    await open()
    expect(await back()).toBe(true)
    expect(useTutorialStore.getState().run).toBeNull()
    expect(actions().filter((name) => name.startsWith('guide-exit'))).toEqual(['guide-exit:party-schedule:1-1', 'guide-exit:party-schedule:1-1'])
  })

  // 앞 동작의 위치가 남은 동안 누르면 아직 보지 못한 다음 동작까지 넘어간다.
  it('다음 동작의 위치를 재는 동안은 눌리지 않는다', async () => {
    const view = await open()
    await goTo(view, 1)
    jest.mocked(measureTutorialAnchor).mockResolvedValue(null)
    await goOn(view)
    expect(indexNow()).toBe(2)
    expect(view.queryByTestId('tutorial-press')).toBeNull()
  })

  // 아이폰 듀오의 바깥 화면은 상태 표시줄이 오른쪽에 선다. 그 밑에 든 `건너뛰기` 는 눌리지 않는다.
  it('`다음` 과 `건너뛰기` 를 빠르게 두 번 눌러도 한 번만 넘어간다', async () => {
    const view = await open()
    const { moves } = useTutorialStore.getState().run!
    const pressTwice = async (testID: string): Promise<void> => {
      const button = view.getByTestId(testID)
      await act(async () => fireEvent.press(button))
      await act(async () => fireEvent.press(button))
      await settle()
    }
    await pressTwice('tutorial-skip')
    expect(moves[indexNow()!]!.step).toBe(2)

    // 단계의 끝과 다음 단계의 시작은 둘 다 `다음` 으로 넘긴다.
    const last = moves.findIndex(({ step, advance }, at) => step >= 2 && advance === 'look' && moves[at + 1]?.advance === 'look')
    await goTo(view, last)
    await pressTwice('tutorial-next')
    expect(indexNow()).toBe(last + 1)
  })

  it('말풍선은 오른쪽 안전 영역을 비운다', async () => {
    const view = await open({ ...테스트_안전영역, insets: { ...테스트_안전영역.insets, right: 84 } })
    await goTo(view, 1)
    const { left, width } = flattenStyle(view.getByTestId('tutorial-bubble').parent!.props.style) as { left: number; width: number }
    expect(left + width).toBeLessThanOrEqual(SCREEN.width - 84)
  })

  it('끝까지 가면 닫히고, 마지막 글자는 확인이다', async () => {
    const view = await open()
    await goTo(view, useTutorialStore.getState().run!.moves.length - 1)
    expect(view.getByText('확인')).toBeTruthy()
    await goOn(view)
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
  })

  it('시트는 처음 열리는 동작에서만 올라온다', async () => {
    const view = await open()
    const { moves } = useTutorialStore.getState().run!
    await goTo(view, moves.length - 1)
    const rising = moves.filter(({ scene }) => mockDemo.mock.calls.some(([props]) => props.scene === scene && props.rises))
    expect(rising.map(({ anchor }) => anchor)).toEqual<TutorialAnchor[]>(['party-time-band', 'party-weekly-time'])
  })

  it('다른 창이 서면 감추고, 닫히면 보던 동작에서 이어 간다', async () => {
    const view = await open()
    await goTo(view, 1)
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
    await goTo(view, 1)
    expect(motionsAround(view, 'tutorial-figure-frame')).toEqual([])
    expect(motionsAround(view, 'tutorial-bubble')).toEqual([])
    expect(motionsAround(view, 'tutorial-finger')).not.toEqual([])
  })

  it('같은 단계가 이어지는 동안 말풍선은 다음에 밝힌 곳을 가릴 때만 옮긴다', async () => {
    const view = await open()
    await goTo(view, 1)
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

  it('밝힐 곳을 3초 안에 찾지 못하면 닫아서 화면을 막은 채 남지 않는다', async () => {
    jest.mocked(measureTutorialAnchor).mockResolvedValue(null)
    const view = await open()
    expect(view.getByTestId('tutorial-layer')).toBeTruthy()
    await settle(3_000)
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
  })
})
