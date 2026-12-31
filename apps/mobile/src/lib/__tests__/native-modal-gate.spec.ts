/**
 * 다시 띄우기 직전에 RN `Modal` 을 닫는 문.
 *
 * iOS 는 모달이 닫혔다는 알림이 온 뒤에 다시 띄워야 한다. 떠 있는 채 다시 띄우면 그 모달의 투명한 화면이 남아 다시 띄운 앱의
 * 터치를 모두 막는다.
 */
import { act, renderHook } from '@testing-library/react-native'
import { Platform } from 'react-native'

import {
  NATIVE_MODAL_CLOSE_CAP_MS,
  __resetNativeModalGateForTest,
  closeNativeModals,
  reopenNativeModals,
  useNativeModalGate,
} from '../native-modal-gate'

/** 약속이 끝났는지 나중에 들여다보는 표. */
function track(promise: Promise<void>): { settled: boolean } {
  const state = { settled: false }
  void promise.then(() => {
    state.settled = true
  })
  return state
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
  })
}

const originalOS = Platform.OS

beforeEach(() => {
  jest.useFakeTimers()
  __resetNativeModalGateForTest()
  Platform.OS = 'ios'
})

afterEach(() => {
  jest.useRealTimers()
  Platform.OS = originalOS
})

describe('closeNativeModals', () => {
  it('iOS 는 떠 있는 모달이 닫혔다고 알릴 때까지 기다린다', async () => {
    const { result } = await renderHook(() => useNativeModalGate(true))
    expect(result.current.visible).toBe(true)

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    expect(result.current.visible).toBe(false)

    await act(async () => {
      jest.advanceTimersByTime(NATIVE_MODAL_CLOSE_CAP_MS - 1)
    })
    expect(closing.settled).toBe(false)

    await act(async () => {
      result.current.onDismiss()
    })
    await flush()
    expect(closing.settled).toBe(true)
  })

  // 알림이 끝내 오지 않아도 다시 띄우기가 막히면 안 된다.
  it('닫혔다는 알림이 오지 않아도 상한에서 끝난다', async () => {
    await renderHook(() => useNativeModalGate(true))

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    await act(async () => {
      jest.advanceTimersByTime(NATIVE_MODAL_CLOSE_CAP_MS)
    })

    expect(closing.settled).toBe(true)
  })

  // 안드로이드의 RN `Modal` 은 다시 시작과 함께 사라지고 `onDismiss` 도 오지 않는다.
  it('안드로이드는 모달을 내리기만 하고 기다리지 않는다', async () => {
    Platform.OS = 'android'
    const { result } = await renderHook(() => useNativeModalGate(true))

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    await flush()

    expect(result.current.visible).toBe(false)
    expect(closing.settled).toBe(true)
  })

  it('그리지 않는 모달과 이미 언마운트된 모달은 기다리지 않는다', async () => {
    await renderHook(() => useNativeModalGate(false))
    const mounted = await renderHook(() => useNativeModalGate(true))
    await mounted.unmount()

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    await flush()

    expect(closing.settled).toBe(true)
  })
})

describe('reopenNativeModals', () => {
  // 적용이 실패해 화면을 되돌린 뒤에는 `apply-error` 모달이 떠야 하고, 다음 적용도 그 모달이 닫히기를 기다려야 한다.
  it('되돌리면 다시 그리고, 다음 닫기도 그 모달을 기다린다', async () => {
    const { result } = await renderHook(() => useNativeModalGate(true))

    await act(async () => {
      void closeNativeModals()
    })
    await act(async () => {
      result.current.onDismiss()
    })
    await act(async () => {
      reopenNativeModals()
    })
    expect(result.current.visible).toBe(true)

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    await flush()
    expect(closing.settled).toBe(false)

    await act(async () => {
      result.current.onDismiss()
    })
    await flush()
    expect(closing.settled).toBe(true)
  })
})

