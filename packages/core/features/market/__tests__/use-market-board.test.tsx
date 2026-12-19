// MASPI 목록의 상태. 앱 목록 화면과 웹 페이지가 같은 훅으로 같은 줄을 세운다. 줄의 이름 · 차례 규칙은 `catalog.test.ts` 가 보고,
// 여기서는 고른 종류의 목록이 기준가 차례로 나오는지 본다.
jest.mock('../query', () => ({ useMarketItems: jest.fn() }))

import { act, renderHook } from '@testing-library/react-native'

import { itemsTable } from '../../../lib/item-catalog'
import type { MarketEntry } from '../../../server/market'
import { useMarketItems } from '../query'
import { useMarketBoard } from '../use-market-board'

function 시세(itemKey: string, price: number): MarketEntry {
  return { itemKey, price, changePct: null, low: null, high: null, grade: 'normal', spark: [] }
}

afterEach(() => jest.clearAllMocks())

describe('useMarketBoard', () => {
  it('장비로 열고 소비로 바꿀 수 있으며, 둘 다 서버 차례가 아니라 기준가가 높은 차례로 세운다', async () => {
    jest.mocked(useMarketItems).mockReturnValue({
      date: '2026-12-18',
      // 서버는 판 사람 수 차례로 준다.
      equipment: [시세('magic_eyepatch', 2_600_000_000), 시세('restraint_ring_lv4', 3_300_000_000)],
      consumable: [시세('life_whetstone', 433_000_000), 시세('faith_whetstone', 1_610_000_000)],
    })
    const { result } = await renderHook(() => useMarketBoard())

    expect(result.current.kind).toBe('장비')
    expect(result.current.entries?.map((entry) => entry.itemKey)).toEqual(['restraint_ring_lv4', 'magic_eyepatch'])
    expect(result.current.date).toBe('2026-12-18')

    await act(() => result.current.selectKind('소비'))
    expect(result.current.entries?.map((entry) => entry.itemKey)).toEqual(['faith_whetstone', 'life_whetstone'])
  })

  it('받는 동안은 모른다고 하고, 시세가 없다는 답이면 빈 목록이다', async () => {
    jest.mocked(useMarketItems).mockReturnValue(undefined)
    const { result, rerender } = await renderHook(() => useMarketBoard())
    expect(result.current.entries).toBeUndefined()

    jest.mocked(useMarketItems).mockReturnValue(null)
    await rerender(undefined)
    expect(result.current.entries).toEqual([])
  })

  // 웹은 게임 데이터를 페이지보다 늦게 받는다.
  it('아이템 표를 받기 전에는 시세가 와도 받는 중이고, 표가 오면 줄이 선다', async () => {
    const table = itemsTable.get()
    itemsTable.set({ ...table, items: [] })
    jest.mocked(useMarketItems).mockReturnValue({ date: '2026-12-18', equipment: [시세('magic_eyepatch', 2_600_000_000)], consumable: [] })
    const { result } = await renderHook(() => useMarketBoard())
    expect(result.current.entries).toBeUndefined()

    await act(() => itemsTable.set(table))
    expect(result.current.entries).toHaveLength(1)
  })
})
