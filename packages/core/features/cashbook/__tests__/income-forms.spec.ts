// 수입 기타 · 아이템 판매 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 고쳐 연 기록을 손대지 않고 저장하면 저장된 값 그대로여야
// 하고, 큰 숫자는 집계와 같은 축으로 센다.
import { act, renderHook } from '@testing-library/react-native'

import type { IncomeRecord } from '../../../storage/income'
import { useEtcIncomeForm } from '../etc-income-form'
import { useItemSaleForm } from '../item-sale-form'

function income(over: Partial<IncomeRecord>): IncomeRecord {
  return {
    id: 'income-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-adel',
    earnedOn: '2026-11-26',
    category: 'etc',
    item: null,
    itemKey: null,
    mesoAmount: null,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
    ...over,
  }
}

/** 기록에서 화면이 정하는 두 칸을 뺀 것. 폼이 내는 기록과 견준다 */
function draftOf(record: IncomeRecord) {
  const { id: _id, recordedAt: _recordedAt, ...draft } = record
  return draft
}

describe('수입 기타 폼', () => {
  // 행에는 곱한 총액만 남는다. 금액을 총액 ÷ 수량으로 되짚지 못하면 고쳐 열고 저장만 해도 총액이 수량배로 불어난다.
  it('캐시로 적은 기록을 고쳐 열고 그대로 저장하면 저장된 값 그대로이고, 큰 숫자는 원이다', async () => {
    const record = income({ item: '이벤트 보상', cashAmount: 99_000, quantity: 3 })
    const { result } = await renderHook(() => useEtcIncomeForm(record, { lastPointRate: null, dateKey: '2026-11-26' }))
    expect(result.current.currency).toBe('cash')
    expect(result.current.typedText).toBe('33000')
    expect(result.current.draft).toEqual(draftOf(record))
    expect(result.current.figure).toEqual({ value: 99_000, unit: '원' })
  })

  // 집계(`incomeMesoOf`)는 메포를 시세로 메소에 옮겨 센다. 폼이 친 메포를 그대로 그리면 같은 기록이 두 자리에서 다른 수다.
  it('메포는 시세가 있어야 저장되고, 큰 숫자는 시세로 옮긴 메소다', async () => {
    const { result } = await renderHook(() => useEtcIncomeForm(undefined, { lastPointRate: null, dateKey: '2026-11-26' }))
    await act(() => {
      result.current.setOwner('ocid-adel')
      result.current.setCurrency('point')
      result.current.setTypedText('5000')
      result.current.quantity.set('2')
    })
    expect(result.current.canSave).toBe(false)
    await act(() => result.current.setRateText('2500'))
    expect(result.current.canSave).toBe(true)
    expect(result.current.figure).toEqual({ value: 400_000_000, unit: '메소' })
    expect(result.current.draft).toMatchObject({ mesoAmount: null, pointAmount: 10_000, pointPer100mMeso: 2500, quantity: 2 })
  })

  it('메이플 ID 를 고르면 캐릭터 없이 그 ID 에 붙는다', async () => {
    const record = income({ ocid: null, accountId: 'maple-1', mesoAmount: 100_000_000, quantity: 1 })
    const { result } = await renderHook(() => useEtcIncomeForm(record, { lastPointRate: null, dateKey: '2026-11-26' }))
    expect(result.current.draft).toMatchObject({ ocid: null, accountId: 'maple-1' })
  })
})

describe('아이템 판매 폼', () => {
  // 행에는 수수료를 뗀 돈과 뗀 몫만 있다. 요율로 역산하면 내림 때문에 1 메소가 어긋나 고쳐 열고 저장만 해도 금액이 바뀐다.
  it('수수료를 뗀 기록을 고쳐 열고 그대로 저장하면 받은 돈과 뗀 몫이 그대로다', async () => {
    const record = income({
      category: 'item_sale',
      item: '몽환의 벨트',
      itemKind: 'equipment',
      // 1,234,567,891 메소에 5% 를 뗐다. 받은 돈 ÷ 0.95 로 되짚으면 1,234,567,892 가 된다.
      mesoAmount: 1_172_839_497,
      saleFeePercent: 5,
      saleFeeMeso: 61_728_394,
      memo: '길드원에게 직거래로 판매',
    })
    const { result } = await renderHook(() => useItemSaleForm(record, '2026-11-26'))
    expect(result.current.typedText).toBe('1234567891')
    expect(result.current.draft).toEqual(draftOf(record))
  })

  // 장비는 하나를 팔아 금액이 판매 대금이고, 소비 · 기타는 단가 × 수량이다. 종류를 바꾸면 수량만 1 로 돌아간다.
  it('목록에 없는 이름은 종류를 고르고, 세는 종류로 바꾸면 단가 × 수량이 된다', async () => {
    const { result } = await renderHook(() => useItemSaleForm(undefined, '2026-11-26'))
    await act(() => {
      result.current.setOcid('ocid-adel')
      result.current.item.type('직접 친 아이템')
      result.current.setTypedText('1000000')
      result.current.fee.row.onAutoChange(false)
    })
    expect(result.current.showsKind).toBe(true)
    expect(result.current.amountLabel).toBe('판매 대금')
    await act(() => result.current.selectItemKind('소비'))
    await act(() => result.current.quantity.set('3'))
    expect(result.current.amountLabel).toBe('단가')
    expect(result.current.draft).toMatchObject({ item: '직접 친 아이템', itemKey: null, itemKind: 'consumable', quantity: 3, mesoAmount: 3_000_000 })
    await act(() => result.current.selectItemKind('장비'))
    expect(result.current.draft).toMatchObject({ quantity: null, mesoAmount: 1_000_000 })
  })
})