// iOS 는 창이 떠 있는 동안 다른 창을 띄우지 못하고, 안드로이드는 나중에 뜬 창이 위에 선다. 둘 다 혼자 서야 하는 모달이 가려질 수 있다.
describe('혼자 서는 모달', () => {
  it('iOS 는 먼저 떠 있던 모달이 닫혔다고 알린 뒤에 뜨고, 내려가면 그 모달이 돌아온다', async () => {
    const other = await renderHook(() => useNativeModalGate(true))
    const alone = await renderHook(() => useNativeModalGate(true, true))
    expect(other.result.current.visible).toBe(false)
    expect(alone.result.current.visible).toBe(false)

    await act(async () => {
      other.result.current.onDismiss()
    })
    expect(alone.result.current.visible).toBe(true)

    await alone.unmount()
    expect(other.result.current.visible).toBe(true)
  })

  it('iOS 에서 닫혔다는 알림이 오지 않아도 상한에서 뜬다', async () => {
    await renderHook(() => useNativeModalGate(true))
    const alone = await renderHook(() => useNativeModalGate(true, true))

    await act(async () => {
      jest.advanceTimersByTime(NATIVE_MODAL_CLOSE_CAP_MS)
    })

    expect(alone.result.current.visible).toBe(true)
  })

  it('떠 있던 모달이 없으면 바로 뜨고, 그 뒤에 그린 모달은 뜨지 않는다', async () => {
    const alone = await renderHook(() => useNativeModalGate(true, true))
    expect(alone.result.current.visible).toBe(true)

    const later = await renderHook(() => useNativeModalGate(true))
    expect(later.result.current.visible).toBe(false)
    expect(alone.result.current.visible).toBe(true)
  })

  it('안드로이드는 다른 모달을 내리면서 바로 뜬다', async () => {
    Platform.OS = 'android'
    const other = await renderHook(() => useNativeModalGate(true))
    const alone = await renderHook(() => useNativeModalGate(true, true))

    expect(other.result.current.visible).toBe(false)
    expect(alone.result.current.visible).toBe(true)
  })

  it('앱을 다시 띄우려고 모두 닫으면 혼자 서던 모달도 닫고 기다린다', async () => {
    const alone = await renderHook(() => useNativeModalGate(true, true))

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    expect(alone.result.current.visible).toBe(false)
    expect(closing.settled).toBe(false)

    await act(async () => {
      alone.result.current.onDismiss()
    })
    await flush()
    expect(closing.settled).toBe(true)
  })
})

// iOS 에서 다른 창을 띄운 창에게 닫으라고 하면 위의 창만 닫히고 그 창은 내용 없이 남는다. 남은 창이 터치를 모두 막고 다음 창도 못 뜬다.
describe('모달 안에서 연 모달', () => {
  it('iOS 는 안쪽이 닫혔다고 알린 뒤에 바깥을 닫고, 그 뒤에 혼자 서는 모달이 뜬다', async () => {
    const outer = await renderHook(() => useNativeModalGate(true))
    const inner = await renderHook(() => useNativeModalGate(true))
    const alone = await renderHook(() => useNativeModalGate(true, true))
    expect([outer, inner, alone].map((one) => one.result.current.visible)).toEqual([true, false, false])

    await act(async () => {
      inner.result.current.onDismiss()
    })
    expect([outer, inner, alone].map((one) => one.result.current.visible)).toEqual([false, false, false])

    await act(async () => {
      outer.result.current.onDismiss()
    })
    expect([outer, inner, alone].map((one) => one.result.current.visible)).toEqual([false, false, true])
  })

  it('앱을 다시 띄우려고 모두 닫을 때도 안쪽부터 닫고, 바깥까지 닫힌 뒤에 끝난다', async () => {
    const outer = await renderHook(() => useNativeModalGate(true))
    const inner = await renderHook(() => useNativeModalGate(true))

    let closing = { settled: false }
    await act(async () => {
      closing = track(closeNativeModals())
    })
    expect([outer, inner].map((one) => one.result.current.visible)).toEqual([true, false])

    await act(async () => {
      inner.result.current.onDismiss()
    })
    expect(outer.result.current.visible).toBe(false)
    expect(closing.settled).toBe(false)

    await act(async () => {
      outer.result.current.onDismiss()
    })
    await flush()
    expect(closing.settled).toBe(true)
  })
})
