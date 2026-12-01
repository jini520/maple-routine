// 판매 분배금 계산기의 입력 상태. 앱 화면과 웹 페이지가 같은 훅을 써서 같은 입력에서 같은 정산 금액을 낸다. 계산식의 불변식은
// `lib/__tests__/item-split.test.ts` 가 보고, 여기서는 칸의 글자 · 단위 · 분배 방식이 어떤 인자로 가는지 본다.
import { act, renderHook } from '@testing-library/react-native'

import { transferPerMember, MAX_SALE_PRICE_MESO } from '../../../lib/cashbook/item-split'
import { __resetMesoUnitsForTest, mesoUnitOf } from '../../input-card/meso-unit'
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import { useItemSplit } from '../use-item-split'

const 억 = 100_000_000

beforeEach(() => {
  installFakePreferences()
  __resetMesoUnitsForTest()
})

describe('useItemSplit', () => {
  // 비어 있는 판매가는 0 메소다. 정산 금액 카드는 이 0 을 보고 금액 대신 입력을 청한다.
  it('처음에는 판매가가 비어 있고 2명 · 3% · 3% · 기본 분배다', async () => {
    const { result } = await renderHook(() => useItemSplit())

    expect(result.current.saleText).toBe('')
    expect(result.current.salePriceMeso).toBe(0)
    expect([result.current.partySize, result.current.saleFeePercent, result.current.splitFeePercent]).toEqual([2, 3, 3])
    expect(result.current.mode).toBe('기본')
  })

  it('친 판매가와 고른 값으로 정산 금액을 낸다', async () => {
    const { result } = await renderHook(() => useItemSplit())

    await act(() => result.current.typeSale('1000000000'))
    await act(() => result.current.setPartySize(4))
    await act(() => result.current.setSplitFeePercent(5))

    expect(result.current.transfer).toBe(
      transferPerMember({ salePriceMeso: 10 * 억, partySize: 4, saleFeePercent: 3, splitFeePercent: 5 }),
    )
  })

  // 붙여 넣은 큰 수가 앞 글자로 되돌아가면 무엇이 잘못됐는지 모른다. 상한을 넘으면 계산이 안전 정수를 벗어난다.
  it('상한을 넘는 판매가와 칩은 상한에서 멈춘다', async () => {
    const { result } = await renderHook(() => useItemSplit())

    await act(() => result.current.typeSale('99999999999999999'))
    expect(result.current.salePriceMeso).toBe(MAX_SALE_PRICE_MESO)

    await act(() => result.current.addSale(100 * 억))
    expect(result.current.salePriceMeso).toBe(MAX_SALE_PRICE_MESO)
  })

  it('단위를 바꾸면 값은 그대로 두고 칸의 글자만 그 단위로 다시 적고, 고른 단위를 기억한다', async () => {
    const { result } = await renderHook(() => useItemSplit())

    await act(() => result.current.typeSale('3300000000'))
    await act(() => result.current.selectUnit('eok'))

    expect(result.current.saleText).toBe('33')
    expect(result.current.salePriceMeso).toBe(33 * 억)
    expect(mesoUnitOf('itemSplit')).toBe('eok')
  })

  // 비율은 `나 : 나머지` 두 쪽이라 파티원 수가 안 들어간다. 기본으로 돌아오면 바꿔 둔 파티원 수가 그대로여야 한다.
  it('비율을 고르면 50% 로 시작해 친 % 로 세고, 기본으로 돌아오면 파티원 수가 그대로다', async () => {
    const { result } = await renderHook(() => useItemSplit())
    await act(() => result.current.typeSale('1000000000'))
    await act(() => result.current.setPartySize(5))

    await act(() => result.current.selectMode('비율'))
    expect(result.current.percentText).toBe('50')
    expect(result.current.transfer).toBe(
      transferPerMember({ salePriceMeso: 10 * 억, partySize: 2, saleFeePercent: 3, splitFeePercent: 3 }),
    )

    await act(() => result.current.typePercent('40'))
    expect(result.current.transfer).toBe(
      transferPerMember({ salePriceMeso: 10 * 억, partySize: 5, saleFeePercent: 3, splitFeePercent: 3, myShare: 40_000, sharesTotal: 100_000 }),
    )

    await act(() => result.current.selectMode('기본'))
    expect(result.current.partySize).toBe(5)
  })

  it('초기화는 판매가만 비운다', async () => {
    const { result } = await renderHook(() => useItemSplit())
    await act(() => result.current.typeSale('1000000000'))
    await act(() => result.current.setPartySize(3))

    await act(() => result.current.clearSale())

    expect(result.current.salePriceMeso).toBe(0)
    expect(result.current.partySize).toBe(3)
  })
})
