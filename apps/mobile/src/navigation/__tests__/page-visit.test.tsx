// 페이지를 떠나면 세부 상태가 처음으로 돌아가고, 방문 기록은 남는다.
//
// 탭 화면은 서로 언마운트하지 않는다. 그래서 다른 페이지에 다녀와도 화면 안 상태가 남았다. 이 파일은 떠난 페이지가 새로
// 마운트되는지, 하위 페이지가 위에 쌓였다 돌아올 때는 그대로인지를 마운트 수로 본다.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createNavigationContainerRef } from '@react-navigation/native'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { __resetThemeAppearanceForTest } from '../../theme/appearance-store'
import { resetBarStoreForTests } from '../../components/organisms/BottomBar/bar-store'
import { BAR_SETTLE_MS } from '../../components/organisms/BottomBar/bar-motion'
import { resetCurrentPageForTests } from '../current-page'
import { NavigationHarness } from './harness'
import { installMemoryPreferences } from './memory-preferences'
import { mountsOf, resetPageProbes } from './page-probe'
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

describe('옆 탭으로 옮기면 바 움직임이 끝난 뒤 떠난 페이지를 새로 그린다', () => {
  it('유틸리티 → 더보기 → 유틸리티 로 돌아오면 유틸리티는 처음 상태다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    expect(mountsOf('Utility')).toBe(1)

    await press('bar-group-settings')
    // 알약이 새 칸에 앉고 판이 다시 차는 동안 다시 마운트하면 바가 끊긴다.
    expect(mountsOf('Utility')).toBe(1)

    await 기다린다(BAR_SETTLE_MS)
    // 돌아오기 전에 새로 그려 둔다. 돌아올 때 옛 상태가 비치지 않는다.
    expect(mountsOf('Utility')).toBe(2)

    await press('bar-group-utility')
    await 기다린다(BAR_SETTLE_MS)
    expect(screen.getByTestId('probe-Utility')).toHaveTextContent('Utility 2')
    // 돌아왔다고 또 그리지는 않는다.
    expect(mountsOf('Utility')).toBe(2)
    expect(mountsOf('Settings')).toBe(2)
  })

  it('컨텐츠 → 보스 로 옮기면 컨텐츠를 새로 그리고, 보스는 처음 마운트 그대로다', async () => {
    await 앱을_켠다()
    await press('bar-group-schedule')
    await press('bar-sub-Content')
    await 기다린다(1000)
    const before = mountsOf('Content')

    await press('bar-sub-Boss')
    expect(mountsOf('Content')).toBe(before)

    await 기다린다(BAR_SETTLE_MS)
    expect(mountsOf('Content')).toBe(before + 1)
    expect(mountsOf('Boss')).toBe(1)
  })

  it('바 움직임이 끝나기 전에 돌아오면 새로 그리지 않는다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    await press('bar-group-settings')
    await press('bar-group-utility')
    await 기다린다(BAR_SETTLE_MS)

    // 돌아온 뒤에 새로 그리면 보던 화면이 처음으로 돌아가는 것이 보인다.
    expect(screen.getByTestId('probe-Utility')).toHaveTextContent('Utility 1')
    expect(mountsOf('Utility')).toBe(1)
  })
})

describe('하위 페이지가 위에 쌓였다 돌아오는 것은 떠난 것이 아니다', () => {
  it('더보기에서 테마를 열었다 닫아도 더보기는 그대로다', async () => {
    await 앱을_켠다()
    await press('bar-group-settings')
    expect(mountsOf('Settings')).toBe(1)

    await act(async () => {
      navigationRef?.navigate('SettingsTheme')
      await jest.advanceTimersByTimeAsync(1000)
    })
    await act(async () => {
      navigationRef?.goBack()
      await jest.advanceTimersByTimeAsync(1000)
    })
    expect(mountsOf('Settings')).toBe(1)
  })
})

describe('위에 층이 쌓이면 전환이 끝난 뒤 아래 페이지를 새로 그린다', () => {
  it('유틸리티에서 스케줄러로 가면 밀려 나가는 동안은 그대로 두고, ← 로 돌아오면 처음 상태다', async () => {
    await 앱을_켠다()
    await press('bar-group-utility')
    await press('bar-group-schedule')
    // 층이 밀려 들어오는 동안 아래 화면이 처음으로 돌아가는 것이 보이면 안 된다.
    expect(mountsOf('Utility')).toBe(1)

    await 기다린다(1000)
    expect(mountsOf('Utility')).toBe(2)

    await press('bar-back')
    await 기다린다(1000)
    expect(screen.getByTestId('probe-Utility')).toHaveTextContent('Utility 2')
    expect(mountsOf('Utility')).toBe(2)
  })

  it('← 로 빠지는 층의 페이지는 다시 그리지 않는다', async () => {
    await 앱을_켠다()
    await press('bar-group-schedule')
    await press('bar-sub-Boss')
    await 기다린다(1000)
    const before = mountsOf('Boss')

    await press('bar-back')
    await 기다린다(1000)
    expect(mountsOf('Boss')).toBe(before)
  })
})
