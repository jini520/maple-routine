// MASPI 목록의 상태. 앱 목록 화면과 웹 페이지가 같은 훅으로 같은 월드 · 같은 줄을 세운다. 줄의 이름 · 차례 규칙은 `catalog.test.ts`
// 가 보고, 여기서는 고른 종류 · 월드가 어느 쿼리로 가고 상세를 어느 월드로 부르는지 본다.
jest.mock('../query', () => ({ useMarketItems: jest.fn() }))
jest.mock('../representative', () => ({ useRepresentativeWorldKey: jest.fn() }))

import { act, renderHook } from '@testing-library/react-native'

import type { MarketEntry, MarketItemsResponse } from '../../../server/market'
import { useMarketItems } from '../query'
import { useRepresentativeWorldKey } from '../representative'
import { useMarketBoard } from '../use-market-board'

function 시세(itemKey: string, price: number): MarketEntry {
  return { itemKey, price, changePct: null, low: null, high: null, grade: 'normal', spark: [] }
}

function 목록(world: string): MarketItemsResponse {
  return {
    date: '2026-11-15',
    // 서버는 판 사람 수 차례로 준다.
    equipment: [시세('magic_eyepatch', 2_600_000_000), 시세('restraint_ring_lv4', 3_300_000_000)],
    consumable: { world, items: [시세(`${world}_item`, 700_000_000)] },
  }
}

beforeEach(() => {
  jest.mocked(useRepresentativeWorldKey).mockReturnValue('eos')
  jest.mocked(useMarketItems).mockImplementation((world) => (world === null ? undefined : 목록(world)))
})

afterEach(() => jest.clearAllMocks())

describe('useMarketBoard', () => {
  it('장비로 열고, 서버 차례가 아니라 기준가가 높은 차례로 세우며, 상세는 월드와 상관없는 general 로 부른다', async () => {
    const { result } = await renderHook(() => useMarketBoard())

    expect(result.current.kind).toBe('장비')
    expect(result.current.entries?.map((entry) => entry.itemKey)).toEqual(['restraint_ring_lv4', 'magic_eyepatch'])
    expect(result.current.scope).toBe('general')
    expect(result.current.date).toBe('2026-11-15')
  })

  it('소비는 대표 캐릭터의 월드 목록이고, 월드를 고르면 그 월드로 다시 부르며 상세도 그 월드다', async () => {
    const { result } = await renderHook(() => useMarketBoard())

    await act(() => result.current.selectKind('소비'))
    expect(result.current.world).toBe('eos')
    expect(result.current.entries?.map((entry) => entry.itemKey)).toEqual(['eos_item'])
    expect(result.current.scope).toBe('eos')

    await act(() => result.current.selectWorld('bera'))
    expect(jest.mocked(useMarketItems)).toHaveBeenLastCalledWith('bera')
    expect(result.current.scope).toBe('bera')
  })

  // 웹에서 로그인하지 않았으면 대표 캐릭터가 없다.
  it('대표 캐릭터가 없으면 고르개의 첫 월드다', async () => {
    jest.mocked(useRepresentativeWorldKey).mockReturnValue(null)
    const { result } = await renderHook(() => useMarketBoard())

    expect(result.current.world).toBe('scania')
  })
})
