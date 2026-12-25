// 튜토리얼 층이 화면의 누름을 언제 막고 언제 비우는지, 다른 창이 섰을 때 비키는지, 캐릭터와 말풍선이 가만히 서는지를 본다.
import { act, fireEvent } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

import { neededTutorialTopics } from '@maple-routine/core/features/tutorial/eligibility'
import {
  __resetTutorialForTest,
  enterTutorial,
  holdTutorial,
  pressTutorial,
  useTutorialStore,
} from '@maple-routine/core/features/tutorial/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'

import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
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

const SCREEN = { width: 390, height: 844 }
const BUTTON = { left: 300, top: 400, width: 60, height: 40 }
const CENTER = { x: 330, y: 420 }

type View = Awaited<ReturnType<typeof renderOverlay>>

beforeEach(() => {
  jest.useFakeTimers()
  installFakePreferences()
  installNoopNativePorts()
  __resetTutorialForTest()
  jest.mocked(neededTutorialTopics).mockResolvedValue(['weekly-time'])
  jest.mocked(measureTutorialAnchor).mockResolvedValue(BUTTON)
})

afterEach(() => jest.useRealTimers())

/** 한 번에 넘기면 되풀이 타이머를 콜백 안에서 지울 때 가짜 타이머가 던진다. 나누어 넘긴다. */
async function settle(ms = 300): Promise<void> {
  for (let passed = 0; passed < ms; passed += 60) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(60)
    })
  }
}

async function open(ui = <TutorialHost />): Promise<View> {
  const view = await renderOverlay(ui)
  await act(() => enterTutorial('party-schedule'))
  await act(async () => {
    fireEvent(view.getByTestId('tutorial-layer'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, ...SCREEN } } })
  })
  await settle()
  return view
}

/** 화면의 그 점을 막이 덮고 있나. */
function isBlocked(view: View, { x, y }: { x: number; y: number }): boolean {
  return view.getAllByTestId('tutorial-blocker').some((node) => {
    const { left = 0, top = 0, right, bottom, width, height } = flattenStyle(node.props.style) as Record<string, number>
    const endX = right === undefined ? left + width! : SCREEN.width - right
    const endY = bottom === undefined ? top + height! : SCREEN.height - bottom
    return x >= left && x < endX && y >= top && y < endY
  })
}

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

describe('TutorialHost', () => {
  it('직접 누르는 단계는 밝힌 버튼만 눌리고, 설명 단계는 밝힌 버튼도 눌리지 않는다', async () => {
    const view = await open()
    expect(isBlocked(view, CENTER)).toBe(false)
    expect(isBlocked(view, { x: 100, y: 420 })).toBe(true)
    expect(isBlocked(view, { x: 330, y: 700 })).toBe(true)
    expect(view.queryByTestId('tutorial-next')).toBeNull()

    await act(async () => {
      pressTutorial('party-add')
      pressTutorial('party-repeat')
      pressTutorial('party-weekly-time')
    })
    await settle()
    expect(isBlocked(view, CENTER)).toBe(true)
    await act(async () => fireEvent.press(view.getByTestId('tutorial-next')))
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
  })

  // 앞 단계의 위치가 남은 동안 누르면 다음 버튼이 아니라 그 자리에 있던 것이 눌린다.
  it('다음 단계의 위치를 재는 동안은 모두 막는다', async () => {
    const view = await open()
    jest.mocked(measureTutorialAnchor).mockResolvedValue(null)
    await act(async () => void pressTutorial('party-add'))
    await settle()
    expect(isBlocked(view, CENTER)).toBe(true)
  })

  it('다른 창이 서면 감추고, 닫히면 보던 단계에서 이어 간다', async () => {
    const view = await open()
    await act(async () => void pressTutorial('party-add'))
    let release = (): void => undefined
    await act(async () => {
      release = holdTutorial()
    })
    expect(view.queryByTestId('tutorial-layer')).toBeNull()

    await act(async () => release())
    await settle()
    expect(view.getByTestId('tutorial-layer')).toBeTruthy()
    expect(useTutorialStore.getState().run?.index).toBe(1)
  })

  it('캐릭터와 말풍선은 움직이지 않고 다음 위치에 바로 선다', async () => {
    const view = await open()
    expect(motionsAround(view, 'tutorial-figure-frame')).toEqual([])
    expect(motionsAround(view, 'tutorial-bubble')).toEqual([])
    expect(motionsAround(view, 'tutorial-finger')).not.toEqual([])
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

  it('가리킬 버튼을 3초 안에 찾지 못하면 닫아서 화면을 막은 채 남지 않는다', async () => {
    jest.mocked(measureTutorialAnchor).mockResolvedValue(null)
    const view = await open()
    expect(view.getByTestId('tutorial-layer')).toBeTruthy()
    await settle(3_000)
    expect(view.queryByTestId('tutorial-layer')).toBeNull()
  })

  it('둘이 서면 나중에 선 것만 그린다. 메뉴는 따로 창을 띄워 셸의 것이 그 뒤로 숨는다', async () => {
    const view = await open(
      <>
        <TutorialHost />
        <TutorialHost />
      </>,
    )
    expect(view.getAllByTestId('tutorial-layer')).toHaveLength(1)
  })
})
