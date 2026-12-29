/// <reference types="node" />
/**
 * 대표 캐릭터의 행동 · 표정 저장이 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getFigureMotions } from '../../../storage/figure-motions'
import type { FigureMotion } from '../../../types/figure-motion'
import { useToastStore } from '../../toast/store'
import { useFigureMotionStore } from '../store'

const save = installSaveHarness()

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
const store = () => useFigureMotionStore.getState()
const PICKED: FigureMotion = { actions: ['A00', 'A05'], emotions: ['E00'], durationMs: 3000, rest: true }

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
  useFigureMotionStore.setState({ motions: {} })
})

it('고른 행동과 표정을 서버에 보내고, 받은 뒤에 기기와 위젯에 남긴다', async () => {
  await store().save('ocid-a', PICKED)

  expect(save.sent.map((one) => one.path)).toEqual(['/today/figure-motion'])
  expect(save.sentTables()).toEqual([['representativeCharacterMotions']])
  expect(await getFigureMotions()).toEqual({ 'ocid-a': PICKED })
  expect(store().motions).toEqual({ 'ocid-a': PICKED })
  expect(save.queued()).toEqual([])
})

// 위젯이 먼저 바뀌면 다른 기기에는 없는 행동을 저장된 것으로 본다.
it('서버가 받지 않으면 기기에도 위젯에도 남기지 않고 알린 뒤 던진다', async () => {
  save.answer(() => REFUSED)

  await expect(store().save('ocid-a', PICKED)).rejects.toMatchObject({ kind: 'failed' })

  expect(await getFigureMotions()).toBeNull()
  expect(store().motions).toEqual({})
  expect(toasts()).toEqual(['저장하지 못했습니다'])
})

// 거절의 문구는 저장 실행기가 띄운다. 실패 문구를 겹쳐 띄우지 않는다.
it('다른 기기 때문에 거절되면 실패 문구 없이 거절을 던진다', async () => {
  save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id) }))

  await expect(store().save('ocid-a', PICKED)).rejects.toMatchObject({ kind: 'rejected' })

  expect(store().motions).toEqual({})
  expect(toasts()).toEqual([])
})
