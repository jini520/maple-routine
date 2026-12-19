// 지출 기타 · 아이템 구매 · 주간 보스 수입 이전 · 메소마켓 환전 수수료 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 고쳐 연 기록을
// 손대지 않고 저장하면 저장된 값 그대로여야 하고, 적힌 수수료율은 지금 규칙으로 덮지 않는다.
import { act, renderHook } from '@testing-library/react-native'

import { cashbookCategoriesTable } from '../../../lib/cashbook/categories'
import { mesoMarketFeeOf, spentPointToMeso } from '../../../lib/cashbook/spend-catalog'
import type { SpendRecord } from '../../../storage/spend'
import { useBossIncomeTransferForm } from '../boss-income-transfer-form'
import { useEtcSpendForm } from '../etc-spend-form'
import { useItemBuyForm } from '../item-buy-form'
import { useMesoMarketExchangeForm } from '../meso-market-exchange-form'
import { spendFormCategoryOf } from '../spend-form-category'

const DATE = '2026-11-26'

function spend(over: Partial<SpendRecord>): SpendRecord {
  return {
    id: 'spend-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-adel',
    spentOn: DATE,
    category: 'etc',
    item: null,
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: null,
    mesoAmount: null,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    ...over,
  }
}

/** 기록에서 화면이 정하지 않는 칸을 뺀 것. 폼이 내는 기록과 견준다 */
function draftOf(record: SpendRecord) {
  const { id: _id, recordedAt: _recordedAt, mesoMarketFeePercent: _fee, ...draft } = record
  return draft
}

describe('지출 기타 폼', () => {
  // 메소마켓 수수료율이 바뀐 뒤 지난 메포 기록을 고쳐 열면, 지금 요율로 세면 그 기록의 메소 축 금액이 달라진다.
  it('메포 기록을 고쳐 열면 적힌 수수료율로 메소 축을 세고, 그대로 저장하면 금액 · 시세 · 수량이 그대로다', async () => {
    const record = spend({ item: '메이플 포인트 상자', pointAmount: 9_000, pointPer100mMeso: 2_500, quantity: 3, mesoMarketFeePercent: 0 })
    const { result } = await renderHook(() => useEtcSpendForm(record, { lastPointRate: 1_800, dateKey: DATE }))
    expect(result.current.currency).toBe('point')
    expect(result.current.typedText).toBe('3000')
    expect(result.current.rateText).toBe('2500')
    expect(result.current.figure).toEqual({ value: spentPointToMeso(9_000, 2_500, 0), unit: '메소' })
    expect(result.current.draft).toEqual(draftOf(record))
  })

  it('메포로 적는데 시세를 비우면 저장할 수 없다', async () => {
    const { result } = await renderHook(() => useEtcSpendForm(undefined, { lastPointRate: null, dateKey: DATE }))
    await act(() => {
      result.current.setOwner('ocid-adel')
      result.current.setCurrency('point')
      result.current.setTypedText('5000')
    })
    expect(result.current.canSave).toBe(false)
    await act(() => result.current.setRateText('2500'))
    expect(result.current.canSave).toBe(true)
    expect(result.current.figure.value).toBe(spentPointToMeso(5_000, 2_500, mesoMarketFeeOf(undefined)))
  })
})

