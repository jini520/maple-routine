// iOS 가장자리 스와이프로 층을 빼는 동안 바가 무엇을 그리는가.
//
// 스와이프는 네이티브가 먼저 화면을 빼고, 손을 뗀 뒤 화면이 다 빠지고 나서야 `onDismissed` 로 알린다. 그때까지 층은
// react-navigation 상태의 맨 위에 남는다. 바가 상태만 보면 화면 전환이 다 끝난 뒤에야 바뀐다.
//
// jest 에는 네이티브 제스처가 없다. 그래서 react-native-screens 가 스와이프 동안 그 화면에 보내는 이벤트를 차례대로
// 직접 보낸다. 시작할 때 `onWillDisappear`, 취소하면 `onGestureCancel`, 다 빠지면 `onDismissed` 다(`RNSScreen.mm`).
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createNavigationContainerRef } from '@react-navigation/native'

import { useAppEntryStore } from '../../features/app-entry/store'
import { __resetThemeAppearanceForTest } from '../../theme/appearance-store'
import { resetBarStoreForTests } from '../../components/organisms/BottomBar/bar-store'
import { getCurrentPage, resetCurrentPageForTests } from '../current-page'
import { resetLayerSwipeForTests } from '../layer-swipe'
import { NavigationHarness } from './harness'
import { installMemoryPreferences } from './memory-preferences'
import type { LayerRouteName, RootStackParamList } from '../routes'

type ContainerRef = React.ComponentProps<typeof NavigationHarness>['navigationRef']

let navigationRef: ContainerRef

beforeEach(() => {
  jest.useFakeTimers()
  installMemoryPreferences()
  resetBarStoreForTests()
  resetCurrentPageForTests()
  resetLayerSwipeForTests()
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
    await jest.advanceTimersByTimeAsync(1000)
  })
}

/** 층 화면의 네이티브 화면. react-native-screens 가 라우트 키를 `screenId` 로 싣는다. */
function 층_화면(layer: LayerRouteName): Parameters<typeof fireEvent>[0] {
  const [node] = screen.container.queryAll(
    (instance) =>
      instance.type === 'RNSScreen' &&
      typeof instance.props.screenId === 'string' &&
      instance.props.screenId.startsWith(`${layer}-`),
  )
  if (node === undefined) throw new Error(`${layer} 층 화면이 없다`)
  return node
}

/** 네이티브가 그 층 화면에 이벤트 하나를 보낸다. */
async function 네이티브가_보낸다(layer: LayerRouteName, event: string, nativeEvent: object = {}): Promise<void> {
  await act(async () => {
    fireEvent(층_화면(layer), event, { nativeEvent })
    await jest.advanceTimersByTimeAsync(16)
  })
}

/** 바가 그룹 행을 그리는가. 하위 행에는 ← 가 서고 그룹 칸이 없다. */
function 바가_그룹_행이다(): boolean {
  return screen.queryByTestId('bar-group-schedule') !== null && screen.queryByTestId('bar-back') === null
}

describe('스와이프를 시작하면 바가 곧바로 아래 층의 행을 그린다', () => {
  it('스케줄러에서 밀기 시작하면 그룹 행이 되고, 다 빠질 때까지 지금 페이지는 그대로다', async () => {
    await 앱을_켠다()
    await press('bar-group-schedule')
    const sub = getCurrentPage()
    expect(바가_그룹_행이다()).toBe(false)

    await 네이티브가_보낸다('ScheduleSubs', 'willDisappear')
    // ← 를 누를 때처럼 화면이 빠지는 동안 바가 함께 바뀐다.
    expect(바가_그룹_행이다()).toBe(true)
    // 아직 층이 빠지지 않았다. 페이지를 떠나 새로 그리는 일은 층이 실제로 빠질 때 한다.
    expect(getCurrentPage()).toBe(sub)

    await 네이티브가_보낸다('ScheduleSubs', 'dismissed', { dismissCount: 1 })
    expect(바가_그룹_행이다()).toBe(true)
    expect(getCurrentPage()).toBe('Today')
  })

  it('스와이프를 취소하면 원래 행으로 돌아온다', async () => {
    await 앱을_켠다()
    await press('bar-group-ledger')
    await 네이티브가_보낸다('LedgerSubs', 'willDisappear')
    expect(바가_그룹_행이다()).toBe(true)

    await 네이티브가_보낸다('LedgerSubs', 'gestureCancel')
    expect(바가_그룹_행이다()).toBe(false)
    expect(screen.getByTestId('bar-back')).toBeOnTheScreen()
  })
})

describe('스와이프가 아닌 closing 에는 바가 그대로다', () => {
  it('하위 페이지가 위에 쌓일 때 아래 층이 받는 closing 에는 하위 행을 지킨다', async () => {
    await 앱을_켠다()
    await press('bar-group-schedule')

    await act(async () => {
      navigationRef?.navigate('SettingsTheme')
      await jest.advanceTimersByTimeAsync(16)
    })
    // 루트 스택에 하위 페이지가 쌓이면 iOS 는 안쪽 층 화면에도 사라진다고 알린다.
    await 네이티브가_보낸다('ScheduleSubs', 'willDisappear')
    await act(async () => {
      navigationRef?.goBack()
      await jest.advanceTimersByTimeAsync(1000)
    })

    // 돌아오면 바가 다시 보인다. 그때 그룹 행이면 하위 페이지를 열고 닫을 때마다 바가 그룹 행으로 바뀌어 있다.
    expect(바가_그룹_행이다()).toBe(false)
  })
})
