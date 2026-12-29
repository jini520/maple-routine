/// <reference types="node" />
/**
 * 누적 순수익의 시작 날짜 저장이 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { useToastStore } from '../../toast/store'
import { loadCumulativeStart, saveCumulativeStart } from '../load'

const save = installSaveHarness()

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
})

it('고른 날짜를 서버에 보내고, 받은 뒤에 기기에 남긴다', async () => {
  await saveCumulativeStart('2026-12-01')

  expect(save.sent.map((one) => one.path)).toEqual(['/stats/cumulative-start'])
  expect(save.sentTables()).toEqual([['accountSettings']])
  expect(await loadCumulativeStart()).toBe('2026-12-01')
  expect(save.queued()).toEqual([])
})

// 실패를 삼키면 카드는 새 날짜부터 더하는데 다음에 열면 옛 날짜로 돌아간다.
it('서버가 받지 않으면 기기에 남기지 않고 알린 뒤 던진다', async () => {
  save.answer(() => REFUSED)

  await expect(saveCumulativeStart('2026-12-01')).rejects.toMatchObject({ kind: 'failed' })

  expect(await loadCumulativeStart()).toBeNull()
  expect(toasts()).toEqual(['저장하지 못했습니다'])
})

// 거절의 문구는 저장 실행기가 띄운다. 실패 문구를 겹쳐 띄우지 않는다.
it('다른 기기 때문에 거절되면 실패 문구 없이 거절을 던진다', async () => {
  save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id) }))

  await expect(saveCumulativeStart('2026-12-01')).rejects.toMatchObject({ kind: 'rejected' })

  expect(await loadCumulativeStart()).toBeNull()
  expect(toasts()).toEqual([])
})
