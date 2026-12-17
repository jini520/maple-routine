import { fireEvent } from '@testing-library/react-native'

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

  // 넥슨에서 돌아오면 바로 선다. 무엇을 받을지 세기 전이라 막대는 비고 건수는 적지 않는다.
  it('넥슨 로그인을 확인하는 동안 첫 줄이 돌고 기록 묶음 넷은 대기이며 막대는 0% 다', async () => {
    beginSignInPull('nexon')

    const view = await renderOverlay(<SignInPullLock />)

    expect(view.getByText('기록을 받고 있어요')).toBeTruthy()
    expect(view.getByText('다 받으면 앱이 열려요')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-0-run')).toBeTruthy()
    expect(view.getByText('넥슨 로그인 확인')).toBeTruthy()
    expect(view.getAllByText('대기')).toHaveLength(4)
    expect(view.getByText('0%')).toBeTruthy()
    expect(view.queryByText(/건$/)).toBeNull()
    expect(view.queryByLabelText('닫기')).toBeNull()
  })

  it('받는 동안 묶음마다 받은 줄과 전체 줄, 막대 아래에 네 묶음을 더한 건수와 퍼센트를 보인다', async () => {
    beginSignInPull('key')
    signInPullReporter.page({
      delivered: { trackedCharacters: 86, bossProfitEntries: 612, cashbookEntries: 214 },
      remaining: { trackedCharacters: 86, bossProfitEntries: 612, cashbookEntries: 388, enhancementTotals: 226 },
    })

    const view = await renderOverlay(<SignInPullLock />)

    expect(view.getByText('API 키 확인')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-0-done')).toBeTruthy()
    expect(view.getByText('86건')).toBeTruthy()
    expect(view.getByText('612건')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-3-run')).toBeTruthy()
    expect(view.getByText('214 / 388건')).toBeTruthy()
    expect(view.getByTestId('sign-in-pull-step-4-wait')).toBeTruthy()
    expect(view.getByText('912 / 1,312건')).toBeTruthy()
    expect(view.getByText('69%')).toBeTruthy()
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
