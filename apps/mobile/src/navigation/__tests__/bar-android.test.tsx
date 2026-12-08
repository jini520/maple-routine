// 안드로이드 하단바(`BottomBar.android.tsx`)가 규칙대로 도는가. jest 는 플랫폼 파일 가운데 iOS 파일을 고르므로, 바 모듈을
// 안드로이드 파일로 바꿔 끼운다.
//
// 바의 모습(행 · ← 원 · 선택 칸 · 알약)은 워크릿이 공유값으로 바꾸고 JS 는 그때 다시 그리지 않는다. 그래서 접근성 상태가 아니라
// 애니메이션 스타일(`getAnimatedStyle`)로 본다.
import { act, fireEvent, render as renderNow, screen } from '@testing-library/react-native'
import { Platform, View } from 'react-native'
import { getAnimatedStyle } from 'react-native-reanimated'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useBarOrderStore } from '@maple-routine/core/features/bar-order/store'
import { BAR_GROUPS, DEFAULT_BAR_ORDER } from '@maple-routine/core/navigation/bar-groups'
import { setSystemBarsPort } from '@maple-routine/core/native/ports'
import { buttonNavigationSystemBarsPort, noopSystemBarsPort } from '@maple-routine/core/native/__tests__/fake-native-ports'

import jobThemes from '../../data/job-themes.json'
import type { ThemeDefinition, ThemeName } from '../../types/theme'
import { BAR_PADDING, BAR_SIDE_MARGIN, resolveBarRowLayout } from '../../lib/bottom-bar-metrics'
import { BottomBar } from '../../components/organisms/BottomBar/BottomBar.android'
import { resolveBarColors } from '../../components/organisms/BottomBar/bar-colors'
import { resetBarStoreForTests } from '../../components/organisms/BottomBar/bar-store'
import type { BarNavigation } from '../../components/organisms/BottomBar/bar-types'
import { __resetThemeAppearanceForTest, setThemeAppearance } from '../../theme/appearance-store'
import { ThemeProvider } from '../../theme/ThemeProvider'
import type { TabRouteName } from '../routes'
import { __resetScrollToTopForTest } from '../scroll-to-top'
import { NavigationHarness } from './harness'
import { installMemoryPreferences } from './memory-preferences'

jest.mock('../../components/organisms/BottomBar/BottomBar', () =>
  jest.requireActual('../../components/organisms/BottomBar/BottomBar.android'),
)

const 원래플랫폼 = Platform.OS

beforeEach(() => {
  jest.useFakeTimers()
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true, writable: true })
  installMemoryPreferences()
  resetBarStoreForTests()
  __resetScrollToTopForTest()
  useAppEntryStore.setState({ stage: 'ready' })
  useBarOrderStore.setState({ order: DEFAULT_BAR_ORDER })
})

afterEach(() => {
  useAppEntryStore.setState({ stage: 'signIn' })
  __resetThemeAppearanceForTest()
  setSystemBarsPort(noopSystemBarsPort)
  Object.defineProperty(Platform, 'OS', { value: 원래플랫폼, configurable: true, writable: true })
  jest.useRealTimers()
})

/** 탭 전환과 스프링을 끝까지 흘려보내는 함수. */
async function settle(): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000)
  })
}

/** 보이지 않는 행도 찾는다. 행은 모두 마운트돼 있고 보이는 행이 아니면 접근성에서 숨는다. */
const ALL = { includeHiddenElements: true }

