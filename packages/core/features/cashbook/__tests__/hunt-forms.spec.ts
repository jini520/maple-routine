// 사냥 계산기 · 핸즈 · 직접 입력 · 사냥 전리품 판매 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 고쳐 연 기록을 손대지 않고 저장하면 저장된
// 값 그대로여야 하고, 늦게 온 조회가 금액을 바꾸면 안 된다.
import { act, renderHook } from '@testing-library/react-native'

import { NEXT_CORE, NEXT_REGION, seedCoreRegions, ULTIMA_CORE, ULTIMA_POLIS } from '../../../__fixtures__/game-data/core-regions'
import type { IncomeRecord } from '../../../storage/income'
import { useHuntCalculatorForm } from '../hunt-calculator-form'
import { heldNotesOf, settleItemsOf, useHeldLoot, useHuntLootKinds, useLootForm, useSettleForm, type HeldStandIn } from '../hunt-loot-sale-form'
import type { HuntLootCell } from '../hunt-fragments'
import { useHuntHandsForm } from '../hunt-hands-form'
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
const noCoreFloors = () => Promise.resolve({})
const FLOORS = { loadHuntFragmentFloor: noFloor, loadHuntCoreFloors: noCoreFloors }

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
  // 마지막 사냥이 서면 메획을 읽기 전에도 금액이 차서, 그때 저장하면 메획 0 으로 센 금액이 박힌다.
  it('캐릭터를 고르면 그 캐릭터의 마지막 사냥이 서고, 메획을 읽는 동안에는 저장이 꺼지며, 늦게 온 앞 캐릭터의 메획은 버린다', async () => {
    const rates = deferredMesoRates()
    const lastHunts = { 'ocid-kang': { groundKey: GROUND, boosts: ['potion', 'retired-boost'], unionTier: 2 as const } }
    const { result } = await renderHook(() =>
      useHuntCalculatorForm(undefined, { dateKey: DATE, characters: CHARACTERS, lastHunts, loadMesoRate: rates.load, typedMesoRates: {}, ...FLOORS }),
    )
    await act(() => result.current.selectCharacter('ocid-adel'))
    expect(result.current.ground).toBeNull()
    await act(() => result.current.selectCharacter('ocid-kang'))
    expect(result.current.groundKey).toBe(GROUND)
    // 참조표에서 사라진 아이템은 되살리지 않는다.
    expect(result.current.boosts).toEqual(['potion'])
    expect(result.current.unionTier).toBe(2)
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 200 }))
    expect(result.current.mesoRate.loading).toBe(true)
    expect(result.current.huntMeso).toBeGreaterThan(0)
    expect(result.current.canSave).toBe(false)
    await act(async () => rates.resolve('ocid-kang', { kind: 'read', percent: 120 }))
    expect(result.current.mesoRate).toMatchObject({ loading: false, text: '120' })
    expect(result.current.canSave).toBe(true)
  })

  // 계산 입력을 기록에 함께 남긴다. 고쳐 열 때 그때의 레벨 · 메획으로 다시 세어야 금액이 열 때마다 달라지지 않는다.
  it('계산기로 적은 기록을 고쳐 열고 그대로 저장하면 저장된 값 그대로다', async () => {
    const rates = deferredMesoRates()
    const lastHunts = { 'ocid-adel': { groundKey: GROUND, boosts: ['union'], unionTier: 3 as const } }
    const fresh = await renderHook(() =>
      useHuntCalculatorForm(undefined, { dateKey: DATE, characters: CHARACTERS, lastHunts, loadMesoRate: rates.load, typedMesoRates: {}, ...FLOORS }),
    )
    await act(() => fresh.result.current.selectCharacter('ocid-adel'))
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 180 }))
    await act(() => {
      fresh.result.current.setMissedMobs(1)
      fresh.result.current.sojae.set('4')
      fresh.result.current.fragment.cells[0]!.setCount('120')
      fresh.result.current.fragment.cells[0]!.setPrice('5000000')
      fresh.result.current.fragment.fee.row.onAutoChange(false)
    })
    await act(() => fresh.result.current.fragment.fee.row.onSelect('5%'))
    const record = stored(fresh.result.current.draft)
    expect(record.hunt).toMatchObject({ mode: 'calculator', characterLevel: 294, mesoRate: 180, sojae: 4, fragments: 120, fragmentPrice: 5_000_000 })

    // 캐릭터가 그 뒤 레벨업했어도 기록의 레벨로 연다.
    const leveled = [{ ocid: 'ocid-adel', level: 299 }]
    const reopened = await renderHook(() =>
      useHuntCalculatorForm(record, { dateKey: DATE, characters: leveled, lastHunts: {}, loadMesoRate: rates.load, typedMesoRates: {}, ...FLOORS }),
    )
    expect(reopened.result.current.draft).toEqual(fresh.result.current.draft)
  })
})

