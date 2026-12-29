// 시트 · 창이 저장의 서버 답을 기다리는 꼴. 받은 뒤에 닫고, 받지 않으면 연 채로 두는지 본다.
import { act, renderHook } from '@testing-library/react-native'

import { useToastStore } from '../../toast/store'
import { ManualSaveError } from '../run'
import { failWithToast, saveSettled, useSaveWait } from '../use-save-wait'

/** 풀 때까지 끝나지 않는 저장 */
function held(): { run: () => Promise<void>; release: () => void; fail: (error: Error) => void } {
  let release: () => void = () => undefined
  let fail: (error: Error) => void = () => undefined
  const pending = new Promise<void>((resolve, reject) => {
    release = resolve
    fail = reject
  })
  return { run: () => pending, release: () => release(), fail: (error) => fail(error) }
}

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
})

describe('useSaveWait', () => {
  async function setup() {
    const onDone = jest.fn()
    const hook = await renderHook(() => useSaveWait<'save' | 'remove'>(onDone))
    return { onDone, hook }
  }

  // 먼저 닫으면 실패했을 때 입력한 값이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('답이 올 때까지 누른 것을 `waiting` 으로 내고, 받은 뒤에 닫는다', async () => {
    const { onDone, hook } = await setup()
    const save = held()

    await act(async () => void hook.result.current.run(save.run, 'remove'))

    expect(hook.result.current.waiting).toBe('remove')
    expect(onDone).not.toHaveBeenCalled()

    await act(async () => save.release())

    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('종류를 주지 않으면 `save` 다', async () => {
    const { hook } = await setup()

    await act(async () => void hook.result.current.run(held().run))

    expect(hook.result.current.waiting).toBe('save')
  })

  it('저장이 던지면 닫지 않고 기다림만 푼다', async () => {
    const { onDone, hook } = await setup()
    const save = held()
    await act(async () => void hook.result.current.run(save.run))

    await act(async () => save.fail(new ManualSaveError('failed')))

    expect(hook.result.current.waiting).toBeNull()
    expect(onDone).not.toHaveBeenCalled()
  })

  // 같은 입력을 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
  it('다른 기기 때문에 거절되면 닫는다', async () => {
    const { onDone, hook } = await setup()
    const save = held()
    await act(async () => void hook.result.current.run(save.run))

    await act(async () => save.fail(new ManualSaveError('rejected', 'duplicate_record')))

    expect(onDone).toHaveBeenCalledTimes(1)
  })

  // 두 번 눌리면 같은 기록이 둘 남는다.
  it('기다리는 동안 다시 부르면 무시한다', async () => {
    const { hook } = await setup()
    const second = jest.fn(async () => undefined)
    await act(async () => void hook.result.current.run(held().run))

    await act(async () => void hook.result.current.run(second, 'remove'))

    expect(second).not.toHaveBeenCalled()
    expect(hook.result.current.waiting).toBe('save')
  })
})

describe('failWithToast', () => {
  it('서버가 받지 않으면 그 조작의 문구를 띄우고 다시 던진다', async () => {
    const failed = new ManualSaveError('failed')

    await expect(failWithToast(async () => Promise.reject(failed), '드롭 기록을 저장하지 못했습니다')).rejects.toBe(failed)

    expect(toasts()).toEqual(['드롭 기록을 저장하지 못했습니다'])
  })

  // 거절의 문구는 저장 실행기가 띄운다. 실패 문구를 겹쳐 띄우지 않는다.
  it('다른 기기 때문에 거절되면 문구 없이 다시 던진다', async () => {
    const rejected = new ManualSaveError('rejected', 'record_deleted')

    await expect(failWithToast(async () => Promise.reject(rejected), '드롭 기록을 저장하지 못했습니다')).rejects.toBe(rejected)

    expect(toasts()).toEqual([])
  })
})

// 시트 · 창을 여닫는 값을 호출부가 쥔 화면이 쓴다. `true` 면 닫는다.
describe('saveSettled', () => {
  it('서버가 받으면 `true` 다', async () => {
    expect(await saveSettled(async () => undefined, '파티원 수를 저장하지 못했습니다')).toBe(true)
    expect(toasts()).toEqual([])
  })

  it('서버가 받지 않으면 그 조작의 문구를 띄우고 `false` 다', async () => {
    expect(await saveSettled(async () => Promise.reject(new ManualSaveError('failed')), '파티원 수를 저장하지 못했습니다')).toBe(false)
    expect(toasts()).toEqual(['파티원 수를 저장하지 못했습니다'])
  })

  // 같은 입력을 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
  it('다른 기기 때문에 거절되면 문구 없이 `true` 다', async () => {
    expect(await saveSettled(async () => Promise.reject(new ManualSaveError('rejected', 'duplicate_record')), '파티원 수를 저장하지 못했습니다')).toBe(true)
    expect(toasts()).toEqual([])
  })
})
