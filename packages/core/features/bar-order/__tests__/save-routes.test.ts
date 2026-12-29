/// <reference types="node" />
/**
 * 하단바 순서의 저장이 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { DEFAULT_BAR_ORDER, type BarOrder } from '../../../navigation/bar-groups'
import { getBarOrder } from '../../../storage/bar-order'
import { useBarOrderStore } from '../store'

const save = installSaveHarness()

const MOVED: BarOrder = { ...DEFAULT_BAR_ORDER, groups: ['today', 'utility', 'ledger', 'schedule', 'settings'] }

beforeEach(() => {
  useBarOrderStore.setState({ order: DEFAULT_BAR_ORDER })
})

it('고른 순서를 자기 경로로 보내고 받은 뒤에 바를 바꾼다', async () => {
  await useBarOrderStore.getState().save(MOVED)

  expect(save.sent.map((one) => one.path)).toEqual(['/settings/bar-order'])
  expect(await getBarOrder()).toMatchObject({ groups: MOVED.groups })
  expect(useBarOrderStore.getState().order).toEqual(MOVED)
})

it('서버가 받지 않으면 순서가 남지 않고 바도 그대로다', async () => {
  save.answer(() => REFUSED)

  await expect(useBarOrderStore.getState().save(MOVED)).rejects.toMatchObject({ kind: 'failed' })

  expect(await getBarOrder()).toBeNull()
  expect(useBarOrderStore.getState().order).toEqual(DEFAULT_BAR_ORDER)
})