describe('사냥 직접 입력 폼', () => {
  // 계산기 도입 전에 적힌 행은 조각이 없어 합계가 곧 획득 메소다. 되짚는 것이지 지어내는 것이 아니다.
  it('계산기 전에 적은 옛 사냥 행은 합계를 획득 메소로 열고, 그대로 저장하면 금액과 사냥터가 남는다', async () => {
    const record = income({ item: '재와 침묵의 땅 1', itemKey: GROUND, mesoAmount: 1_100_000_000 })
    const { result } = await renderHook(() => useHuntManualForm(record, { dateKey: DATE, characters: CHARACTERS, ...FLOORS }))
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
    const { result } = await renderHook(() => useHuntManualForm(undefined, { dateKey: DATE, characters: CHARACTERS, ...FLOORS }))
    await act(() => {
      result.current.selectCharacter('ocid-adel')
      result.current.setTypedMesoText('500000000')
      result.current.fragment.cells[0]!.setCount('0030')
      result.current.fragment.fee.row.onAutoChange(false)
    })
    await act(() => result.current.fragment.fee.row.onSelect('3%'))
    expect(result.current.fragment.cells[0]?.countText).toBe('30')
    expect(result.current.draft).toMatchObject({ saleFeePercent: null, saleFeeMeso: null, mesoAmount: 500_000_000 })
    await act(() => result.current.fragment.cells[0]!.setPrice('000'))
    expect(result.current.fragment.cells[0]?.priceText).toBe('0')
    expect(result.current.draft).toMatchObject({ saleFeePercent: 3, saleFeeMeso: 0, hunt: { fragmentPrice: 0 } })
    await act(() => result.current.fragment.cells[0]!.setPrice(''))
    expect(result.current.draft).toMatchObject({ saleFeePercent: null, hunt: { fragmentPrice: null } })
  })
})

describe('사냥 핸즈 폼', () => {
  /** 294레벨 · 1시간 · 메획 165 + 50. 294 × 7.5 × 305 × 60 × 3.15 */
  const ADEL_ONE_HOUR = 129_190_950

  // 핸즈 혜택은 캐릭터 메획에 더한다. 캐릭터를 빠르게 바꾸면 먼저 부른 응답이 늦게 올 수 있고, 그 값을 받으면 남의 메획이 금액에 박힌다.
  // 핸즈는 캐릭터만 고르면 레벨과 1시간으로 금액이 차서, 읽는 동안 저장하면 혜택 50% 만으로 센 금액이 박힌다.
  it('캐릭터를 고르면 메획을 읽어 `메획 + 50` 으로 세고, 읽는 동안에는 저장이 꺼지며, 늦게 온 앞 캐릭터의 메획은 버린다', async () => {
    const rates = deferredMesoRates()
    const { result } = await renderHook(() =>
      useHuntHandsForm(undefined, { dateKey: DATE, characters: CHARACTERS, loadMesoRate: rates.load, typedMesoRates: {}, ...FLOORS }),
    )
    expect(result.current.hours.text).toBe('1')
    expect(result.current.canSave).toBe(false)
    await act(() => result.current.selectCharacter('ocid-kang'))
    await act(() => result.current.selectCharacter('ocid-adel'))
    await act(async () => rates.resolve('ocid-kang', { kind: 'read', percent: 300 }))
    expect(result.current.mesoRate.loading).toBe(true)
    expect(result.current.huntMeso).toBeGreaterThan(0)
    expect(result.current.canSave).toBe(false)
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 165 }))
    expect(result.current.appliedRate).toBe(215)
    expect(result.current.huntMeso).toBe(ADEL_ONE_HOUR)
    expect(result.current.canSave).toBe(true)
    expect(result.current.draft).toMatchObject({
      ocid: 'ocid-adel',
      category: 'hunting',
      item: null,
      itemKey: null,
      quantity: null,
      mesoAmount: ADEL_ONE_HOUR,
      hunt: { mode: 'hands', characterLevel: 294, hours: 1, mesoRate: 165, fragments: 0, fragmentPrice: null },
    })
  })

  it('시간을 늘리면 그만큼 곱하고, 시간을 비우면 저장이 꺼진다', async () => {
    const read = () => Promise.resolve<MesoRateLoad>({ kind: 'read', percent: 165 })
    const { result } = await renderHook(() => useHuntHandsForm(undefined, { dateKey: DATE, characters: CHARACTERS, loadMesoRate: read, typedMesoRates: {}, ...FLOORS }))
    await act(() => result.current.selectCharacter('ocid-adel'))
    await act(() => result.current.hours.set('3'))
    expect(result.current.huntMeso).toBe(ADEL_ONE_HOUR * 3)
    expect(result.current.draft.hunt).toMatchObject({ hours: 3 })
    await act(() => result.current.hours.set(''))
    expect(result.current.canSave).toBe(false)
  })

  // 친 값에 혜택이 한 번 더 붙지 않도록 치는 것도 저장하는 것도 캐릭터 몫이다.
  it('메획을 못 읽은 캐릭터는 마지막 성공값이 서고, 친 캐릭터 메획에 혜택을 더해 센다', async () => {
    const fallback = () => Promise.resolve<MesoRateLoad>({ kind: 'fallback', percent: 120 })
    const { result } = await renderHook(() =>
      useHuntHandsForm(undefined, { dateKey: DATE, characters: CHARACTERS, loadMesoRate: fallback, typedMesoRates: {}, ...FLOORS }),
    )
    await act(() => result.current.selectCharacter('ocid-adel'))
    expect(result.current.mesoRate.text).toBe('120')
    expect(result.current.appliedRate).toBe(170)
    await act(() => result.current.mesoRate.set('100'))
    expect(result.current.appliedRate).toBe(150)
    expect(result.current.draft.hunt).toMatchObject({ mesoRate: 100 })
  })

  // 그때의 레벨 · 메획으로 다시 세어야 금액이 열 때마다 달라지지 않는다.
  it('핸즈로 적은 기록을 고쳐 열고 그대로 저장하면 저장된 값 그대로이고, 메획을 다시 부르지 않는다', async () => {
    const read = jest.fn(() => Promise.resolve<MesoRateLoad>({ kind: 'read', percent: 165 }))
    const fresh = await renderHook(() => useHuntHandsForm(undefined, { dateKey: DATE, characters: CHARACTERS, loadMesoRate: read, typedMesoRates: {}, ...FLOORS }))
    await act(() => fresh.result.current.selectCharacter('ocid-adel'))
    await act(() => {
      fresh.result.current.hours.set('2')
      fresh.result.current.fragment.cells[0]!.setCount('52')
      fresh.result.current.fragment.cells[0]!.setPrice('110000')
      fresh.result.current.fragment.fee.row.onAutoChange(false)
    })
    await act(() => fresh.result.current.fragment.fee.row.onSelect('5%'))
    const record = stored(fresh.result.current.draft)
    expect(record).toMatchObject({ saleFeePercent: 5, hunt: { mode: 'hands', characterLevel: 294, hours: 2, mesoRate: 165, fragments: 52 } })
    read.mockClear()

    // 캐릭터가 그 뒤 레벨업했어도 기록의 레벨로 연다.
    const leveled = [{ ocid: 'ocid-adel', level: 299 }]
    const reopened = await renderHook(() => useHuntHandsForm(record, { dateKey: DATE, characters: leveled, loadMesoRate: read, typedMesoRates: {}, ...FLOORS }))
    expect(reopened.result.current.draft).toEqual(fresh.result.current.draft)
    expect(read).not.toHaveBeenCalled()
  })
})

