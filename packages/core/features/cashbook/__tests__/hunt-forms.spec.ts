// 사냥 계산기 · 직접 입력 · 사냥 전리품 판매 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 고쳐 연 기록을 손대지 않고 저장하면 저장된
// 값 그대로여야 하고, 늦게 온 조회가 금액을 바꾸면 안 된다.
import { act, renderHook } from '@testing-library/react-native'

import type { IncomeRecord } from '../../../storage/income'
import { useHuntCalculatorForm } from '../hunt-calculator-form'
import { useHuntLootKinds, useFragmentSettleForm, useLootForm } from '../hunt-loot-sale-form'
import { useHuntManualForm } from '../hunt-manual-form'
import type { MesoRateLoad } from '../meso-rate'
import type { IncomeDraft } from '../records'

const DATE = '2026-11-26'
const GROUND = 'tallahart_land_of_ash_and_silence_1'
const CHARACTERS = [
  { ocid: 'ocid-adel', level: 294 },
  { ocid: 'ocid-kang', level: 292 },
]
const noFloor = () => Promise.resolve(0)

function income(over: Partial<IncomeRecord>): IncomeRecord {
  return {
    id: 'income-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-adel',
    earnedOn: DATE,
    category: 'hunting',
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

/** 폼이 낸 기록을 저장된 기록으로 */
function stored(draft: IncomeDraft): IncomeRecord {
  return { ...draft, id: 'income-1', recordedAt: '2026-11-26T03:00:00Z' }
}

/** 부르는 차례대로 풀 수 있는 메획 조회 */
function deferredMesoRates() {
  const pending = new Map<string, (load: MesoRateLoad) => void>()
  const load = (ocid: string) => new Promise<MesoRateLoad>((resolve) => pending.set(ocid, resolve))
  return { load, resolve: (ocid: string, load: MesoRateLoad) => pending.get(ocid)?.(load) }
}

describe('사냥 계산기 폼', () => {
  // 캐릭터를 빠르게 바꾸면 먼저 부른 응답이 늦게 올 수 있다. 그 값을 받으면 남의 메획이 금액에 박힌다.
  it('캐릭터를 고르면 그 캐릭터의 마지막 사냥이 서고, 늦게 온 앞 캐릭터의 메획은 버린다', async () => {
    const rates = deferredMesoRates()
    const lastHunts = { 'ocid-kang': { groundKey: GROUND, boosts: ['potion', 'retired-boost'], unionTier: 2 as const } }
    const { result } = await renderHook(() =>
      useHuntCalculatorForm(undefined, { dateKey: DATE, characters: CHARACTERS, lastHunts, loadMesoRate: rates.load, loadHuntFragmentFloor: noFloor }),
    )
    await act(() => result.current.selectCharacter('ocid-adel'))
    expect(result.current.ground).toBeNull()
    await act(() => result.current.selectCharacter('ocid-kang'))
    expect(result.current.groundKey).toBe(GROUND)
    // 참조표에서 사라진 아이템은 되살리지 않는다.
    expect(result.current.boosts).toEqual(['potion'])
    expect(result.current.unionTier).toBe(2)
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 200 }))
    expect(result.current.mesoRate).toEqual({ kind: 'loading' })
    await act(async () => rates.resolve('ocid-kang', { kind: 'read', percent: 120 }))
    expect(result.current.mesoRate).toEqual({ kind: 'read', percent: 120 })
    expect(result.current.canSave).toBe(true)
  })

  // 계산 입력을 기록에 함께 남긴다. 고쳐 열 때 그때의 레벨 · 메획으로 다시 세어야 금액이 열 때마다 달라지지 않는다.
  it('계산기로 적은 기록을 고쳐 열고 그대로 저장하면 저장된 값 그대로다', async () => {
    const rates = deferredMesoRates()
    const lastHunts = { 'ocid-adel': { groundKey: GROUND, boosts: ['union'], unionTier: 3 as const } }
    const fresh = await renderHook(() =>
      useHuntCalculatorForm(undefined, { dateKey: DATE, characters: CHARACTERS, lastHunts, loadMesoRate: rates.load, loadHuntFragmentFloor: noFloor }),
    )
    await act(() => fresh.result.current.selectCharacter('ocid-adel'))
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 180 }))
    await act(() => {
      fresh.result.current.setMissedMobs(1)
      fresh.result.current.sojae.set('4')
      fresh.result.current.fragment.setFragments('120')
      fresh.result.current.fragment.setFragmentPrice('5000000')
      fresh.result.current.fragment.fee.row.onAutoChange(false)
    })
    await act(() => fresh.result.current.fragment.fee.row.onSelect('5%'))
    const record = stored(fresh.result.current.draft)
    expect(record.hunt).toMatchObject({ mode: 'calculator', characterLevel: 294, mesoRate: 180, sojae: 4, fragments: 120, fragmentPrice: 5_000_000 })

    // 캐릭터가 그 뒤 레벨업했어도 기록의 레벨로 연다.
    const leveled = [{ ocid: 'ocid-adel', level: 299 }]
    const reopened = await renderHook(() =>
      useHuntCalculatorForm(record, { dateKey: DATE, characters: leveled, lastHunts: {}, loadMesoRate: rates.load, loadHuntFragmentFloor: noFloor }),
    )
    expect(reopened.result.current.draft).toEqual(fresh.result.current.draft)
  })
})