describe('아이템 구매 폼', () => {
  // 행에는 관세를 더한 총액이 남는다. 관세분을 빼지 않고 되짚으면 고쳐 열고 저장만 해도 관세가 한 번 더 붙는다.
  it('관세를 붙인 장비 기록을 고쳐 열고 그대로 저장하면 총액과 관세가 그대로다', async () => {
    const { result: priced } = await renderHook(() => useItemBuyForm(undefined, { dateKey: DATE }))
    await act(() => {
      priced.current.setOwner('ocid-adel')
      priced.current.item.type('이름 없는 장비')
      priced.current.setTypedText('850000000')
      priced.current.setHasTariff(true)
    })
    const record = spend({ ...priced.current.draft, id: 'spend-1', recordedAt: '2026-11-26T03:00:00Z', mesoMarketFeePercent: null })
    expect(record.tariffMeso).toBeGreaterThan(0)

    const { result } = await renderHook(() => useItemBuyForm(record, { dateKey: DATE }))
    expect(result.current.typedText).toBe('850000000')
    expect(result.current.hasTariff).toBe(true)
    expect(result.current.draft).toEqual(draftOf(record))
  })

  // 관세는 단가가 아니라 단가 × 수량에 붙고 내림이다. 단가마다 붙이면 게임에서 낸 값과 어긋난다.
  it('표에서 관세를 켠 소비는 단가 × 수량에 관세가 붙고, 고쳐 열어 그대로 저장하면 총액 · 수량 · 관세가 그대로다', async () => {
    const original = cashbookCategoriesTable.get()
    cashbookCategoriesTable.set({
      ...original,
      cashbookItemTypes: original.cashbookItemTypes.map((type) => (type.key === 'consumable' ? { ...type, hasTariff: true } : type)),
    })
    try {
      const record = spend({ category: 'item_purchase', item: '이름 없는 주문서', itemKind: 'consumable', quantity: 3, mesoAmount: 1_046, tariffMeso: 95 })
      const { result } = await renderHook(() => useItemBuyForm(record, { dateKey: DATE }))
      expect(result.current.showsTariff).toBe(true)
      expect(result.current.typedText).toBe('317')
      expect(result.current.draft).toMatchObject({ mesoAmount: 1_046, tariffMeso: 95, quantity: 3 })
      await act(() => {
        result.current.setHasTariff(false)
      })
      expect(result.current.draft).toMatchObject({ mesoAmount: 951, tariffMeso: null, quantity: 3 })
      await act(() => {
        result.current.setHasTariff(true)
      })
      expect(result.current.draft).toMatchObject({ mesoAmount: 1_046, tariffMeso: 95, quantity: 3 })
    } finally {
      cashbookCategoriesTable.set(original)
    }
  })

  // 관세를 안 끄면 관세 줄이 없는 종류에 화면에 없는 관세가 저장된다.
  it('목록에 없는 이름의 종류를 세는 종류로 바꾸면 관세가 꺼지고 단가 × 수량이 된다', async () => {
    const { result } = await renderHook(() => useItemBuyForm(undefined, { dateKey: DATE }))
    await act(() => {
      result.current.setOwner('ocid-adel')
      result.current.item.type('이름 없는 주문서')
      result.current.setTypedText('1000000')
      result.current.setHasTariff(true)
    })
    expect(result.current.showsKind).toBe(true)
    const counting = result.current.counts
    await act(() => result.current.selectItemKind('소비'))
    expect(counting).toBe(false)
    expect(result.current.showsTariff).toBe(false)
    expect(result.current.amountLabel).toBe('단가')
    await act(() => result.current.quantity.set('3'))
    expect(result.current.draft).toMatchObject({ itemKind: 'consumable', quantity: 3, mesoAmount: 3_000_000, tariffMeso: null })
  })
})

