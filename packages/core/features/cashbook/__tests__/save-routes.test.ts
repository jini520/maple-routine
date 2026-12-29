/// <reference types="node" />
/**
 * 가계부의 저장 여섯 가지가 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getInventoryItems } from '../../../storage/inventory'
import { getIncomeRecordsBetween } from '../../../storage/income'
import { getRememberedLevels } from '../../../storage/remembered-levels'
import { getSpendRecordsBetween } from '../../../storage/spend'
import { useToastStore } from '../../toast/store'
import { removeManualRecord, saveIncomeRecord, saveIncomeRecords, saveRecordEdit, saveSpendRecord } from '../record-actions'
import type { EnhancedItem, IncomeDraft, SpendDraft } from '../records'
import { saveEnhancedItemCorrection } from '../enhancement-correction'
import { loadEnhancementTotals, replaceEnhancementTotals } from '../../../storage/enhancement-totals'

jest.mock('../../app-review/request', () => ({ countCoreSave: jest.fn() }))
jest.mock('../../usage-log/record', () => ({ recordUsageAction: jest.fn() }))

const save = installSaveHarness()

beforeEach(() => {
  useToastStore.setState({ toasts: [], queue: [] })
})

const DAY = '2026-11-12'

const ETC_INCOME: IncomeDraft = {
  ocid: 'ocid-a',
  earnedOn: DAY,
  category: 'etc',
  item: '길드 지원금',
  itemKey: null,
  mesoAmount: 100_000_000,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  quantity: null,
  itemKind: null,
  saleFeePercent: null,
  saleFeeMeso: null,
  saleFeeAuto: false,
  hunt: null,
}

/** 인벤토리에 보관하는 아이템 구매. 가계부 기록과 인벤토리 줄을 함께 쓴다 */
const STORED_PURCHASE: SpendDraft = {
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
  inventoryStore: { accountId: 'maple-a', worldKey: 'scania' },
}

const SYMBOL: SpendDraft = {
  ...STORED_PURCHASE,
  category: 'symbol',
  itemKey: 'cernium',
  itemKind: null,
  levelFrom: 7,
  levelTo: 10,
  quantity: null,
  mesoAmount: 90_000_000,
  inventoryStore: undefined,
}

const toasts = (): string[] => {
  const { toasts: shown, queue } = useToastStore.getState()
  return [...shown, ...queue].map((toast) => toast.message)
}

describe('가계부 저장이 가는 경로와 싣는 기록', () => {
  it('수입 한 건은 수입 경로로 가계부 기록 하나를 보낸다', async () => {
    await saveIncomeRecord(ETC_INCOME)

    expect(save.sent.map((one) => one.path)).toEqual(['/cashbook/income'])
    expect(save.sentTables()).toEqual([['cashbookEntries']])
    expect(await getIncomeRecordsBetween(DAY, DAY)).toHaveLength(1)
    expect(save.queued()).toEqual([])
  })

  it('여러 건의 수입은 한 요청에 실린다', async () => {
    await saveIncomeRecords([ETC_INCOME, { ...ETC_INCOME, item: '이벤트 보상' }])

    expect(save.sent.map((one) => one.path)).toEqual(['/cashbook/hunt-sale'])
    expect(save.sentTables()).toEqual([['cashbookEntries', 'cashbookEntries']])
    expect(await getIncomeRecordsBetween(DAY, DAY)).toHaveLength(2)
  })

  // 가계부 기록이 인벤토리 줄을 가리켜서, 인벤토리 줄이 같은 요청의 앞에 있어야 서버가 받는다.
  it('보관하는 구매는 인벤토리 줄을 가계부 기록보다 앞에 실어 한 요청으로 보낸다', async () => {
    await saveSpendRecord(STORED_PURCHASE)

    expect(save.sent.map((one) => one.path)).toEqual(['/cashbook/spend'])
    expect(save.sentTables()).toEqual([['inventoryItems', 'cashbookEntries']])
    expect((await getInventoryItems()).map((item) => item.remaining)).toEqual([5])
    expect(save.queued()).toEqual([])
  })

  it('강화 기록은 기억한 강화 레벨을 같은 요청에 싣는다', async () => {
    await saveSpendRecord(SYMBOL)

    expect(save.sentTables()).toEqual([['cashbookEntries', 'rememberedLevels']])
    await expect(getRememberedLevels('ocid-a', 'symbol')).resolves.toEqual({ cernium: 10 })
    expect(save.queued()).toEqual([])
  })

  it('고치기와 지우기는 저마다의 경로로 간다', async () => {
    await saveSpendRecord(STORED_PURCHASE)
    const [record] = await getSpendRecordsBetween(DAY, DAY)
    save.sent.length = 0

    await saveRecordEdit({ kind: 'spend', record: record!, characterName: '' }, { ...STORED_PURCHASE, quantity: 3 })
    await removeManualRecord({ kind: 'spend', record: record!, characterName: '' })

    expect(save.sent.map((one) => one.path)).toEqual(['/cashbook/edit', '/cashbook/remove'])
    // 구매를 지우면 그 구매로 생긴 빈 인벤토리 줄도 지운다.
    expect(save.sent[1]!.records.map((one) => [one.table, one.action])).toEqual([
      ['inventoryItems', 'delete'],
      ['cashbookEntries', 'delete'],
    ])
    expect(await getSpendRecordsBetween(DAY, DAY)).toEqual([])
    expect(await getInventoryItems()).toEqual([])
    expect(save.queued()).toEqual([])
  })
})

