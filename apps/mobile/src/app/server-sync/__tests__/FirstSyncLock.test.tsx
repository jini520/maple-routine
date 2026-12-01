jest.mock('@maple-routine/core/features/server-sync/kick', () => ({
  __esModule: true,
  retryFirstServerSync: jest.fn(async () => {}),
}))
jest.mock('@maple-routine/core/features/server-sync/first-sync-lock', () => ({
  __esModule: true,
  dismissFirstSyncLock: jest.fn(),
}))

import { act, fireEvent } from '@testing-library/react-native'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { dismissFirstSyncLock, type FirstSyncLockState } from '@maple-routine/core/features/server-sync/first-sync-lock'
import { retryFirstServerSync } from '@maple-routine/core/features/server-sync/kick'
import { FirstSyncLock } from '../FirstSyncLock'

const NOW = 1_800_000_000_000

const state = (patch: Partial<FirstSyncLockState> = {}): FirstSyncLockState => ({
  phase: 'running',
  step: 'pull',
  pulled: null,
  sent: 0,
  total: null,
  retryAt: null,
  dismissed: false,
  ...patch,
})

describe('FirstSyncLock', () => {
  beforeEach(() => jest.clearAllMocks())

  // 받기는 몇 건인지 미리 몰라 스피너만 돈다. 막대는 올리기부터 찬다.
  it('받는 동안은 받기 줄만 돌고 올리기는 대기이며, 막대는 0% 에 올릴 건수를 보인다', async () => {
    const view = await renderOverlay(<FirstSyncLock state={state({ total: 918 })} />)

    expect(view.getByText('기록을 동기화하고 있어요')).toBeTruthy()
    expect(view.getByText('처음 한 번만 해요. 끝나면 앱이 열려요')).toBeTruthy()
    expect(view.getByTestId('first-sync-step-pull-run')).toBeTruthy()
    expect(view.getByTestId('first-sync-step-push-wait')).toBeTruthy()
    expect(view.getByText('0 / 918건')).toBeTruthy()
    expect(view.getByText('0%')).toBeTruthy()
    expect(view.queryByLabelText('닫기')).toBeNull()
  })

  it('올리는 동안 받은 건수와 올린 건수 · 퍼센트를 보인다', async () => {
    const view = await renderOverlay(<FirstSyncLock state={state({ step: 'push', pulled: 1_204, sent: 340, total: 918 })} />)

    expect(view.getByTestId('first-sync-step-pull-done')).toBeTruthy()
    expect(view.getByText('1,204건')).toBeTruthy()
    expect(view.getByTestId('first-sync-step-push-run')).toBeTruthy()
    expect(view.getAllByText('340 / 918건')).toHaveLength(2)
    expect(view.getByText('37%')).toBeTruthy()
  })

  // 앞 실행에서 받기를 마쳤으면 받은 수를 모른다. 올릴 것이 없으면 막대가 끝에 있어야 곧 열리는 것으로 읽힌다.
  it('받은 수를 모르면 받기 줄에 건수를 적지 않고, 올릴 건수가 0 이면 100% 다', async () => {
    const view = await renderOverlay(<FirstSyncLock state={state({ step: 'push', total: 0 })} />)

    expect(view.queryByText(/^\d[\d,]*건$/)).toBeNull()
    expect(view.getByText('100%')).toBeTruthy()
  })

  it('차례를 기다리는 동안 설명을 바꾸고 다시 보낼 때까지 남은 초를 센다', async () => {
    jest.useFakeTimers({ now: NOW })
    const view = await renderOverlay(
      <FirstSyncLock state={state({ step: 'push', pulled: 12, sent: 340, total: 918, retryAt: NOW + 12_000 })} />,
    )

    expect(view.getByText('사람이 많아 차례를 기다리고 있어요')).toBeTruthy()
    expect(view.getByText('12초 뒤 다시')).toBeTruthy()
    await act(async () => {
      jest.advanceTimersByTime(3_000)
    })
    expect(view.getByText('9초 뒤 다시')).toBeTruthy()
    view.unmount()
    jest.useRealTimers()
  })

  // `나중에 하기` 는 물러나는 길이라 카드 오른쪽 위 X 다.
  it('못 하면 같은 자리에 실패 상태를 그리고, 다시 시도와 오른쪽 위 X 로 닫기를 부른다', async () => {
    const view = await renderOverlay(<FirstSyncLock state={state({ phase: 'failed', step: 'push' })} />)

    expect(view.getByText('기록을 동기화하지 못했습니다')).toBeTruthy()
    expect(view.getByText('네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 앱을 열고 뒤에서 이어 올립니다.')).toBeTruthy()
    await fireEvent.press(view.getByText('다시 시도'))
    await fireEvent.press(view.getByLabelText('닫기'))
    expect(retryFirstServerSync).toHaveBeenCalledTimes(1)
    expect(dismissFirstSyncLock).toHaveBeenCalledTimes(1)
  })
})