describe('주간 보스 수입 이전 폼', () => {
  const characters = [{ ocid: 'ocid-adel' }, { ocid: 'ocid-kang' }, { ocid: 'ocid-sena' }]
  const lastBossIncomeTransfers = { 'ocid-adel': { receiverOcid: 'ocid-kang', feeAuto: false, feePercent: 3, fillsWeek: true } as const }

  // 체크가 켜진 채 남은 금액은 앞 캐릭터의 결정석 몫이라, 다른 캐릭터로 바꾸고 남기면 그 캐릭터의 금액으로 저장된다.
  it('보내는 캐릭터를 고르면 기억한 받는 캐릭터 · 수수료 · 체크가 서고 그 주 결정석 몫이 차며, 기억 없는 캐릭터로 바꾸면 금액이 비워진다', async () => {
    const loadWeekCrystalMeso = jest.fn((ocid: string) => Promise.resolve(ocid === 'ocid-adel' ? 3_000_000_000 : 0))
    const { result } = await renderHook(() =>
      useBossIncomeTransferForm(undefined, { dateKey: DATE, characters, lastBossIncomeTransfers, loadWeekCrystalMeso }),
    )
    await act(() => result.current.selectSender('ocid-adel'))
    expect(result.current.receiver).toBe('ocid-kang')
    expect(result.current.fillsWeek).toBe(true)
    expect(result.current.amountText).toBe('3000000000')
    expect(result.current.receivers.map((each) => each.ocid)).toEqual(['ocid-kang', 'ocid-sena'])
    expect(result.current.canSave).toBe(true)

    await act(() => result.current.selectSender('ocid-sena'))
    expect(result.current.fillsWeek).toBe(false)
    expect(result.current.amountText).toBe('')
    expect(result.current.receiver).toBeNull()
  })

  it('금액을 손으로 치면 체크가 꺼지고, 저장에는 그 체크 상태를 기억으로 넘긴다', async () => {
    const { result } = await renderHook(() =>
      useBossIncomeTransferForm(undefined, { dateKey: DATE, characters, lastBossIncomeTransfers, loadWeekCrystalMeso: () => Promise.resolve(1) }),
    )
    await act(() => result.current.selectSender('ocid-adel'))
    await act(() => result.current.typeAmount('2000000000'))
    expect(result.current.fillsWeek).toBe(false)
    expect(result.current.sheet).toEqual({ transferFillsWeek: false })
    expect(result.current.draft).toMatchObject({
      ocid: 'ocid-adel',
      category: 'etc',
      transfer: { receiverOcid: 'ocid-kang', transferMeso: 2_000_000_000, feePercent: 3, feeAuto: false },
    })
  })
})

describe('메소마켓 환전 수수료 폼', () => {
  // 메소마켓 수수료율이 바뀐 뒤 지난 환전을 고쳐 열어도 그때 요율로 세야 금액이 안 바뀐다.
  it('판매만 적은 기록을 고쳐 열면 억 수 · 시세가 서고, 그대로 저장하면 판매 · 시세 · 적힌 요율이 그대로다', async () => {
    const exchange = { soldMeso: 3_000_000_000, sellPointPer100mMeso: 2_500, boughtMeso: null, buyPointPer100mMeso: null, mesoMarketFeePercent: 0 }
    const record = spend({ ocid: null, accountId: 'account-1', item: '메소마켓 환전 수수료', quantity: 1, mesoAmount: 0, exchange })
    const { result } = await renderHook(() => useMesoMarketExchangeForm(record, { dateKey: DATE, lastPointRate: 1_800 }))
    expect(result.current.soldText).toBe('30')
    expect(result.current.sellRateText).toBe('2500')
    expect(result.current.buying).toBe(false)
    expect(result.current.draft?.exchange).toEqual(exchange)
    expect(result.current.recordKind).toBe('지출')
  })

  it('구매 메소를 적으면 구매 월드 시세가 있어야 저장된다', async () => {
    const { result } = await renderHook(() => useMesoMarketExchangeForm(undefined, { dateKey: DATE, lastPointRate: 2_500 }))
    await act(() => {
      result.current.setAccountId('account-1')
      result.current.setSoldText('10')
    })
    expect(result.current.canSave).toBe(true)
    await act(() => result.current.setBoughtText('5'))
    expect(result.current.canSave).toBe(false)
    await act(() => result.current.setBuyRateText('2400'))
    expect(result.current.canSave).toBe(true)
  })
})

describe('고쳐 열 지출 폼', () => {
  // 수입 이전 · 환전은 `기타` 로 저장된다. 분류만 보고 열면 그 기록이 기타 폼으로 열려 시트 입력을 잃는다.
  it('수입 이전 · 환전 기록은 저장한 분류가 아니라 그 폼으로 연다', () => {
    const transfer = { receiverOcid: 'ocid-kang', transferMeso: 1, feePercent: 3, feeAuto: true }
    const exchange = { soldMeso: 100_000_000, sellPointPer100mMeso: 2_500, boughtMeso: null, buyPointPer100mMeso: null, mesoMarketFeePercent: 0 }
    expect(spendFormCategoryOf(spend({ transfer }))).toBe('boss_income_transfer')
    expect(spendFormCategoryOf(spend({ exchange }))).toBe('meso_market_exchange')
    expect(spendFormCategoryOf(spend({ category: 'item_purchase' }))).toBe('item_purchase')
  })
})