/**
 * 메소 획득량은 캐릭터를 고른 뒤 늘 칠 수 있고, 새 기록에서 친 값은 넥슨 값이 넘어설 때까지 캐릭터마다 남는다. 계산기와 핸즈가 같은 칸
 * 규칙을 쓰므로 표는 핸즈로 본다. 핸즈는 사냥터 없이 캐릭터만 고르면 금액이 서서 칸만 볼 수 있다.
 */
describe('메소 획득량', () => {
  function handsForm(typedMesoRates: Readonly<Record<string, number>>, loadMesoRate: (ocid: string) => Promise<MesoRateLoad>, editing?: IncomeRecord) {
    return renderHook(() => useHuntHandsForm(editing, { dateKey: DATE, characters: CHARACTERS, loadMesoRate, typedMesoRates, ...FLOORS }))
  }
  const loaded = (load: MesoRateLoad) => () => Promise.resolve(load)

  // 한 번 친 값이 그 뒤에 오른 세팅을 가리지 않게, 넥슨 값이 친 값보다 크면 친 값을 지우고 넥슨 값을 따른다.
  it.each<[string, Record<string, number>, MesoRateLoad, string, object]>([
    ['친 값이 없고 읽었으면 넥슨 값', {}, { kind: 'read', percent: 165 }, '165', {}],
    ['친 값이 없고 못 읽었으면 마지막 성공값', {}, { kind: 'fallback', percent: 150 }, '150', {}],
    ['친 값도 마지막 성공값도 없으면 빈 칸', {}, { kind: 'fallback', percent: null }, '', {}],
    ['넥슨 값이 친 값보다 크면 넥슨 값이고 저장할 때 친 값을 지운다', { 'ocid-adel': 180 }, { kind: 'read', percent: 200 }, '200', { typedMesoRate: { kind: 'clear' } }],
    ['넥슨 값이 친 값과 같으면 친 값', { 'ocid-adel': 180 }, { kind: 'read', percent: 180 }, '180', {}],
    ['넥슨 값이 친 값보다 작으면 친 값', { 'ocid-adel': 180 }, { kind: 'read', percent: 165 }, '180', {}],
    ['못 읽었으면 친 값', { 'ocid-adel': 180 }, { kind: 'fallback', percent: 150 }, '180', {}],
  ])('%s', async (_, typed, load, text, sheet) => {
    const { result } = await handsForm(typed, loaded(load))
    await act(() => result.current.selectCharacter('ocid-adel'))
    expect(result.current.mesoRate).toMatchObject({ loading: false, text })
    expect(result.current.sheet).toEqual(sheet)
  })

  // 넥슨 값보다 낮게 친 값도 남긴다. 다음에 캐릭터를 고르면 넥슨 값이 더 커서 곧바로 넥슨 값으로 돌아간다.
  it('새 기록에서 치면 그 값을 남기고, 넥슨 값보다 낮게 쳐도 남긴다', async () => {
    const { result } = await handsForm({}, loaded({ kind: 'read', percent: 165 }))
    await act(() => result.current.selectCharacter('ocid-adel'))
    await act(() => result.current.mesoRate.set('120'))
    expect(result.current.draft.hunt).toMatchObject({ mesoRate: 120 })
    expect(result.current.sheet).toEqual({ typedMesoRate: { kind: 'set', percent: 120 } })
  })

  it('동기화는 넥슨 값을 따르는 중에도 다시 읽고, 읽는 동안 저장이 꺼지며, 저장할 때 친 값을 지운다. 그 뒤에 치면 다시 남긴다', async () => {
    const rates = deferredMesoRates()
    const load = jest.fn(rates.load)
    const { result } = await handsForm({ 'ocid-adel': 180 }, load)
    await act(() => result.current.selectCharacter('ocid-adel'))
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 165 }))
    expect(result.current.mesoRate.text).toBe('180')

    await act(() => result.current.mesoRate.sync())
    expect(load).toHaveBeenCalledTimes(2)
    expect(result.current.mesoRate.loading).toBe(true)
    expect(result.current.canSave).toBe(false)
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 165 }))
    expect(result.current.mesoRate).toMatchObject({ loading: false, text: '165' })
    expect(result.current.sheet).toEqual({ typedMesoRate: { kind: 'clear' } })

    await act(() => result.current.mesoRate.sync())
    expect(load).toHaveBeenCalledTimes(3)
    await act(async () => rates.resolve('ocid-adel', { kind: 'read', percent: 165 }))
    await act(() => result.current.mesoRate.set('170'))
    expect(result.current.sheet).toEqual({ typedMesoRate: { kind: 'set', percent: 170 } })
  })

  it('동기화를 못 읽으면 마지막 성공값을 쓰고, 그것도 없으면 칸의 값을 그대로 둔다', async () => {
    const rates = deferredMesoRates()
    const { result } = await handsForm({ 'ocid-adel': 180 }, rates.load)
    await act(() => result.current.selectCharacter('ocid-adel'))
    await act(async () => rates.resolve('ocid-adel', { kind: 'fallback', percent: null }))

    await act(() => result.current.mesoRate.sync())
    await act(async () => rates.resolve('ocid-adel', { kind: 'fallback', percent: null }))
    expect(result.current.mesoRate.text).toBe('180')

    await act(() => result.current.mesoRate.sync())
    await act(async () => rates.resolve('ocid-adel', { kind: 'fallback', percent: 150 }))
    expect(result.current.mesoRate.text).toBe('150')
  })

  // 지난 기록을 고치는 일이 다음 새 기록의 값을 바꾸지 않게 한다.
  it('고쳐 연 기록은 치거나 동기화하거나 캐릭터를 바꿔도 친 값을 바꾸지 않는다', async () => {
    const editing = income({ hunt: { mode: 'hands', characterLevel: 294, hours: 1, mesoRate: 165, fragments: 0, fragmentPrice: null } })
    const load = jest.fn(() => Promise.resolve<MesoRateLoad>({ kind: 'read', percent: 200 }))
    const { result } = await handsForm({ 'ocid-adel': 180, 'ocid-kang': 250 }, load, editing)
    expect(load).not.toHaveBeenCalled()
    expect(result.current.mesoRate).toMatchObject({ loading: false, text: '165' })

    await act(() => result.current.mesoRate.set('170'))
    expect(result.current.draft.hunt).toMatchObject({ mesoRate: 170 })
    expect(result.current.sheet).toEqual({})

    await act(() => result.current.mesoRate.sync())
    expect(result.current.mesoRate.text).toBe('200')
    expect(result.current.sheet).toEqual({})

    // 캐릭터를 바꾸면 새 기록과 같은 표로 고른다. 넥슨 값 200 이 그 캐릭터의 친 값 250 보다 작다.
    await act(() => result.current.selectCharacter('ocid-kang'))
    expect(result.current.mesoRate.text).toBe('250')
    expect(result.current.sheet).toEqual({})
  })

  // 두 폼 모두 캐릭터 메소 획득량을 치고, 핸즈 혜택은 그 위에 더한다.
  it('계산기도 같은 친 값을 세우고, 치면 같은 자리에 남긴다', async () => {
    const { result } = await renderHook(() =>
      useHuntCalculatorForm(undefined, {
        dateKey: DATE,
        characters: CHARACTERS,
        lastHunts: {},
        loadMesoRate: loaded({ kind: 'read', percent: 165 }),
        typedMesoRates: { 'ocid-adel': 180 },
        ...FLOORS,
      }),
    )
    await act(() => result.current.selectCharacter('ocid-adel'))
    expect(result.current.mesoRate.text).toBe('180')
    expect(result.current.draft.hunt).toMatchObject({ mesoRate: 180 })
    await act(() => result.current.mesoRate.set('190'))
    expect(result.current.sheet).toEqual({ typedMesoRate: { kind: 'set', percent: 190 } })
  })
})

