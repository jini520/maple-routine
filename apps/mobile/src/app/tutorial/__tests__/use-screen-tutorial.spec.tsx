// 화면의 튜토리얼이 화면 전환이 끝난 뒤에 시작하는가. 화면이 처음 그려질 때는 전환이 시작했다는 신호가 아직 오지 않아서, 전환 중이 아닌 것으로
// 보면 미끄러져 들어오는 화면 위에 첫 화면이 뜬다.
import { NavigationContext } from '@react-navigation/native'
import { act, render } from '@testing-library/react-native'

import { 초점가짜 } from '../../../hooks/__tests__/screen-focus-fake'
import { useScreenTutorial } from '../use-screen-tutorial'

const mockPage = jest.fn<void, [string, { ready: boolean }]>()
jest.mock('@maple-routine/core/features/tutorial/use-tutorial-page', () => ({
  useTutorialPage: (page: string, state: { ready: boolean }) => mockPage(page, state),
}))
jest.mock('../use-tutorial-layout', () => ({ useTutorialLayout: () => 'app' }))

function Screen(): null {
  useScreenTutorial('boss-manage', { ready: true })
  return null
}

const isReady = (): boolean => mockPage.mock.lastCall![1].ready

async function push(): Promise<ReturnType<typeof 초점가짜>> {
  const stack = 초점가짜(true)
  await render(
    <NavigationContext.Provider value={초점가짜(true, stack).navigation as never}>
      <Screen />
    </NavigationContext.Provider>,
  )
  return stack
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

it('새로 연 화면은 전환이 끝난 뒤에 시작한다', async () => {
  const stack = await push()
  expect(isReady()).toBe(false)
  await stack.보내기('transitionStart')
  expect(isReady()).toBe(false)
  await stack.보내기('transitionEnd')
  expect(isReady()).toBe(true)
})

it('탭처럼 전환이 없는 화면은 잠시 뒤에 시작한다', async () => {
  await push()
  await act(async () => jest.advanceTimersByTime(1000))
  expect(isReady()).toBe(true)
})