describe('서버가 받지 않은 가계부 저장', () => {
  it('기기에 남지 않고, 그 저장의 실패 문구를 알리고 던진다', async () => {
    save.answer(() => REFUSED)

    await expect(saveSpendRecord(STORED_PURCHASE)).rejects.toThrow()

    expect(toasts()).toEqual(['지출을 적지 못했습니다'])
    expect(save.committedCount('cashbook_entries')).toBe(0)
    expect(save.committedCount('inventory_items')).toBe(0)
    expect(save.queued()).toEqual([])
  })

  it('다른 기기 때문에 거절되면 실패 문구를 겹쳐 띄우지 않는다', async () => {
    save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: sent.records[0]!.row.id as string }))

    await expect(saveIncomeRecord(ETC_INCOME)).rejects.toMatchObject({ kind: 'rejected' })

    expect(toasts()).toEqual([])
    expect(save.notices).toHaveLength(1)
  })
})

describe('강화 장비 보정', () => {
  /** 받아 둔 스타포스 합계 한 줄을 펼친 칸. 보정은 이 줄에 적는다 */
  async function seededItem(): Promise<EnhancedItem> {
    await replaceEnhancementTotals('nexon-a', 'starforce', DAY, [{
      historyDate: DAY, ocid: 'ocid-a', worldKey: 'scania', enhancementCategory: 'starforce', itemName: '아케인셰이드 나이트해머',
      attempts: 3, attemptCostMeso: 900_000_000, destroyDefenceCostMeso: 0, superiorCostMeso: 0, fromStar: 17, toStar: 18, eventWorld: false,
    }], new Date(`${DAY}T03:00:00.000Z`), ['ocid-a'])
    const [total] = await loadEnhancementTotals(DAY, DAY)
    save.sent.length = 0
    return {
      totalId: total!.id, itemKey: null, targetItem: total!.itemName, count: 3, costMeso: 900_000_000, apiCostMeso: 900_000_000,
      corrected: false, fromStar: 17, toStar: 18,
    }
  }

  it('보정한 금액을 자기 경로로 보내고 받은 뒤에 남긴다', async () => {
    const item = await seededItem()

    await saveEnhancedItemCorrection(item, 300_000_000)

    expect(save.sent.map((one) => one.path)).toEqual(['/cashbook/enhancement-correction'])
    expect(save.sentTables()).toEqual([['enhancementTotals']])
    expect((await loadEnhancementTotals(DAY, DAY)).map((one) => one.correctedCostMeso)).toEqual([300_000_000])
    expect(save.queued()).toEqual([])
  })

  it('서버가 받지 않으면 보정이 남지 않고 실패 문구를 띄운다', async () => {
    const item = await seededItem()
    save.answer(() => REFUSED)

    await expect(saveEnhancedItemCorrection(item, 300_000_000)).rejects.toMatchObject({ kind: 'failed' })

    expect((await loadEnhancementTotals(DAY, DAY)).map((one) => one.correctedCostMeso)).toEqual([null])
    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual(['기록을 고치지 못했습니다'])
  })
})