describe('사냥 전리품 판매 폼', () => {
  // 행에는 수수료를 뗀 돈과 뗀 몫, 개수만 있다. 요율로 역산하면 내림 때문에 단가가 1 메소 어긋나 고쳐 열고 저장만 해도 금액이 바뀐다.
  it('이벤트 전리품을 고쳐 열면 그 아이템 하나만 서고, 그대로 저장하면 받은 돈과 뗀 몫이 그대로다', async () => {
    const all = await renderHook(() => useHuntLootKinds(undefined, 'hunt_loot_sale', '2026-11-01', null))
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
    const kinds = await renderHook(() => useHuntLootKinds(record, 'hunt_loot_sale', '2026-11-01', null))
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
    const { result } = await renderSale({ ocid: 'all', fragments: { 'ocid-adel': 40, 'ocid-kang': 0 } })
    await act(() => {
      result.current.form.type('fragment', 'price', '5000000')
      result.current.form.fee.row.onAutoChange(false)
    })
    expect(result.current.form.lines).toEqual([expect.objectContaining({ storage: 40, count: 40 })])
    expect(result.current.form.canSave).toBe(true)
    expect(result.current.form.drafts).toEqual([
      expect.objectContaining({ ocid: 'ocid-adel', category: 'sol_erda_fragment', quantity: 40, mesoAmount: 200_000_000 }),
    ])
  })
})

