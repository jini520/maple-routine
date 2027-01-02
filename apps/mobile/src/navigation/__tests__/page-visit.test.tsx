// 페이지를 떠나면 세부 상태가 처음으로 돌아가고, 방문 기록은 남는다.
//
// 탭 화면은 서로 언마운트하지 않는다. 그래서 떠난 페이지의 상태만 처음 값으로 돌린다. 다시 마운트해서 비우면 되풀이할수록 앱이
// 느려지므로, 어느 경우에도 마운트 수가 늘지 않는지 함께 본다.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createNavigationContainerRef } from '@react-navigation/native'
import { Dimensions } from 'react-native'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { __resetThemeAppearanceForTest } from '../../theme/appearance-store'
import { resetBarStoreForTests } from '../../components/organisms/BottomBar/bar-store'
import { BAR_SETTLE_MS } from '../../components/organisms/BottomBar/bar-motion'
import { resetCurrentPageForTests } from '../current-page'
import { NavigationHarness } from './harness'
import { installMemoryPreferences } from './memory-preferences'
import { changeProbe, mountsOf, rendersOf, resetPageProbes, valuesOf, widthsWhenShown } from './page-probe'
import type { RootStackParamList } from '../routes'

jest.mock('../../app/utility/UtilityScreen', () => ({
  UtilityScreen: (jest.requireActual('./page-probe') as typeof import('./page-probe')).pageProbe('Utility'),
}))
jest.mock('../../app/settings/SettingsScreen', () => ({
  SettingsScreen: (jest.requireActual('./page-probe') as typeof import('./page-probe')).pageProbe('Settings'),
}))
jest.mock('../../app/content-scheduler/ContentScreen', () => ({
  ContentScreen: (jest.requireActual('./page-probe') as typeof import('./page-probe')).pageProbe('Content'),
}))
jest.mock('../../app/boss-scheduler/BossScreen', () => ({
  BossScreen: (jest.requireActual('./page-probe') as typeof import('./page-probe')).pageProbe('Boss'),
}))

type ContainerRef = React.ComponentProps<typeof NavigationHarness>['navigationRef']

let navigationRef: ContainerRef

beforeEach(() => {
  jest.useFakeTimers()
  installMemoryPreferences()
  resetBarStoreForTests()
  resetCurrentPageForTests()
  resetPageProbes()
  useAppEntryStore.setState({ stage: 'ready' })
  navigationRef = createNavigationContainerRef<RootStackParamList>() as ContainerRef
})

afterEach(() => {
  useAppEntryStore.setState({ stage: 'signIn' })
  __resetThemeAppearanceForTest()
  jest.useRealTimers()
})

async function 앱을_켠다(): Promise<void> {
  await act(async () => {
    render(<NavigationHarness navigationRef={navigationRef} />)
  })
}

async function press(testID: string): Promise<void> {
  await act(async () => {
    fireEvent(screen.getByTestId(testID), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    await jest.advanceTimersByTimeAsync(16)
  })
}

async function 기다린다(ms: number): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms)
  })
}

async function 바꾼다(page: string): Promise<void> {
  await act(async () => changeProbe(page))
  expect(screen.getByTestId(`probe-${page}`, { includeHiddenElements: true })).toHaveTextContent('바꿈')
}

function 상태(page: string): string {
  return screen.getByTestId(`probe-${page}`, { includeHiddenElements: true }).props.children as string
}

