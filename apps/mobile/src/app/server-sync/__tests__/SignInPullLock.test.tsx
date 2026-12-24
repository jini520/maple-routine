import { act, fireEvent } from '@testing-library/react-native'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import {
  beginSignInPull,
  endSignInPull,
  signInPullReporter,
  useSignInPullStore,
} from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import { SignInPullLock } from '../SignInPullLock'

afterEach(() => endSignInPull())

describe('SignInPullLock', () => {
  it('로그인 화면의 로그인이 아니면 그리지 않는다', async () => {
    const view = await renderOverlay(<SignInPullLock />)

    expect(view.queryByTestId('sign-in-pull-lock')).toBeNull()
  })

  // 받는 양이 한 번의 응답에 들어 건수와 막대를 보일 시간이 없다.
  it('넥슨 로그인을 확인하는 동안 첫 줄이 돌고 받기는 대기이며, 받기를 시작하면 받기 줄이 돈다. 건수와 막대는 없다', async () => {
    beginSignInPull('nexon')
    const view = await renderOverlay(<SignInPullLock />)

    expect(view.getByText('기록을 받고 있어요')).toBeTruthy()
    expect(view.getByText('다 받으면 앱이 열려요')).toBeTruthy()
    expect(view.getByText('넥슨 로그인 확인')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-0-run')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-1-wait')).toBeTruthy()

    await act(async () => signInPullReporter.pulling())

    expect(view.getByTestId('sign-in-pull-step-0-done')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-1-run')).toBeTruthy()
    expect(view.queryByTestId('sign-in-pull-step-2-wait')).toBeNull()
    expect(view.queryByText(/건$|%$/)).toBeNull()
    expect(view.queryByLabelText('닫기')).toBeNull()
  })

  // 닫으면 받은 데까지로 앱을 연다. 남은 기록은 평소의 동기화가 받는다.
  it('받다가 멈추면 실패 패널로 바뀌고, 다시 시도와 X 가 받기에 사용자의 고름을 넘긴다', async () => {
    beginSignInPull('nexon')
    signInPullReporter.pulling()
    const retried = signInPullReporter.failed()
    const view = await renderOverlay(<SignInPullLock />)

    expect(view.getByText('기록을 받지 못했습니다')).toBeTruthy()
    expect(view.getByText('네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 앱을 열고 뒤에서 이어 받습니다.')).toBeTruthy()
    fireEvent.press(view.getByText('다시 시도'))
    await expect(retried).resolves.toBe('retry')

    const closed = signInPullReporter.failed()
    fireEvent.press(view.getByLabelText('닫기'))
    await expect(closed).resolves.toBe('close')
    expect(useSignInPullStore.getState().phase).toBe('failed')
  })
})