/** 앱의 시트와 웹의 창이 부르는 차례 그대로 부른 사냥 전리품 판매의 조각 · 코어 칸 */
function renderSale(over: {
  ocid: string | null
  fragments?: Record<string, number>
  cores?: Record<string, Record<string, number> | null>
  editing?: IncomeRecord
  kind?: 'core'
  standIn?: HeldStandIn
}) {
  const { standIn } = over
  const loadFragmentStorage = (ocid: string) => Promise.resolve(over.fragments?.[ocid] ?? 0)
  const loadHuntCoreStorage = (ocid: string) => Promise.resolve(over.cores === undefined ? {} : (over.cores[ocid] ?? null))
  return renderHook(
    ({ ocid }: { ocid: string | null }) => {
      const held = useHeldLoot({ characters: CHARACTERS, dateKey: DATE, editing: over.editing, loadFragmentStorage, loadHuntCoreStorage, standIn })
      const kinds = useHuntLootKinds(over.editing, 'hunt_loot_sale', DATE, held, over.kind)
      const items = settleItemsOf(kinds.kind === 'core' ? 'core' : 'fragment', { ocid, held, editing: over.editing, standIn })
      const form = useSettleForm(over.editing, { ocid, dateKey: DATE, characters: CHARACTERS, held, items, standIn })
      return { held, kinds, form }
    },
    { initialProps: { ocid: over.ocid } },
  )
}

describe('코어 칸', () => {
  const LEVELS = [...CHARACTERS, { ocid: 'ocid-300', level: 300 }, { ocid: 'ocid-305', level: 305 }]
  let restore = (): void => {}
  beforeEach(() => {
    restore = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
  })
  afterEach(() => restore())

  /** 조각 칸 다음에 서는 코어 칸들 */
  const coresOf = (form: { fragment: { cells: readonly HuntLootCell[] } }) => form.fragment.cells.slice(1)
  const idsOf = (form: Parameters<typeof coresOf>[0]) => coresOf(form).map((cell) => cell.id)
  const noRate = () => Promise.resolve<MesoRateLoad>({ kind: 'read', percent: 0 })
  const calculator = (editing?: IncomeRecord) =>
    renderHook(() => useHuntCalculatorForm(editing, { dateKey: DATE, characters: LEVELS, lastHunts: {}, loadMesoRate: noRate, typedMesoRates: {}, ...FLOORS }))
  const manual = (editing?: IncomeRecord) => renderHook(() => useHuntManualForm(editing, { dateKey: DATE, characters: LEVELS, ...FLOORS }))
  const hands = (editing?: IncomeRecord) =>
    renderHook(() => useHuntHandsForm(editing, { dateKey: DATE, characters: LEVELS, loadMesoRate: noRate, typedMesoRates: {}, ...FLOORS }))

  it('계산기는 코어가 나오는 지역에서만 그 코어를 세우고, 코어가 다른 지역으로 옮기면 개수와 가격을 비운다', async () => {
    const { result } = await calculator()
    await act(() => result.current.selectCharacter('ocid-305'))
    expect(idsOf(result.current)).toEqual([])
    await act(() => result.current.selectRegion(ULTIMA_POLIS.key))
    expect(idsOf(result.current)).toEqual([ULTIMA_CORE.id])
    await act(() => {
      result.current.fragment.cells[0]!.setCount('30')
      coresOf(result.current)[0]!.setCount('4')
      coresOf(result.current)[0]!.setPrice('1000')
    })
    expect(result.current.draft.hunt?.cores).toEqual([{ itemId: ULTIMA_CORE.id, quantity: 4, price: 1000 }])

    await act(() => result.current.selectRegion(NEXT_REGION.key))
    expect(coresOf(result.current)).toEqual([expect.objectContaining({ countText: '', priceText: '' })])
    expect(idsOf(result.current)).toEqual([NEXT_CORE.id])
    await act(() => result.current.selectRegion(ULTIMA_POLIS.key))
    expect(result.current.draft.hunt).not.toHaveProperty('cores')
    // 조각은 지역과 상관없는 같은 물건이라 그대로다.
    expect(result.current.draft.hunt?.fragments).toBe(30)
  })

  it('직접 입력은 캐릭터가 들어갈 수 있는 지역의 코어를 낮은 지역부터 모두 세우고, 캐릭터를 바꿔 사라진 코어는 저장하지 않는다', async () => {
    const { result } = await manual()
    expect(idsOf(result.current)).toEqual([])
    await act(() => result.current.selectCharacter('ocid-305'))
    expect(idsOf(result.current)).toEqual([ULTIMA_CORE.id, NEXT_CORE.id])
    await act(() => {
      result.current.setTypedMesoText('100000000')
      coresOf(result.current)[0]!.setCount('3')
      coresOf(result.current)[1]!.setCount('2')
    })
    await act(() => result.current.selectCharacter('ocid-300'))
    expect(idsOf(result.current)).toEqual([ULTIMA_CORE.id])
    expect(result.current.draft.hunt?.cores).toEqual([{ itemId: ULTIMA_CORE.id, quantity: 3, price: null }])
    await act(() => result.current.selectCharacter('ocid-305'))
    expect(result.current.draft.hunt?.cores).toEqual([{ itemId: ULTIMA_CORE.id, quantity: 3, price: null }])
    await act(() => result.current.selectCharacter('ocid-adel'))
    expect(result.current.draft.hunt).not.toHaveProperty('cores')
  })

  // 핸즈도 지역을 고르지 않는다. 캐릭터 레벨까지의 지역에서 사냥하므로 직접 입력과 같은 규칙이다.
  it('핸즈도 캐릭터가 들어갈 수 있는 지역의 코어를 모두 세우고, 캐릭터를 바꿔 사라진 코어는 저장하지 않는다', async () => {
    const { result } = await hands()
    expect(idsOf(result.current)).toEqual([])
    await act(() => result.current.selectCharacter('ocid-305'))
    expect(idsOf(result.current)).toEqual([ULTIMA_CORE.id, NEXT_CORE.id])
    await act(() => coresOf(result.current)[1]!.setCount('2'))
    expect(result.current.draft.hunt?.cores).toEqual([{ itemId: NEXT_CORE.id, quantity: 2, price: null }])
    await act(() => result.current.selectCharacter('ocid-300'))
    expect(idsOf(result.current)).toEqual([ULTIMA_CORE.id])
    expect(result.current.draft.hunt).not.toHaveProperty('cores')
  })

  it('합계와 수수료는 조각과 코어마다 따로 떼어 더한 값이다. 조각을 보관해도 판 코어에는 뗀다', async () => {
    const { result } = await manual()
    await act(() => {
      result.current.selectCharacter('ocid-305')
      result.current.setTypedMesoText('1000')
      result.current.fragment.fee.row.onAutoChange(false)
    })
    await act(() => {
      result.current.fragment.fee.row.onSelect('3%')
      result.current.fragment.cells[0]!.setCount('1')
      result.current.fragment.cells[0]!.setPrice('333')
      for (const core of coresOf(result.current)) {
        core.setCount('1')
        core.setPrice('333')
      }
    })
    expect(result.current.draft).toMatchObject({ mesoAmount: 1_972, saleFeePercent: 3, saleFeeMeso: 27 })
    await act(() => result.current.fragment.cells[0]!.setPrice(''))
    expect(result.current.draft).toMatchObject({ mesoAmount: 1_648, saleFeePercent: 3, saleFeeMeso: 18 })
    // 개수를 안 적은 코어의 가격은 판 것이 아니다.
    await act(() => {
      for (const core of coresOf(result.current)) core.setCount('')
    })
    expect(result.current.draft).toMatchObject({ mesoAmount: 1_000, saleFeePercent: null, saleFeeMeso: null })
  })

  // 지역이 없는 직접 입력은 지금 레벨로 칸을 정한다. 기록에 든 코어를 빼면 고쳐 저장할 때 사라진다.
  it('들어갈 수 없는 지역의 코어가 든 기록도 고쳐 열고 그대로 저장하면 값이 같다', async () => {
    const cores = [{ itemId: ULTIMA_CORE.id, quantity: 2, price: null }, { itemId: NEXT_CORE.id, quantity: 5, price: 1_000 }]
    const typed = income({
      mesoAmount: 100_005_000,
      saleFeeAuto: false,
      hunt: { mode: 'manual', typedMeso: 100_000_000, sojae: 2, fragments: 0, fragmentPrice: null, cores },
    })
    const opened = await manual(typed)
    expect(idsOf(opened.result.current)).toEqual([ULTIMA_CORE.id, NEXT_CORE.id])
    expect(stored(opened.result.current.draft)).toEqual(typed)
  })

  it('고쳐 연 기록에서 보관한 코어는 판 개수를 최소 개수로 알리고, 가격을 적으면 알리지 않는다', async () => {
    const record = income({
      ocid: 'ocid-300',
      mesoAmount: 100,
      hunt: { mode: 'manual', typedMeso: 100, sojae: 1, fragments: 0, fragmentPrice: null, cores: [{ itemId: ULTIMA_CORE.id, quantity: 6, price: null }] },
    })
    const loadHuntCoreFloors = () => Promise.resolve({ [ULTIMA_CORE.id]: 4 })
    const { result } = await renderHook(() =>
      useHuntManualForm(record, { dateKey: DATE, characters: LEVELS, loadHuntFragmentFloor: noFloor, loadHuntCoreFloors }),
    )
    await act(async () => {})
    expect(coresOf(result.current)[0]?.floor).toBe(4)
    await act(() => coresOf(result.current)[0]!.setPrice('0'))
    expect(coresOf(result.current)[0]?.floor).toBeUndefined()
  })
})