/** 칸이 받는 접근성 동작으로 누른다. 손가락과 같은 워크릿을 지난다. */
async function press(testID: string): Promise<void> {
  await act(async () => {
    fireEvent(screen.getByTestId(testID), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
  })
  await settle()
}

/** 그 칸을 손가락으로 두드린다. 바 전체의 누르기 제스처가 닿은 순간부터 뗀 순간까지 받는다. */
async function tap(testID: string): Promise<void> {
  const x = tapPosition(testID)
  await act(async () => {
    fireGestureHandler(getByGestureTestId('bar-tap'), [
      { state: State.BEGAN, x, y: 10 },
      { state: State.END, x, y: 10 },
    ])
  })
  await settle()
}

function opacityOf(testID: string): unknown {
  return getAnimatedStyle(screen.getByTestId(testID, ALL)).opacity
}

/** 바가 보이는 모습. 행 · ← 원 · 선택 칸을 한 번에 본다. */
function shownBar(row: 'group' | 'schedule' | 'ledger', selected: string): void {
  for (const key of ['group', 'schedule', 'ledger']) {
    expect([key, opacityOf(`bar-row-${key}`)]).toEqual([key, key === row ? 1 : 0])
  }
  expect(opacityOf('bar-back-circle')).toBe(row === 'group' ? 0 : 1)
  expect(opacityOf(`${selected}-on`)).toBe(1)
}

function fakeNavigation(): jest.Mocked<BarNavigation> {
  return { openLayer: jest.fn(), goBack: jest.fn() }
}

/** 내비게이터 없이 바만 그린다. `page` 는 테스트가 직접 바꾼다. */
async function renderBar(navigation: BarNavigation, page: TabRouteName = 'Today', pageBelow: TabRouteName | null = null) {
  const bar = (next: TabRouteName, below: TabRouteName | null) => (
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 59, left: 0, right: 0, bottom: 34 } }}
    >
      <ThemeProvider>
        <BottomBar page={next} pageBelow={below} navigation={navigation} />
      </ThemeProvider>
    </SafeAreaProvider>
  )
  const view = await renderNow(bar(page, pageBelow))
  await settle()
  return {
    setPage: async (next: TabRouteName, below: TabRouteName | null = pageBelow) => {
      await act(async () => {
        view.rerender(bar(next, below))
      })
      await settle()
    },
  }
}

function styleOf(testID: string): Record<string, unknown> {
  return Object.assign({}, ...[screen.getByTestId(testID, ALL).props.style].flat(2)) as Record<string, unknown>
}

/** 행 바의 시작에서 그 칸 가운데까지. 칸 상자는 알약 길이만큼 넓고 가운데에 선다. */
function centerOf(testID: string): number {
  const style = styleOf(testID)
  return (style.left as number) + (style.width as number) / 2
}

/** 제스처가 받는 자리. 바 상자 시작에서 잰다. 하위 행 바는 ← 자리만큼 뒤에서 시작한다. */
function tapPosition(testID: string): number {
  if (testID.startsWith('bar-group-')) return centerOf(testID)
  const fullLengthPx = styleOf('bar-content').width as number
  const subRow = resolveBarRowLayout({ fullLengthPx, groupSlots: BAR_GROUPS.length, sub: true, paddingPx: BAR_PADDING })
  return subRow.offsetPx + centerOf(testID)
}

/** 알약 상자의 시작. 알약이 선 칸 가운데에서 알약 길이의 반만큼 앞이다. */
function pillStart(): number {
  const transform = getAnimatedStyle(screen.getByTestId('bar-pill')).transform as { translateX: number }[]
  return transform[0].translateX
}

/** 그 칸에 알약이 섰을 때 알약 상자의 시작. 그룹 행 칸만 쓴다. */
function pillStartAt(testID: string): number {
  return centerOf(testID) - (styleOf(testID).width as number) / 2
}

/**
 * 제스처의 닿은 순간 · 뗀 순간 처리기. `fireGestureHandler` 는 빠진 상태를 채워 늘 뗀 순간까지 보내므로, 누르고 있는 동안을
 * 보려면 처리기를 직접 부른다.
 */
function tapHandlers(): { onBegin: (event: never) => void; onFinalize: (event: never, success: boolean) => void } {
  const { onBegin, onFinalize } = getByGestureTestId('bar-tap').handlers
  if (onBegin === undefined || onFinalize === undefined) throw new Error('바 제스처에 닿은 순간 · 뗀 순간 처리기가 없다')
  return { onBegin, onFinalize } as never
}

async function touchDown(testID: string): Promise<void> {
  const x = tapPosition(testID)
  await act(async () => {
    tapHandlers().onBegin({ x, y: 10 } as never)
  })
  await settle()
}

async function release(testID: string, success: boolean): Promise<void> {
  const x = tapPosition(testID)
  await act(async () => {
    tapHandlers().onFinalize({ x, y: success ? 10 : 200 } as never, success)
  })
  await settle()
}

