// 입력 카드의 버튼이 돌려준 약속을 기다리는 꼴. 서버 답을 기다리는 저장이면 버튼의 처리기가 약속을 돌려준다.
import { act, renderHook } from '@testing-library/react-native'

import { ManualSaveError } from '../../manual-save/run'
import { useInputCardPress } from '../use-card-press'

describe('useInputCardPress', () => {
  // 칸 하나를 받고 닫히는 카드가 대부분이다. 그 처리기는 아무것도 돌려주지 않고, 기다릴 것이 없다.
  it('처리기가 약속을 돌려주지 않으면 기다리지 않고 곧바로 끝났다고 알린다', async () => {
    const hook = await renderHook(() => useInputCardPress())
    const settled = jest.fn()

    await act(async () => hook.result.current.press('confirm', () => undefined, settled))

    expect(hook.result.current.waiting).toBeNull()
    expect(settled).toHaveBeenCalledWith('done')
  })

  it('약속이 끝날 때까지 누른 버튼을 `waiting` 으로 내고, 그동안의 누름은 처리기를 부르지 않는다', async () => {
    const hook = await renderHook(() => useInputCardPress())
    let release: () => void = () => undefined
    const settled = jest.fn()
    const second = jest.fn()

    await act(async () => hook.result.current.press('exclude', () => new Promise<void>((resolve) => (release = resolve)), settled))
    await act(async () => hook.result.current.press('confirm', second, jest.fn()))

    expect(hook.result.current.waiting).toBe('exclude')
    expect(second).not.toHaveBeenCalled()
    expect(settled).not.toHaveBeenCalled()

    await act(async () => release())

    expect(hook.result.current.waiting).toBeNull()
    expect(settled).toHaveBeenCalledWith('done')
  })

  // 카드를 닫을지는 부른 쪽이 이 둘을 갈라 정한다. 받지 않은 저장은 친 값을 든 채 남고, 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이다.
  it('약속이 던지면 받지 않은 것과 다른 기기 때문에 거절된 것을 갈라 알린다', async () => {
    const hook = await renderHook(() => useInputCardPress())
    const failed = jest.fn()
    const rejected = jest.fn()

    await act(async () => hook.result.current.press('confirm', async () => Promise.reject(new ManualSaveError('failed')), failed))
    await act(async () =>
      hook.result.current.press('confirm', async () => Promise.reject(new ManualSaveError('rejected', 'record_deleted')), rejected),
    )

    expect(failed).toHaveBeenCalledWith('failed')
    expect(rejected).toHaveBeenCalledWith('rejected')
    expect(hook.result.current.waiting).toBeNull()
  })
})