describe('코어 판매', () => {
  let restore = (): void => {}
  beforeEach(() => {
    restore = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
  })
  afterEach(() => restore())

  const BOTH = { 'ocid-adel': { [ULTIMA_CORE.id]: 42, [NEXT_CORE.id]: 17 }, 'ocid-kang': { [ULTIMA_CORE.id]: 8 } }

  it('`코어` 칸은 보관한 코어가 있을 때만 조각 다음에 선다. 읽는 동안에는 없고, 인벤토리의 코어 칸에서 열면 읽는 동안에도 있다', async () => {
    const none = await renderSale({ ocid: null, cores: { 'ocid-adel': { [ULTIMA_CORE.id]: 0 }, 'ocid-kang': {} } })
    await act(async () => {})
    expect(none.result.current.kinds.kinds).not.toContain('core')
    const some = await renderSale({ ocid: null, cores: BOTH })
    await act(async () => {})
    expect(some.result.current.kinds.kinds.slice(0, 2)).toEqual(['fragment', 'core'])
    expect(some.result.current.kinds.kind).toBe('fragment')

    const reading = await renderHook(() => useHuntLootKinds(undefined, 'hunt_loot_sale', DATE, null))
    expect(reading.result.current.kinds).not.toContain('core')
    const fromCell = await renderHook(() => useHuntLootKinds(undefined, 'hunt_loot_sale', DATE, null, 'core'))
    expect(fromCell.result.current.kind).toBe('core')
  })

  it('인벤토리의 코어 칸에서 열면 고를 수 있는 캐릭터가 아무도 보관하지 않아도 조각 칸으로 넘어가지 않고, 보유 0 으로 저장이 막힌다', async () => {
    const { result } = await renderSale({ ocid: 'ocid-adel', cores: { 'ocid-adel': {}, 'ocid-kang': {} }, kind: 'core' })
    await act(async () => {})
    const fromCell = await renderHook(() => useHuntLootKinds(undefined, 'hunt_loot_sale', DATE, result.current.held, 'core'))
    expect(fromCell.result.current.kind).toBe('core')
    await act(() => result.current.form.type(ULTIMA_CORE.id, 'count', '1'))
    expect(result.current.form.lines.map((line) => [line.id, line.storage])).toEqual([[ULTIMA_CORE.id, 0], [NEXT_CORE.id, 0]])
    expect(result.current.form.canSave).toBe(false)
  })

  it('고른 캐릭터가 보관한 코어마다 블록이 서고, 보유를 넘으면 저장이 꺼진다. 개수를 친 코어만 사냥 전리품 판매로 적는다', async () => {
    const { result, rerender } = await renderSale({ ocid: 'ocid-kang', cores: BOTH, kind: 'core' })
    await act(async () => {})
    expect(result.current.form.lines.map((line) => line.id)).toEqual([ULTIMA_CORE.id])
    await rerender({ ocid: 'ocid-adel' })
    expect(result.current.form.lines.map((line) => [line.id, line.storage])).toEqual([[ULTIMA_CORE.id, 42], [NEXT_CORE.id, 17]])
    expect(result.current.form.canSave).toBe(false)

    await act(() => {
      result.current.form.fee.row.onAutoChange(false)
      result.current.form.type(NEXT_CORE.id, 'count', '18')
    })
    expect(result.current.form.canSave).toBe(false)
    await act(() => {
      result.current.form.type(NEXT_CORE.id, 'count', '17')
      result.current.form.type(NEXT_CORE.id, 'price', '1000')
    })
    expect(result.current.form.canSave).toBe(true)
    expect(result.current.form.drafts).toEqual([
      expect.objectContaining({ ocid: 'ocid-adel', category: 'hunt_loot_sale', itemKey: NEXT_CORE.key, quantity: 17, mesoAmount: 17_000 }),
    ])
  })

  it('모든 캐릭터로 팔면 보유가 있는 캐릭터와 코어마다 한 줄씩 저장한다', async () => {
    const { result } = await renderSale({ ocid: 'all', cores: BOTH, kind: 'core' })
    await act(async () => {})
    await act(() => result.current.form.fee.row.onAutoChange(false))
    expect(result.current.form.lines.map((line) => line.count)).toEqual([50, 17])
    expect(result.current.form.drafts.map((draft) => [draft.itemKey, draft.ocid, draft.quantity])).toEqual([
      [ULTIMA_CORE.key, 'ocid-adel', 42],
      [ULTIMA_CORE.key, 'ocid-kang', 8],
      [NEXT_CORE.key, 'ocid-adel', 17],
    ])
  })

  it('코어 판매를 고쳐 열면 그 코어 하나만 서고, 그대로 저장하면 받은 돈과 뗀 몫이 그대로다', async () => {
    const record = income({
      category: 'hunt_loot_sale', itemKey: NEXT_CORE.key, mesoAmount: 22_166_665, saleFeeMeso: 1_166_666, saleFeePercent: 5, quantity: 7,
    })
    const { result } = await renderSale({ ocid: 'ocid-adel', cores: BOTH, editing: record })
    await act(async () => {})
    expect(result.current.kinds.kinds).toEqual(['core'])
    expect(result.current.form.lines).toEqual([expect.objectContaining({ id: NEXT_CORE.id, priceText: '3333333', countText: '7' })])
    const { id: _id, recordedAt: _recordedAt, ...draft } = record
    expect(result.current.form.drafts).toEqual([draft])
  })

  it('캐릭터 목록에는 고른 칸의 아이템만 개수로 적는다. 모두 0 인 코어는 안 세우고, 못 읽은 캐릭터와 그때의 합은 안 적는다', async () => {
    const { result } = await renderSale({ ocid: null, fragments: { 'ocid-adel': 1204, 'ocid-kang': -3 }, cores: { ...BOTH, 'ocid-adel': { [ULTIMA_CORE.id]: 98, [NEXT_CORE.id]: 0 } } })
    await act(async () => {})
    const textsOf = (kind: 'fragment' | 'core', value: string) => heldNotesOf(kind, result.current.held)(value)?.map((note) => note.text)
    expect(textsOf('fragment', 'ocid-kang')).toEqual(['-3개'])
    expect(textsOf('fragment', 'all')).toEqual(['1,204개'])
    expect(textsOf('core', 'ocid-adel')).toEqual(['98개'])
    expect(textsOf('core', 'all')).toEqual(['106개'])
    expect(heldNotesOf('core', result.current.held)('ocid-kang')).toEqual([
      { id: ULTIMA_CORE.id, name: ULTIMA_CORE.name, iconAssetId: ULTIMA_CORE.iconAssetId, text: '8개', widest: '106개' },
    ])

    const failed = await renderSale({ ocid: null, cores: { 'ocid-adel': { [ULTIMA_CORE.id]: 42 }, 'ocid-kang': null } })
    await act(async () => {})
    const note = heldNotesOf('core', failed.result.current.held)
    expect([note('ocid-adel')?.[0]?.text, note('ocid-kang'), note('all')]).toEqual(['42개', null, null])
  })
})