describe('사냥 직접 입력 폼', () => {
  // 계산기 도입 전에 적힌 행은 조각이 없어 합계가 곧 획득 메소다. 되짚는 것이지 지어내는 것이 아니다.
  it('계산기 전에 적은 옛 사냥 행은 합계를 획득 메소로 열고, 그대로 저장하면 금액과 사냥터가 남는다', async () => {
    const record = income({ item: '재와 침묵의 땅 1', itemKey: GROUND, mesoAmount: 1_100_000_000 })
    const { result } = await renderHook(() => useHuntManualForm(record, { dateKey: DATE, loadHuntFragmentFloor: noFloor }))
    expect(result.current.typedMesoText).toBe('1100000000')
    expect(result.current.canSave).toBe(true)
    expect(result.current.draft).toMatchObject({
      mesoAmount: 1_100_000_000,
      item: '재와 침묵의 땅 1',
      itemKey: GROUND,
      hunt: { mode: 'manual', typedMeso: 1_100_000_000, sojae: 1, fragments: 0, fragmentPrice: null },
    })
  })

  // 빈 가격은 안 판 조각이라 보관에 들고, 0 은 0 메소에 판 기록이다. 둘을 접으면 판 조각이 보관으로 바뀐다.
  it('조각 가격의 빈 칸과 0 을 가른다. 가격을 적었을 때만 수수료 칸이 찬다', async () => {
    const { result } = await renderHook(() => useHuntManualForm(undefined, { dateKey: DATE, loadHuntFragmentFloor: noFloor }))
    await act(() => {
      result.current.setOcid('ocid-adel')
      result.current.setTypedMesoText('500000000')
      result.current.fragment.setFragments('0030')
      result.current.fragment.fee.row.onAutoChange(false)
    })
    await act(() => result.current.fragment.fee.row.onSelect('3%'))
    expect(result.current.fragment.fragmentsText).toBe('30')
    expect(result.current.draft).toMatchObject({ saleFeePercent: null, saleFeeMeso: null, mesoAmount: 500_000_000 })
    await act(() => result.current.fragment.setFragmentPrice('000'))
    expect(result.current.fragment.fragmentPriceText).toBe('0')
    expect(result.current.draft).toMatchObject({ saleFeePercent: 3, saleFeeMeso: 0, hunt: { fragmentPrice: 0 } })
    await act(() => result.current.fragment.setFragmentPrice(''))
    expect(result.current.draft).toMatchObject({ saleFeePercent: null, hunt: { fragmentPrice: null } })
  })
})

describe('사냥 전리품 판매 폼', () => {
  // 행에는 수수료를 뗀 돈과 뗀 몫, 개수만 있다. 요율로 역산하면 내림 때문에 단가가 1 메소 어긋나 고쳐 열고 저장만 해도 금액이 바뀐다.
  it('이벤트 전리품을 고쳐 열면 그 아이템 하나만 서고, 그대로 저장하면 받은 돈과 뗀 몫이 그대로다', async () => {
    const all = await renderHook(() => useHuntLootKinds(undefined, 'hunt_loot_sale', '2026-11-01'))
    const event = all.result.current.items.find((item) => item.type === 'event')
    expect(all.result.current.kinds).toEqual(['fragment', 'consumable', 'event'])
    const record = income({
      category: 'hunt_loot_sale',
      earnedOn: '2026-11-01',
      itemKey: event?.key ?? null,
      // 개당 3,333,333 메소 × 7개 = 23,333,331 에서 5% 를 뗐다.
      mesoAmount: 22_166_665,
      saleFeeMeso: 1_166_666,
      saleFeePercent: 5,
      quantity: 7,
    })
    const kinds = await renderHook(() => useHuntLootKinds(record, 'hunt_loot_sale', '2026-11-01'))
    expect(kinds.result.current.items.map((item) => item.key)).toEqual([event?.key])
    const { result } = await renderHook(() =>
      useLootForm(record, { ocid: 'ocid-adel', dateKey: '2026-11-01', items: kinds.result.current.items, auction: true }),
    )
    expect(result.current.typedOf(record.itemKey ?? '')).toEqual({ price: '3333333', count: '7' })
    const { id: _id, recordedAt: _recordedAt, ...draft } = record
    expect(result.current.drafts).toEqual([draft])
  })

  // 한 줄로 묶으면 캐릭터별로 세는 보관이 어느 캐릭터에서도 줄지 않는다.
  it('모든 캐릭터로 정산하면 보관이 있는 캐릭터마다 그 보관을 한 줄씩 저장한다', async () => {
    const storage: Record<string, number> = { 'ocid-adel': 40, 'ocid-kang': 0 }
    const loadFragmentStorage = (ocid: string) => Promise.resolve(storage[ocid] ?? null)
    const { result } = await renderHook(() =>
      useFragmentSettleForm(undefined, { ocid: 'all', dateKey: DATE, characters: CHARACTERS, loadFragmentStorage }),
    )
    await act(async () => {})
    await act(() => {
      result.current.setPriceText('5000000')
      result.current.fee.row.onAutoChange(false)
    })
    expect(result.current.storage).toBe(40)
    expect(result.current.count).toBe(40)
    expect(result.current.canSave).toBe(true)
    expect(result.current.drafts).toEqual([
      expect.objectContaining({ ocid: 'ocid-adel', category: 'sol_erda_fragment', quantity: 40, mesoAmount: 200_000_000 }),
    ])
  })
})
