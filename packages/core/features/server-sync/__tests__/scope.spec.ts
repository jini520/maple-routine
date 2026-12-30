/** 받은 범위의 스토어. 내용이 같은데 새로 알리면 가계부 · 통계가 범위가 바뀐 줄 알고 오늘 강화 내역을 한 번 더 받는다. */
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import { restoreRecordScope, saveRecordScope, useRecordScopeStore } from '../scope'

it('저장된 범위가 스토어와 같으면 알리지 않고, 다르면 알린다', async () => {
  installFakePreferences()
  await saveRecordScope({ from: '2026-12-24', weeks: [], whole: [] })
  const heard = jest.fn()
  const stop = useRecordScopeStore.subscribe(heard)

  await restoreRecordScope()
  expect(heard).not.toHaveBeenCalled()

  await saveRecordScope({ from: '2026-12-24', weeks: ['2026-11-19'], whole: [] })
  expect(heard).toHaveBeenCalledTimes(1)
  stop()
})