describe('누른 결과는 페이지가 바뀌기 전에 바에 선다', () => {
  // 바의 모습을 JS 가 다시 그린 뒤에 바꾸면 새 페이지를 그리는 JS 일 뒤로 밀린다. 내비게이션이 아무것도 하지 않아도 바는 바뀌어야 한다.
  it('하위가 있는 그룹을 누르면 그 자리에서 하위 행 · ← 원 · 첫 하위가 서고 이동을 보낸다', async () => {
    const navigation = fakeNavigation()
    await renderBar(navigation)
    shownBar('group', 'bar-group-today')

    await tap('bar-group-schedule')

    shownBar('schedule', 'bar-sub-Appointments')
    expect(navigation.openLayer).toHaveBeenCalledTimes(1)
    expect(navigation.openLayer.mock.calls[0][1]).toBe('Appointments')
  })

  it('← 를 누르면 그 자리에서 들어오기 전 행과 칸으로 돌아가고 한 단 올라간다', async () => {
    const navigation = fakeNavigation()
    const bar = await renderBar(navigation, 'Boss', 'Utility')
    shownBar('schedule', 'bar-sub-Boss')

    await press('bar-back')

    shownBar('group', 'bar-group-utility')
    expect(navigation.goBack).toHaveBeenCalledTimes(1)
    await bar.setPage('Utility', null)
    shownBar('group', 'bar-group-utility')
  })

  // 첫 이동의 페이지가 둘째 누름 뒤에 돌아오면, 그 페이지로 바를 맞추는 순간 바가 앞 모습으로 되돌아간다.
  it('빠르게 이어 누르면 늦게 온 앞 이동의 페이지로 되돌아가지 않는다', async () => {
    const navigation = fakeNavigation()
    const bar = await renderBar(navigation)

    await tap('bar-group-schedule')
    await tap('bar-sub-Boss')
    shownBar('schedule', 'bar-sub-Boss')

    await bar.setPage('Appointments', 'Today')
    shownBar('schedule', 'bar-sub-Boss')
    await bar.setPage('Boss', 'Today')
    shownBar('schedule', 'bar-sub-Boss')
  })

  it('바 밖에서 페이지가 바뀌면 바가 그 페이지를 따라간다', async () => {
    const bar = await renderBar(fakeNavigation())

    await bar.setPage('Cashbook', 'Today')
    shownBar('ledger', 'bar-sub-Cashbook')
    await bar.setPage('Settings', null)
    shownBar('group', 'bar-group-settings')
  })
})

describe('실제 내비게이터 위에서', () => {
  it('그룹 · 하위 · ← 를 차례로 누르면 화면과 바가 함께 따라간다', async () => {
    await renderNow(<NavigationHarness />)
    await settle()

    await press('bar-group-schedule')
    await settle()
    expect(screen.getByTestId('screen-Appointments')).toBeTruthy()
    shownBar('schedule', 'bar-sub-Appointments')

    await press('bar-sub-Boss')
    await settle()
    expect(screen.getByTestId('screen-Boss')).toBeTruthy()
    shownBar('schedule', 'bar-sub-Boss')

    await press('bar-back')
    await settle()
    expect(screen.getByTestId('screen-Today')).toBeTruthy()
    shownBar('group', 'bar-group-today')

    // 그룹은 마지막에 본 하위로 다시 들어간다.
    await press('bar-group-schedule')
    await settle()
    expect(screen.getByTestId('screen-Boss')).toBeTruthy()
    shownBar('schedule', 'bar-sub-Boss')
  })

  // RN 은 React 커밋을 JS 작업이 끝날 때 화면에 넘긴다. 이동은 새 페이지의 효과까지 한 작업으로 이어져서 페이지가 늦게 붙는다.
  // `setNativeProps` 커밋은 곧바로 넘기면서 앞의 커밋도 함께 넘긴다.
  it('페이지가 바뀐 커밋에서만 빈 뷰에 setNativeProps 를 부른다', async () => {
    const calls: unknown[] = []
    const spy = jest.spyOn(View.prototype as unknown as { setNativeProps: () => void }, 'setNativeProps')
    spy.mockImplementation(function (this: { props: { testID?: string } }) {
      calls.push(this.props.testID)
    })
    try {
      await renderNow(<NavigationHarness />)
      await settle()
      calls.length = 0

      await press('bar-group-today')
      await settle()
      expect(calls).not.toContain('bar-commit-nudge')

      await press('bar-group-utility')
      await settle()
      expect(screen.getByTestId('screen-Utility')).toBeTruthy()
      expect(calls).toContain('bar-commit-nudge')
    } finally {
      spy.mockRestore()
    }
  })
})

