/// <reference types="node" />
/**
 * 메이플 ID 이름의 저장이 서버가 받은 뒤에 기기에 남는지 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getMapleIdNames } from '../../../storage/maple-id-names'
import { useToastStore } from '../../toast/store'
import { useMapleIdNamesStore } from '../names'

const save = installSaveHarness()

const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
const store = () => useMapleIdNamesStore.getState()

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
  useMapleIdNamesStore.setState({ names: {} })
})

it('고친 이름을 서버에 보내고, 받은 뒤에 기기와 화면에 남긴다', async () => {
  await store().save({ 'maple-a': ' 본캐 ' })

  expect(save.sent.map((one) => one.path)).toEqual(['/character/maple-id-name'])
  expect(save.sentTables()).toEqual([['mapleIdNames']])
  expect(await getMapleIdNames()).toEqual({ 'maple-a': '본캐' })
  expect(store().names).toEqual({ 'maple-a': '본캐' })
})

// 화면의 이름이 먼저 바뀌면 다른 기기에는 없는 이름을 저장된 것으로 본다.
it('서버가 받지 않으면 기기에도 화면에도 남기지 않고 알린 뒤 던진다', async () => {
  save.answer(() => REFUSED)

  await expect(store().save({ 'maple-a': '본캐' })).rejects.toMatchObject({ kind: 'failed' })

  expect(await getMapleIdNames()).toEqual({})
  expect(store().names).toEqual({})
  expect(toasts()).toEqual(['저장하지 못했습니다'])
})
