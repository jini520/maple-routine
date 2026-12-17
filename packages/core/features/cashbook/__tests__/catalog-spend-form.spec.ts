// 고르는 지출 분류(컨텐츠 · 이벤트·BM · 버프 · 주문서) 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 고쳐 연 기록을 손대지 않고
// 저장하면 저장된 값 그대로여야 하고, 에픽던전은 던전마다 마지막 주인과 단계를 새 기록의 기본값으로 쓴다.
import { act, renderHook } from '@testing-library/react-native'

import {
  BASE_TIER,
  buildSpendRewardName,
  findSpendChoice,
  mesoMarketFeeOf,
  rewardCoinMeso,
  spendGroupsOf,
  spendRewardItemKeys,
  spentPointToMeso,
} from '../../../lib/cashbook/spend-catalog'
import type { LastEpicDungeonRewards } from '../../../storage/last-epic-dungeon-rewards'
import type { SpendRecord } from '../../../storage/spend'
import { useCatalogSpendForm } from '../catalog-spend-form'

const DATE = '2026-11-26'
const characters = [{ ocid: 'ocid-adel' }, { ocid: 'ocid-sena' }]
const options = { dateKey: DATE, lastPointRate: null, lastEpicDungeonRewards: {}, characters, accounts: [] }

function spend(over: Partial<SpendRecord>): SpendRecord {
  return {
    id: 'spend-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-adel',
    spentOn: DATE,
    category: 'content',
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

const 하이마운틴 = spendGroupsOf('content', DATE)[0]!.choices[0]!

describe('에픽던전 리워드', () => {
  // 한 기록이 형태 둘을 함께 진다. 형태별 항목 key 로 되짚지 못하면 고쳐 열고 저장만 해도 이름과 금액이 바뀐다.
  it('형태 둘을 산 기록을 고쳐 열면 형태마다 단계가 서고, 그대로 저장하면 기록이 그대로다', async () => {
    const tierByForm = { exp: '1단계', sol_erda: '2단계' }
    const record = spend({
      item: buildSpendRewardName(하이마운틴, tierByForm),
      formItemKeys: spendRewardItemKeys(하이마운틴, tierByForm),
      quantity: 1,
      pointAmount: 37_500,
      pointPer100mMeso: 2_500,
      mesoMarketFeePercent: 0,
    })
    const { result } = await renderHook(() => useCatalogSpendForm('content', record, options))
    expect(result.current.tierOf('exp')).toBe('1단계')
    expect(result.current.tierOf('sol_erda')).toBe('2단계')
    expect(result.current.draft).toEqual(draftOf(record))
    expect(result.current.totalMeso).toBe(spentPointToMeso(37_500, 2_500, 0) - rewardCoinMeso(12))
  })

  // 시세 전의 합계는 메포를 옮기지 않은 0 이라, 주화 판매가만 빼면 큰 숫자가 음수로 선다.
  it('시세가 없으면 저장할 수 없고 주화를 빼지 않으며, 시세를 치면 메포를 옮긴 값에서 주화 판매가를 뺀다', async () => {
    const { result } = await renderHook(() => useCatalogSpendForm('content', undefined, options))
    await act(() => result.current.selectChoice(하이마운틴))
    await act(() => {
      result.current.selectOwner('ocid-adel')
      result.current.setTier('exp', '1단계')
    })
    expect(result.current.canSave).toBe(false)
    expect(result.current.totalMeso).toBe(0)
    await act(() => result.current.setRateText('2500'))
    expect(result.current.canSave).toBe(true)
    expect(result.current.totalMeso).toBe(spentPointToMeso(7_500, 2_500, mesoMarketFeeOf(undefined)) - rewardCoinMeso(4))
  })

  // 던전마다 사는 단계가 주인마다 굳어 있어 다음 입력의 기본값으로 쓴다. 다른 주인으로 바꾸면 앞 주인의 단계가 남지 않는다.
  it('던전을 고르면 마지막 주인과 그 단계로 열리고, 기억 없는 주인으로 바꾸면 0단계로 돌아간다', async () => {
    const last: LastEpicDungeonRewards = {
      [하이마운틴.key]: { last: { ocid: 'ocid-adel' }, characters: { 'ocid-adel': { exp: 'high_mountain_2' } }, accounts: {} },
    }
    const { result } = await renderHook(() => useCatalogSpendForm('content', undefined, { ...options, lastEpicDungeonRewards: last }))
    await act(() => result.current.selectChoice(하이마운틴))
    expect(result.current.owner).toBe('ocid-adel')
    expect(result.current.tierOf('exp')).toBe('2단계')
    expect(result.current.tierOf('sol_erda')).toBe(BASE_TIER)
    await act(() => result.current.selectOwner('ocid-sena'))
    expect(result.current.tierOf('exp')).toBe(BASE_TIER)
  })
})

describe('가격이 없는 항목', () => {
  // 행에는 `개당 가격 × 수량` 만 남는다. 개당 가격을 되짚지 못하면 고쳐 열 때 금액이 비어 저장할 수 없다.
  it('경매장 값으로 적은 버프를 고쳐 열면 개당 가격이 총액 ÷ 수량으로 서고, 그대로 저장하면 기록이 그대로다', async () => {
    const found = findSpendChoice('buff', 'boss_killer_potion')!
    const record = spend({ category: 'buff', item: found.item.name, itemKey: found.item.key, quantity: 3, mesoAmount: 30_000_000 })
    const { result } = await renderHook(() => useCatalogSpendForm('buff', record, options))
    expect(result.current.typesPrice).toBe(true)
    expect(result.current.priceText).toBe('10000000')
    expect(result.current.draft).toEqual(draftOf(record))
  })
})

describe('수량 · 축', () => {
  // 몬스터 파크는 하루에 들어갈 수 있는 횟수가 정해져 있다. 넘겨 친 수량이 그대로 남으면 한도를 넘은 메포가 적힌다.
  it('상한이 있는 항목은 넘겨 친 수량을 상한으로 줄인다', async () => {
    const monsterPark = findSpendChoice('content', 'monster_park')!
    const { result } = await renderHook(() => useCatalogSpendForm('content', undefined, options))
    await act(() => result.current.selectChoice(monsterPark.choice))
    await act(() => result.current.quantity.set('20'))
    expect(result.current.quantity.text).toBe(String(monsterPark.item.maxQuantity))
  })

  // 축 값을 든 대표는 축을 다 골라야 항목 하나가 정해진다. 그 전에는 적을 항목이 없다.
  it('축을 골라 항목이 정해지면 그 항목의 key 와 값으로 저장한다', async () => {
    const magical = spendGroupsOf('scroll', DATE)
      .flatMap((group) => group.choices)
      .find((choice) => choice.label === '매지컬 주문서')!
    const { result } = await renderHook(() => useCatalogSpendForm('scroll', undefined, options))
    await act(() => {
      result.current.selectChoice(magical)
      result.current.selectOwner('ocid-adel')
    })
    expect(result.current.canSave).toBe(false)
    await act(() => result.current.selectOption('무기', '두손무기'))
    await act(() => result.current.selectOption('능력치', '공격력'))
    const picked = magical.items.find((item) => item.options?.무기 === '두손무기' && item.options?.능력치 === '공격력')!
    expect(result.current.canSave).toBe(true)
    expect(result.current.draft).toMatchObject({ itemKey: picked.key, item: picked.name, mesoAmount: picked.unitPrice })
  })
})
