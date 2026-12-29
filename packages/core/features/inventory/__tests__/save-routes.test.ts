/// <reference types="node" />
/**
 * 인벤토리의 넣기 · 수량 수정 · 삭제 · 판매가 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { SAVE_ROUTES } from '../../manual-save/routes'
import { getInventoryItems } from '../../../storage/inventory'
import { getIncomeRecordsBetween } from '../../../storage/income'
import { getSpendRecordsBetween } from '../../../storage/spend'
import { saveIncomeRecord, saveSpendRecord } from '../../cashbook/record-actions'
import type { IncomeDraft, SpendDraft } from '../../cashbook/records'
import { addToInventory, editInventoryRemaining, removeInventoryRemaining } from '../actions'

jest.mock('../../app-review/request', () => ({ countCoreSave: jest.fn() }))
jest.mock('../../usage-log/record', () => ({ recordUsageAction: jest.fn() }))

const save = installSaveHarness()

const DAY = '2026-11-12'
const SCANIA = { accountId: 'maple-a', worldKey: 'scania' }
const ETHER = { ...SCANIA, itemKey: 'soul_ether_1', itemKindKey: 'consumable', quantity: 3 }

const PURCHASE: SpendDraft = {
  ocid: 'ocid-a',
  spentOn: DAY,
  category: 'item_purchase',
  item: null,
  itemKey: 'soul_ether_1',
  formItemKeys: null,
  itemKind: 'consumable',
  levelFrom: null,
  levelTo: null,
  quantity: 5,
  mesoAmount: 5_000_000,
  tariffMeso: null,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  hexa: null,
  inventoryStore: SCANIA,
}

function saleOf(inventoryItemId: string, quantity: number): IncomeDraft {
  return {
    ocid: 'ocid-a',
    earnedOn: DAY,
    category: 'item_sale',
    item: null,
    itemKey: 'soul_ether_1',
    mesoAmount: 3_000_000,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity,
    itemKind: 'consumable',
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
    inventoryItemId,
  }
}

async function onlyItemId(): Promise<string> {
  const items = await getInventoryItems()
  expect(items).toHaveLength(1)
  return items[0]!.id
}

describe('인벤토리 저장이 가는 경로와 싣는 기록', () => {
  it('넣기와 수량 수정은 저마다의 경로로 인벤토리 줄 하나를 보낸다', async () => {
    await addToInventory(ETHER)
    await editInventoryRemaining(await onlyItemId(), 1)

    expect(save.sent.map((one) => one.path)).toEqual(['/inventory/add', '/inventory/quantity'])
    expect(save.sentTables()).toEqual([['inventoryItems'], ['inventoryItems']])
    expect((await getInventoryItems()).map((item) => item.remaining)).toEqual([1])
    expect(save.queued()).toEqual([])
  })

  // 삭제는 그 줄에 보관한 구매의 보관을 푼다. 가계부 기록도 바뀌어 같은 요청에 실린다.
  it('삭제는 보관을 푼 가계부 기록을 인벤토리 줄과 함께 보낸다', async () => {
    await saveSpendRecord(PURCHASE)
    save.sent.length = 0

    await removeInventoryRemaining(await onlyItemId())

    expect(save.sent.map((one) => one.path)).toEqual(['/inventory/remove'])
    expect(save.sent[0]!.records.map((one) => [one.table, one.action])).toEqual([
      ['inventoryItems', 'delete'],
      ['cashbookEntries', 'upsert'],
    ])
    expect(await getInventoryItems()).toEqual([])
    expect(await getSpendRecordsBetween(DAY, DAY)).toHaveLength(1)
    expect(save.queued()).toEqual([])
  })

  it('넣어 둔 아이템의 판매는 판매 경로로 가계부 기록을 보낸다', async () => {
    await addToInventory(ETHER)
    save.sent.length = 0

    await saveIncomeRecord(saleOf(await onlyItemId(), 2), {}, SAVE_ROUTES.inventorySale)

    expect(save.sent.map((one) => one.path)).toEqual(['/inventory/sale'])
    expect(save.sentTables()).toEqual([['cashbookEntries']])
    expect(await getIncomeRecordsBetween(DAY, DAY)).toHaveLength(1)
    expect((await getInventoryItems()).map((item) => item.remaining)).toEqual([1])
  })
})

describe('서버가 받지 않은 인벤토리 저장', () => {
  it('넣기가 기기에 남지 않는다', async () => {
    save.answer(() => REFUSED)

    await expect(addToInventory(ETHER)).rejects.toMatchObject({ kind: 'failed' })

    expect(save.committedCount('inventory_items')).toBe(0)
    expect(save.queued()).toEqual([])
  })
})
