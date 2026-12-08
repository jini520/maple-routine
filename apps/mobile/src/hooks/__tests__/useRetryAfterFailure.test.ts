// 못 받은 그림을 다시 받는 때. 실패하면 3초 뒤에 한 번, 그래도 못 받으면 앱이 포그라운드로 돌아올 때마다 다시 받는다.
//
// 3초 뒤의 한 번은 앱을 쓰는 동안 빈 칸이 남지 않게 하려는 것이다. 그 뒤를 돌아올 때로 미루는 것은 네트워크가 없는 동안
// 요청을 되풀이하지 않으려는 것이다. 포그라운드로 돌아오는 신호는 쿼리의 복귀 재조회와 같은 포커스 하나다.
import { focusManager } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'

import { RETRY_DELAY_MS, useRetryAfterFailure } from '../useRetryAfterFailure'

/** 앱이 백그라운드에 갔다가 포그라운드로 돌아온다. */
async function 포그라운드로돌아온다(): Promise<void> {
  await act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  focusManager.setFocused(true)
})

afterEach(() => {
  // 포커스 값은 싱글턴에 남는다. 앞 테스트의 값이 남으면 다음 테스트의 복귀가 변화로 안 잡힌다.
  focusManager.setFocused(undefined)
  jest.useRealTimers()
})

describe('useRetryAfterFailure', () => {
  it('못 받으면 3초 뒤에 한 번 다시 받는다', async () => {
    const { result } = await renderHook(() => useRetryAfterFailure())

    await act(() => result.current.onFailure())
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS - 1))
    expect(result.current.attempt).toBe(0)

    await act(() => jest.advanceTimersByTime(1))
    expect(result.current.attempt).toBe(1)
  })

  it('다시 받아도 못 받으면 시간으로는 더 받지 않고, 앱이 포그라운드로 돌아올 때마다 받는다', async () => {
    const { result } = await renderHook(() => useRetryAfterFailure())

    await act(() => result.current.onFailure())
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS))
    await act(() => result.current.onFailure())
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS * 10))
    expect(result.current.attempt).toBe(1)

    await 포그라운드로돌아온다()
    expect(result.current.attempt).toBe(2)

    await act(() => result.current.onFailure())
    await 포그라운드로돌아온다()
    expect(result.current.attempt).toBe(3)
  })

  it('3초를 기다리는 동안 앱이 포그라운드로 돌아오면 그때 한 번만 받는다', async () => {
    const { result } = await renderHook(() => useRetryAfterFailure())

    await act(() => result.current.onFailure())
    await 포그라운드로돌아온다()
    expect(result.current.attempt).toBe(1)

    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS))
    expect(result.current.attempt).toBe(1)
  })

  it('받은 그림은 포그라운드로 돌아와도 다시 받지 않는다', async () => {
    const { result } = await renderHook(() => useRetryAfterFailure())

    await act(() => result.current.onSuccess())
    await 포그라운드로돌아온다()
    expect(result.current.attempt).toBe(0)

    await act(() => result.current.onFailure())
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS))
    await act(() => result.current.onSuccess())
    await 포그라운드로돌아온다()
    expect(result.current.attempt).toBe(1)
  })

  it('받은 뒤에 다시 못 받으면 3초 뒤의 한 번이 다시 선다', async () => {
    const { result } = await renderHook(() => useRetryAfterFailure())

    await act(() => result.current.onFailure())
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS))
    await act(() => result.current.onSuccess())

    await act(() => result.current.onFailure())
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS))
    expect(result.current.attempt).toBe(2)
  })
})
