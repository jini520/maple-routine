// 지출 심볼 강화 · 헥사 매트릭스 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 고쳐 연 기록을 손대지 않고 저장하면 저장된 값
// 그대로여야 하고, 늦게 온 기억 · 보관은 지금 고른 캐릭터의 것만 쓴다.
import { act, renderHook } from '@testing-library/react-native'

import type { HexaStorages } from '../../../lib/cashbook/hexa-matrix'
import { symbolUpgradeCost, findSymbol } from '../../../lib/cashbook/symbol-costs'
import type { SpendRecord } from '../../../storage/spend'
import { useHexaMatrixForm } from '../hexa-matrix-form'
import { symbolEarliestDateKey, useSymbolSpendForm } from '../symbol-spend-form'

const DATE = '2026-10-01'

function spend(over: Partial<SpendRecord>): SpendRecord {
  return {
    id: 'spend-1',
    recordedAt: '2026-10-01T03:00:00Z',
    ocid: 'ocid-ren',
    spentOn: DATE,
    category: 'symbol',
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

/** 부른 차례대로 손으로 풀어 주는 콜백. 늦게 오는 응답을 흉내 낸다 */
function deferred<T>() {
  const pending: { args: unknown[]; resolve: (value: T) => void }[] = []
  const load = jest.fn((...args: unknown[]) => new Promise<T>((resolve) => pending.push({ args, resolve })))
  return { load, pending }
}

describe('심볼 강화 폼', () => {
  const characters = [
    { ocid: 'ocid-ren', level: 285 },
    { ocid: 'ocid-low', level: 205 },
  ]

  // 기억은 캐릭터를 고를 때 읽어 늦게 온다. 그 사이 심볼을 먼저 고르면 강화 전이 묶음의 기본값에 머물러 엉뚱한 단계 비용이 잡힌다.
  it('기억한 레벨이 심볼을 고른 뒤에 와도 강화 전이 그 레벨로 맞춰지고, 착용 레벨이 모자란 캐릭터로 바꾸면 고른 심볼이 풀린다', async () => {
    const { load, pending } = deferred<Record<string, number>>()
    const { result } = await renderHook(() => useSymbolSpendForm(undefined, { dateKey: DATE, characters, loadRememberedLevels: load }))

    await act(() => result.current.selectCharacter('ocid-ren'))
    await act(() => result.current.selectSymbol('chew_chew'))
    // 아케인의 기본 범위로 먼저 선다.
    expect(result.current.range).toEqual({ from: 7, to: 12 })

    await act(async () => pending[0]!.resolve({ chew_chew: 15 }))
    expect(result.current.range).toEqual({ from: 15, to: 16 })
    expect(result.current.editingEnd).toBe('from')
    expect(result.current.amount).toBe(symbolUpgradeCost(findSymbol('chew_chew')!.symbol, 15, 16, DATE))
    expect(result.current.canSave).toBe(true)

    // 츄츄 아일랜드는 210 부터라 205 캐릭터는 못 쓴다.
    await act(() => result.current.selectCharacter('ocid-low'))
    expect(result.current.symbolKey).toBeNull()
    expect(result.current.canSave).toBe(false)
  })

  it('고쳐 연 기록을 그대로 저장하면 심볼 · 레벨 · 금액이 그대로다', async () => {
    const record = spend({ item: '소멸의 여로 Lv.3 → 7', itemKey: 'road_of_vanishing', levelFrom: 3, levelTo: 7, mesoAmount: 7_700_000 })
    const { result } = await renderHook(() =>
      useSymbolSpendForm(record, { dateKey: DATE, characters, loadRememberedLevels: async () => ({ road_of_vanishing: 10 }) }),
    )
    // 수정은 기억이 와도 기록의 레벨을 지킨다.
    await act(() => result.current.selectCharacter('ocid-ren'))
    expect(result.current.draft).toEqual(draftOf(record))
    expect(result.current.canSave).toBe(true)
  })

  // 비용 표의 첫날 전에는 단계 비용이 없다. 달력은 그 날을 못 고르게 하고, 그 전 날로 열린 새 폼은 저장을 막는다.
  it('가장 이른 날은 비용 표의 첫날이고, 그 전 날로 연 새 기록은 저장할 수 없다', async () => {
    expect(symbolEarliestDateKey('2026-01-01')).toBe('2026-09-17')
    expect(symbolEarliestDateKey('2026-10-01')).toBe('2026-10-01')

    const { result } = await renderHook(() =>
      useSymbolSpendForm(undefined, { dateKey: '2026-09-10', characters, loadRememberedLevels: async () => ({}) }),
    )
    await act(() => result.current.selectCharacter('ocid-ren'))
    await act(() => result.current.selectSymbol('road_of_vanishing'))
    expect(result.current.canSave).toBe(false)
    // 저장할 기록도 내지 않는다. 화면은 `draft` 가 있을 때만 저장하므로, 저장을 막는 조건이 `draft` 에도 같아야 0 메소 기록이 안 생긴다.
    expect(result.current.draft).toBeNull()
  })
})

describe('헥사 매트릭스 폼', () => {
  const characters = [
    { ocid: 'ocid-ren', jobClass: '렌' },
    { ocid: 'ocid-hero', jobClass: '히어로' },
  ]
  const 선참 = '매화검 본초 : 선참 VI'
  const noChecks = { useStorage: false, storageAsSpend: false }

  // 강화에 쓴 조각은 필요 조각에서 활성화 몫을 뺀 값이다. 되살리지 않으면 고쳐 열고 저장만 해도 활성화 몫이 한 번 더 붙는다.
  it('활성화를 포함한 헥사 스탯 기록을 고쳐 열면 강화 조각을 되살리고, 그대로 저장하면 조각 · 가격 · 금액이 그대로다', async () => {
    const record = spend({
      category: 'hexa_matrix',
      item: '헥사 스탯 Ⅱ',
      itemKey: 'hexa_stat_2',
      mesoAmount: 340 * 7_200_000,
      hexa: { fragmentCount: 340, untradableFragmentCount: 0, fragmentPrice: 7_200_000, activation: true, useStorage: false, storageAsSpend: false, storageUses: [] },
    })
    // 콜백은 렌더 밖에서 만든다. 렌더마다 새 함수면 보관 조회가 렌더마다 다시 돈다.
    const loadHexaStorages = async () => null
    const { result } = await renderHook(() =>
      useHexaMatrixForm(record, { dateKey: DATE, characters, hexaStorageChecks: noChecks, loadRememberedLevels: async () => ({}), loadHexaStorages }),
    )
    expect(result.current.mode).toBe('헥사 스탯')
    expect(result.current.enhanceText).toBe('140')
    expect(result.current.fragmentDetail).toBe('활성화 200 + 강화 140')
    expect(result.current.draft).toEqual(draftOf(record))
  })

  // 캐릭터를 빠르게 바꾸면 앞 캐릭터의 보관이 늦게 온다. 그것을 쓰면 다른 캐릭터의 조각이 줄어든다.
  it('캐릭터를 바꾼 뒤 늦게 온 앞 캐릭터의 보관은 쓰지 않고, 보관이 필요 조각을 다 채우면 가격 없이 0 메소로 저장한다', async () => {
    const { load, pending } = deferred<HexaStorages | null>()
    const { result } = await renderHook(() =>
      useHexaMatrixForm(undefined, {
        dateKey: DATE,
        characters,
        hexaStorageChecks: { useStorage: true, storageAsSpend: false },
        loadRememberedLevels: async () => ({ [선참]: 25 }),
        loadHexaStorages: load,
      }),
    )
    await act(() => result.current.selectCharacter('ocid-hero'))
    await act(() => result.current.selectCharacter('ocid-ren'))
    await act(() => result.current.selectCore(선참))
    await act(() => result.current.changeRange({ range: { from: 25, to: 28 }, editing: 'to' }))
    // 마스터리 25→26 110 · 26→27 115 · 27→28 120
    expect(result.current.fragments).toBe(345)

    await act(async () => pending[0]!.resolve({ other: null, hunts: [{ ocid: 'ocid-hero', stored: 9_999 }] }))
    expect(result.current.allocation).toBeNull()
    expect(result.current.canSave).toBe(false)

    await act(async () => pending[1]!.resolve({ other: null, hunts: [{ ocid: 'ocid-ren', stored: 500 }] }))
    expect(pending[1]!.args).toEqual(['ocid-ren', DATE, undefined])
    expect(result.current.left).toBe(0)
    expect(result.current.priceNeeded).toBe(false)
    expect(result.current.canSave).toBe(true)
    expect(result.current.draft).toMatchObject({
      itemKey: 선참,
      item: `${선참} Lv.25 → 28`,
      mesoAmount: 0,
      hexa: { fragmentCount: 345, fragmentPrice: null, useStorage: true, storageUses: [{ ocid: 'ocid-ren', fragments: 345 }] },
    })
  })
})