// 인벤토리에서 캐릭터는 어느 창고의 아이템인지 보이는 표시다. 캐릭터 관리에서 뺀 캐릭터의 보유는 칸 얼굴인 대표 캐릭터의 줄이 함께 센다.
describe('인벤토리 칸에서 연 판매의 대표 캐릭터 줄', () => {
  /** 뺀 캐릭터는 이름순으로 온다 */
  const STAND_IN: HeldStandIn = { ocid: 'ocid-adel', untracked: ['ocid-gone-a', 'ocid-gone-b'] }
  const FRAGMENTS = { 'ocid-adel': 10, 'ocid-kang': 5, 'ocid-gone-a': 30, 'ocid-gone-b': 50 }

  async function sell(fragments: Record<string, number>, ocid: string, count: string) {
    const sale = await renderSale({ ocid, fragments, standIn: STAND_IN })
    await act(async () => {})
    await act(() => {
      sale.result.current.form.fee.row.onAutoChange(false)
      sale.result.current.form.type('fragment', 'price', '1000')
      sale.result.current.form.type('fragment', 'count', count)
    })
    return sale.result.current.form
  }

  // 칸의 개수와 `모든 캐릭터` 가 같아야 칸에서 연 판매가 그 칸의 조각만 판다.
  it('대표 캐릭터 줄은 뺀 캐릭터의 보유를 더해 서고, 뺀 캐릭터는 줄이 없으며, 모든 캐릭터는 칸의 개수와 같다', async () => {
    const { result } = await renderSale({ ocid: null, fragments: { ...FRAGMENTS, 'ocid-gone-b': -4 }, standIn: STAND_IN })
    await act(async () => {})
    const textOf = (value: string) => heldNotesOf('fragment', result.current.held, STAND_IN)(value)?.[0]?.text ?? null
    expect(['ocid-adel', 'ocid-kang', 'ocid-gone-a', 'all'].map(textOf)).toEqual(['40개', '5개', null, '45개'])
  })

  // 보유는 캐릭터마다 센다. 대표 캐릭터 이름으로 모두 적으면 뺀 캐릭터의 보유가 줄지 않는다.
  it('대표 캐릭터 줄로 팔면 대표 보유부터 줄이고, 넘는 몫은 보유가 많은 뺀 캐릭터부터 그 캐릭터의 기록으로 나눠 적는다', async () => {
    const form = await sell(FRAGMENTS, 'ocid-adel', '70')
    expect(form.lines.map((line) => [line.storage, line.count])).toEqual([[90, 70]])
    expect(form.canSave).toBe(true)
    expect(form.drafts.map((draft) => [draft.ocid, draft.quantity, draft.mesoAmount])).toEqual([
      ['ocid-adel', 10, 10_000],
      ['ocid-gone-b', 50, 50_000],
      ['ocid-gone-a', 10, 10_000],
    ])
    expect(form.amount).toBe(70_000)

    const over = await sell(FRAGMENTS, 'ocid-adel', '91')
    expect(over.canSave).toBe(false)
  })

  it('뺀 캐릭터의 보유가 같으면 이름순이고, 대표 보유가 마이너스면 뺀 캐릭터 몫만 판다', async () => {
    const tie = await sell({ ...FRAGMENTS, 'ocid-gone-b': 30 }, 'ocid-adel', '50')
    expect(tie.drafts.map((draft) => [draft.ocid, draft.quantity])).toEqual([
      ['ocid-adel', 10],
      ['ocid-gone-a', 30],
      ['ocid-gone-b', 10],
    ])

    const minus = await sell({ 'ocid-adel': -5, 'ocid-gone-a': 0, 'ocid-gone-b': 20 }, 'ocid-adel', '15')
    expect(minus.lines.map((line) => line.storage)).toEqual([15])
    expect(minus.drafts.map((draft) => [draft.ocid, draft.quantity])).toEqual([['ocid-gone-b', 15]])
  })

  it('다른 캐릭터 줄은 자기 보유만 팔고, 모든 캐릭터로 팔면 뺀 캐릭터도 보유마다 한 줄이다', async () => {
    const other = await sell(FRAGMENTS, 'ocid-kang', '5')
    expect(other.drafts.map((draft) => [draft.ocid, draft.quantity])).toEqual([['ocid-kang', 5]])

    const all = await sell(FRAGMENTS, 'all', '')
    expect(all.lines.map((line) => line.count)).toEqual([95])
    expect(all.drafts.map((draft) => [draft.ocid, draft.quantity])).toEqual([
      ['ocid-adel', 10],
      ['ocid-kang', 5],
      ['ocid-gone-a', 30],
      ['ocid-gone-b', 50],
    ])
  })

  describe('코어', () => {
    let restore = (): void => {}
    beforeEach(() => {
      restore = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
    })
    afterEach(() => restore())

    it('뺀 캐릭터만 가진 코어도 대표 캐릭터 줄의 블록으로 선다', async () => {
      const cores = { 'ocid-adel': { [ULTIMA_CORE.id]: 3 }, 'ocid-kang': {}, 'ocid-gone-a': { [NEXT_CORE.id]: 9 }, 'ocid-gone-b': {} }
      const { result } = await renderSale({ ocid: 'ocid-adel', cores, kind: 'core', standIn: STAND_IN })
      await act(async () => {})
      expect(result.current.form.lines.map((line) => [line.id, line.storage])).toEqual([
        [ULTIMA_CORE.id, 3],
        [NEXT_CORE.id, 9],
      ])
    })
  })
})