describe('옆 탭으로 옮기면 바 움직임이 끝난 뒤 떠난 페이지를 처음 값으로 돌린다', () => {
  it('유틸리티 → 더보기 → 유틸리티 로 돌아오면 유틸리티는 처음 상태다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    await 바꾼다('Utility')

    await press('bar-group-settings')
    // 알약이 새 칸에 앉고 판이 다시 차는 동안 다시 그리면 바가 끊긴다.
    expect(상태('Utility')).toBe('바꿈')

    await 기다린다(BAR_SETTLE_MS)
    // 돌아오기 전에 돌려 둔다. 돌아올 때 옛 상태가 비치지 않는다.
    expect(상태('Utility')).toBe('처음')

    await press('bar-group-utility')
    await 기다린다(BAR_SETTLE_MS)
    expect(상태('Utility')).toBe('처음')
    expect(mountsOf('Utility')).toBe(1)
    expect(mountsOf('Settings')).toBe(1)
  })

  it('컨텐츠 → 보스 로 옮기면 컨텐츠만 돌리고, 들어간 보스는 그대로다', async () => {
    await 앱을_켠다()
    await press('bar-group-schedule')
    await press('bar-sub-Content')
    await 기다린다(1000)
    await 바꾼다('Content')

    await press('bar-sub-Boss')
    await 바꾼다('Boss')
    expect(상태('Content')).toBe('바꿈')

    await 기다린다(BAR_SETTLE_MS)
    expect(상태('Content')).toBe('처음')
    expect(상태('Boss')).toBe('바꿈')
    expect(mountsOf('Content')).toBe(1)
  })

  it('바 움직임이 끝나기 전에 돌아오면 돌리지 않는다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    await 바꾼다('Utility')
    await press('bar-group-settings')
    await press('bar-group-utility')
    await 기다린다(BAR_SETTLE_MS)

    // 돌아온 뒤에 돌리면 보던 화면이 처음으로 돌아가는 것이 보인다.
    expect(상태('Utility')).toBe('바꿈')
  })

  it('몇 번을 오가도 다시 마운트하지 않는다', async () => {
    await 앱을_켠다()
    for (let round = 0; round < 3; round += 1) {
      await press('bar-group-utility')
      await 기다린다(BAR_SETTLE_MS)
      await press('bar-group-settings')
      await 기다린다(BAR_SETTLE_MS)
    }
    expect(mountsOf('Utility')).toBe(1)
    expect(mountsOf('Settings')).toBe(1)
  })
})

describe('아무것도 바꾸지 않은 페이지', () => {
  it('떠나도 다시 그리지 않는다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    await 기다린다(BAR_SETTLE_MS)
    await press('bar-group-settings')
    const before = rendersOf('Utility')

    await 기다린다(BAR_SETTLE_MS)

    expect(rendersOf('Utility')).toBe(before)
  })
})

describe('화면을 돌리면', () => {
  it('보이는 탭이 새 폭으로 나갈 때 가려진 탭은 아직 옛 폭이다', async () => {
    const 세로 = { width: 834, height: 1194, scale: 2, fontScale: 1 }
    const 가로 = { width: 1194, height: 834, scale: 2, fontScale: 1 }
    await act(async () => Dimensions.set({ window: 세로, screen: 세로 }))
    await 앱을_켠다()
    await press('bar-group-utility')
    await 기다린다(BAR_SETTLE_MS)
    await press('bar-group-settings')
    await 기다린다(BAR_SETTLE_MS)

    await act(async () => Dimensions.set({ window: 가로, screen: 가로 }))

    expect(widthsWhenShown('Settings').get('Settings')).toBe(가로.width)
    expect(widthsWhenShown('Settings').get('Utility')).toBe(세로.width)
    await 기다린다(2000)
    expect(widthsWhenShown('Utility').get('Utility')).toBe(가로.width)
  })
})

describe('하위 페이지가 위에 쌓였다 돌아오는 것은 떠난 것이 아니다', () => {
  it('더보기에서 테마를 열었다 닫아도 더보기는 그대로다', async () => {
    await 앱을_켠다()
    await press('bar-group-settings')
    await 바꾼다('Settings')

    await act(async () => {
      navigationRef?.navigate('SettingsTheme')
      await jest.advanceTimersByTimeAsync(1000)
    })
    await act(async () => {
      navigationRef?.goBack()
      await jest.advanceTimersByTimeAsync(1000)
    })
    expect(상태('Settings')).toBe('바꿈')
  })
})

describe('위에 층이 쌓이면 전환이 끝난 뒤 아래 페이지를 처음 값으로 돌린다', () => {
  it('유틸리티에서 스케줄러로 가면 밀려 나가는 동안은 그대로 두고, ← 로 돌아오면 처음 상태다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    await 바꾼다('Utility')
    await press('bar-group-schedule')
    // 층이 밀려 들어오는 동안 아래 화면이 처음으로 돌아가는 것이 보이면 안 된다.
    expect(상태('Utility')).toBe('바꿈')

    await 기다린다(1000)
    expect(상태('Utility')).toBe('처음')

    await press('bar-back')
    await 기다린다(1000)
    expect(상태('Utility')).toBe('처음')
    expect(mountsOf('Utility')).toBe(1)
  })

  it('← 로 빠지는 층의 페이지는 돌리지 않는다', async () => {
    await 앱을_켠다()
    await press('bar-group-schedule')
    await press('bar-sub-Boss')
    await 기다린다(1000)
    await 바꾼다('Boss')

    await press('bar-back')
    await 기다린다(1000)
    // 밀려 나가는 동안 처음으로 돌아가는 것이 보이면 안 된다.
    expect(valuesOf('Boss')).toEqual(['처음', '바꿈'])
    expect(mountsOf('Boss')).toBe(1)
  })
})
