// 가계부 시트와 창의 저장 · 삭제가 도는 동안의 값. 스피너가 누른 것에 서려면 삭제를 기다리는지를 따로 알아야 한다.
import { act, renderHook } from '@testing-library/react-native'

import { ManualSaveError } from '../../manual-save/run'
import { useSheetSubmit } from '../use-sheet-submit'
import { useSpendSubmit } from '../use-spend-submit'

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

const HOOKS = [
  ['수입', useSheetSubmit],
  ['지출', useSpendSubmit],
] as const

describe.each(HOOKS)('%s 시트의 저장과 삭제', (_name, useSubmit) => {
  async function setup() {
    const save = held()
    const remove = held()
    const onClose = jest.fn()
    const hook = await renderHook(() => useSubmit({ onSave: save.run, onDelete: remove.run, onClose }))
    return { save, remove, onClose, hook }
  }

  it('저장을 기다리는 동안 `saving` 만 켜진다', async () => {
    const { save, onClose, hook } = await setup()

    await act(async () => void hook.result.current.submit({} as never))

    expect(hook.result.current).toMatchObject({ saving: true, removing: false })

    await act(async () => save.release())

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // 스피너를 누른 글자 `삭제` 에 그린다. 주 버튼에 그리면 고친 값이 저장되는 것으로 읽힌다.
  it('삭제를 기다리는 동안 `saving` 과 `removing` 이 함께 켜진다', async () => {
    const { remove, onClose, hook } = await setup()

    await act(async () => void hook.result.current.remove())

    expect(hook.result.current).toMatchObject({ saving: true, removing: true })

    await act(async () => remove.release())

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('삭제를 서버가 받지 않으면 닫지 않고 둘 다 꺼진다', async () => {
    const { remove, onClose, hook } = await setup()
    await act(async () => void hook.result.current.remove())

    await act(async () => remove.fail(new ManualSaveError('failed')))

    expect(hook.result.current).toMatchObject({ saving: false, removing: false })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('삭제가 다른 기기 때문에 거절되면 닫는다', async () => {
    const { remove, onClose, hook } = await setup()
    await act(async () => void hook.result.current.remove())

    await act(async () => remove.fail(new ManualSaveError('rejected', 'record_deleted')))

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