describe('누르는 순간과 뗀 순간', () => {
  // 바 전체가 누르기 제스처 하나를 받는다. 자리는 바 상자 시작에서 잰다. 그룹 행 바는 바 상자 시작에서 시작한다.
  it('같은 행의 다른 칸을 누르면 손을 떼기 전에 알약이 그 칸으로 간다', async () => {
    const navigation = fakeNavigation()
    await renderBar(navigation)

    await touchDown('bar-group-utility')

    expect(pillStart()).toBeCloseTo(pillStartAt('bar-group-utility'), 0)
    expect(navigation.openLayer).not.toHaveBeenCalled()
    shownBar('group', 'bar-group-today')
  })

  // 하위가 있는 그룹은 손을 떼면 행이 바뀌고, 선택 칸은 이동이 없다. 둘 다 누르는 동안 알약이 갈 곳이 없다.
  it.each([
    ['하위가 있는 그룹', 'bar-group-schedule'],
    ['선택 칸', 'bar-group-today'],
  ])('%s을 누르는 동안에는 알약이 움직이지 않는다', async (_name, testID) => {
    await renderBar(fakeNavigation())
    const before = pillStart()

    await touchDown(testID)

    expect(pillStart()).toBe(before)
  })

  it('바 밖으로 나가 누름이 풀리면 알약이 선택 칸으로 돌아오고 이동하지 않는다', async () => {
    const navigation = fakeNavigation()
    await renderBar(navigation)

    await touchDown('bar-group-utility')
    await release('bar-group-utility', false)

    expect(pillStart()).toBeCloseTo(pillStartAt('bar-group-today'), 0)
    expect(navigation.openLayer).not.toHaveBeenCalled()
    shownBar('group', 'bar-group-today')
  })

  it('누른 칸에서 떼면 그 칸이 활성이 되고 그 페이지로 간다', async () => {
    const navigation = fakeNavigation()
    await renderBar(navigation)

    await tap('bar-group-utility')
    await settle()

    expect(navigation.openLayer).toHaveBeenCalledWith('Groups', 'Utility')
    shownBar('group', 'bar-group-utility')
    expect(pillStart()).toBeCloseTo(pillStartAt('bar-group-utility'), 0)
  })

  it('하위 행에서 ← 자리를 두드리면 한 단 올라간다', async () => {
    const navigation = fakeNavigation()
    await renderBar(navigation, 'Boss', 'Utility')

    await act(async () => {
      fireGestureHandler(getByGestureTestId('bar-tap'), [
        { state: State.BEGAN, x: 10, y: 10 },
        { state: State.END, x: 10, y: 10 },
      ])
    })
    await settle()

    expect(navigation.goBack).toHaveBeenCalledTimes(1)
    shownBar('group', 'bar-group-utility')
  })
})

describe('자리와 판', () => {
  // 3버튼 내비게이션 바는 버튼 줄 전체가 인셋이라, 안전영역 바로 위에 서면 바가 버튼 줄에 붙는다(#984).
  // 띄우는 높이는 좌우 최소 여백과 같아 바가 세 방향에서 같은 간격으로 뜬다.
  it('3버튼 내비게이션 바가 있으면 안전영역 위 21 에 선다', async () => {
    setSystemBarsPort(buttonNavigationSystemBarsPort)
    await renderNow(<NavigationHarness />)
    await settle()

    expect(styleOf('bottom-bar').bottom).toBe(34 + BAR_SIDE_MARGIN)
  })

  it('3버튼 내비게이션 바가 없으면 안전영역 바로 위에 선다', async () => {
    await renderNow(<NavigationHarness />)
    await settle()

    expect(styleOf('bottom-bar').bottom).toBe(34)
  })

  // 안드로이드에는 유리가 없고 흉내 내지 않는다. 바 판과 ← 판은 불투명 판에 그림자이고, 쉬는 알약은 테마 `pill` 색 판이다.
  it('바 · ← 판은 불투명 판이고 쉬는 알약은 pill 색 판이다', async () => {
    const definition = (jobThemes as Record<ThemeName, ThemeDefinition>)['엔젤릭버스터']
    setThemeAppearance('엔젤릭버스터', definition)
    await renderBar(fakeNavigation())
    const colors = resolveBarColors(definition)

    for (const testID of ['bar-plate', 'bar-sub-plate', 'bar-back-plate']) {
      expect([testID, styleOf(testID).backgroundColor]).toEqual([testID, colors.bar])
      expect(styleOf(testID).boxShadow).toEqual(expect.any(String))
      // `elevation` 을 함께 쓰면 안드로이드에서 그림자가 두 번 그려진다.
      expect(styleOf(testID).elevation).toBeUndefined()
    }
    expect(styleOf('bar-pill-plate').backgroundColor).toBe(colors.pill)
    expect(screen.queryByTestId('bar-glass')).toBeNull()
  })
})
