/// <reference types="node" />
/**
 * today 빠른 이동의 저장이 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getQuickLinks } from '../../../storage/quick-links'
import type { QuickLinksConfig } from '../../../types/quick-links'
import { useToastStore } from '../../toast/store'
import { DEFAULT_QUICK_LINKS } from '../config'
import { useQuickLinksStore } from '../store'

const save = installSaveHarness()

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
const store = () => useQuickLinksStore.getState()
const PICKED: QuickLinksConfig = { rows: 1, ids: ['notices', 'boss'] }

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
  useQuickLinksStore.setState({ config: DEFAULT_QUICK_LINKS })
})

it('고른 구성을 서버에 보내고, 받은 뒤에 기기와 위젯에 남긴다', async () => {
  await store().save(PICKED)

  expect(save.sent.map((one) => one.path)).toEqual(['/today/quick-links'])
  expect(new Set(save.sentTables().flat())).toEqual(new Set(['accountSettings']))
  expect(await getQuickLinks()).toEqual(PICKED)
  expect(store().config).toEqual(PICKED)
  expect(save.queued()).toEqual([])
})

// 위젯이 먼저 바뀌면 다른 기기에는 없는 구성을 저장된 것으로 본다.
it('서버가 받지 않으면 기기에도 위젯에도 남기지 않고 알린 뒤 던진다', async () => {
  save.answer(() => REFUSED)

  await expect(store().save(PICKED)).rejects.toMatchObject({ kind: 'failed' })

  expect(await getQuickLinks()).toBeNull()
  expect(store().config).toEqual(DEFAULT_QUICK_LINKS)
  expect(toasts()).toEqual(['저장하지 못했습니다'])
})

// 거절의 문구는 저장 실행기가 띄운다. 실패 문구를 겹쳐 띄우지 않는다.
it('다른 기기 때문에 거절되면 실패 문구 없이 거절을 던진다', async () => {
  save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id) }))

  await expect(store().save(PICKED)).rejects.toMatchObject({ kind: 'rejected' })

  expect(store().config).toEqual(DEFAULT_QUICK_LINKS)
  expect(toasts()).toEqual([])
})
