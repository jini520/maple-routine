// 같은 날 · 같은 캐릭터 · 같은 코어의 헥사 스킬 기록을 하나로 합치는 셈. 조각 수는 fixture 비용 표(마스터리 코어)다.
import type { SpendHexa, SpendRecord } from '../../../storage/spend'
import { hexaMergePlan, isMergeableHexaSkill } from '../hexa-merge'

const 선참 = '매화검 본초 : 선참 VI'
const 가격 = 5_000_000

/** 렌의 마스터리 코어 `선참` 을 올린 헥사 스킬 기록. 기본은 16 → 17(70개)을 개당 500만 메소로 산 것이다. */
function 기록(over: Partial<Omit<SpendRecord, 'hexa'>> & { hexa?: Partial<SpendHexa> } = {}): SpendRecord {
  const { hexa, ...rest } = over
  return {
    id: 'a',
    ocid: 'main',
    spentOn: '2026-12-07',
    category: 'hexa_matrix',
    item: null,
    itemKey: 선참,
    formItemKeys: null,
    itemKind: null,
    levelFrom: 16,
    levelTo: 17,
    quantity: null,
    mesoAmount: 70 * 가격,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    recordedAt: '2026-12-07T10:00:00.000Z',
    ...rest,
    hexa: {
      fragmentCount: 70,
      untradableFragmentCount: 0,
      fragmentPrice: 가격,
      activation: null,
      useStorage: false,
      storageAsSpend: false,
      storageUses: [],
      ...hexa,
    },
  }
}

/** 방금 저장하는 새 기록. 아직 표에 없어 남는 기록이 될 수 없다. */
const 새기록 = (over: Parameters<typeof 기록>[0] = {}) =>
  기록({ id: 'new', recordedAt: '2026-12-07T11:00:00.000Z', ...over })

describe('isMergeableHexaSkill', () => {
  it('헥사 스킬 기록만 합칠 수 있고, 헥사 스탯과 다른 지출은 아니다', () => {
    expect(isMergeableHexaSkill(기록())).toBe(true)
    expect(isMergeableHexaSkill(기록({ itemKey: 'hexa_stat_1', levelFrom: null, levelTo: null, hexa: { activation: true } }))).toBe(false)
    expect(isMergeableHexaSkill({ ...기록(), category: 'item_purchase', hexa: null })).toBe(false)
  })
})

describe('hexaMergePlan: 레벨과 조각', () => {
  it('이어 적은 16 → 17 과 17 → 18 이 16 → 18 한 기록이 되고 필요 조각은 비용 표의 16 → 18 이다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 17, levelTo: 18, mesoAmount: 75 * 가격, hexa: { fragmentCount: 75 } }),
      others: [기록()],
      storages: null,
      saved: false,
    })

    expect(plan?.keep).toMatchObject({
      id: 'a',
      levelFrom: 16,
      levelTo: 18,
      item: '매화검 본초 : 선참 VI Lv.16 → 18',
      mesoAmount: 145 * 가격,
      hexa: { fragmentCount: 145, fragmentPrice: 가격 },
    })
    expect(plan?.removeIds).toEqual([])
  })

  // 두 기록의 필요 조각을 더하면 겹친 15 → 17 을 두 번 세어 460개가 된다(사용자 선택 2026-12-07).
  it('겹쳐 적은 15 → 18 과 13 → 17 은 13 → 18 이고 조각은 한 번에 적은 것처럼 다시 센 325개다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 13, levelTo: 17, mesoAmount: 250 * 가격, hexa: { fragmentCount: 250 } }),
      others: [기록({ levelFrom: 15, levelTo: 18, mesoAmount: 210 * 가격, hexa: { fragmentCount: 210 } })],
      storages: null,
      saved: false,
    })

    expect(plan?.keep).toMatchObject({ levelFrom: 13, levelTo: 18, mesoAmount: 325 * 가격, hexa: { fragmentCount: 325 } })
  })

  it('교환 불가는 묶인 기록의 합이고 필요 조각을 넘지 않는다', () => {
    const 합 = hexaMergePlan({
      record: 새기록({ levelFrom: 17, levelTo: 18, hexa: { fragmentCount: 75, untradableFragmentCount: 30 } }),
      others: [기록({ hexa: { untradableFragmentCount: 20 } })],
      storages: null,
      saved: false,
    })
    const 넘침 = hexaMergePlan({
      record: 새기록({ levelFrom: 13, levelTo: 17, hexa: { fragmentCount: 250, untradableFragmentCount: 250, fragmentPrice: null } }),
      others: [기록({ levelFrom: 15, levelTo: 18, hexa: { fragmentCount: 210, untradableFragmentCount: 210, fragmentPrice: null } })],
      storages: null,
      saved: false,
    })

    expect(합?.keep).toMatchObject({ mesoAmount: (145 - 50) * 가격, hexa: { untradableFragmentCount: 50 } })
    expect(넘침?.keep).toMatchObject({ mesoAmount: 0, hexa: { untradableFragmentCount: 325, fragmentPrice: null } })
  })
})

describe('hexaMergePlan: 가격과 체크는 방금 기록의 것', () => {
  it('개당 가격과 두 체크는 방금 저장한 기록의 것이다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 17, levelTo: 18, hexa: { fragmentCount: 75, fragmentPrice: 6_000_000 } }),
      others: [기록({ hexa: { fragmentPrice: 4_000_000, useStorage: true, storageAsSpend: true, storageUses: [] } })],
      storages: { other: null, hunts: [] },
      saved: false,
    })

    expect(plan?.keep).toMatchObject({
      mesoAmount: 145 * 6_000_000,
      hexa: { fragmentPrice: 6_000_000, useStorage: false, storageAsSpend: false, storageUses: [] },
    })
  })

  // 방금 기록은 교환 불가로 다 채워 가격을 받지 않았지만 합치면 곱할 개수가 생긴다.
  it('방금 기록에 가격이 없으면 나머지 가운데 가격이 있는 가장 나중 기록의 가격이다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 18, levelTo: 19, hexa: { fragmentCount: 80, untradableFragmentCount: 80, fragmentPrice: null } }),
      others: [
        기록({ id: 'a', recordedAt: '2026-12-07T08:00:00.000Z', hexa: { fragmentPrice: 4_000_000 } }),
        기록({ id: 'b', levelFrom: 17, levelTo: 18, recordedAt: '2026-12-07T09:00:00.000Z', hexa: { fragmentCount: 75, fragmentPrice: 6_000_000 } }),
      ],
      storages: null,
      saved: false,
    })

    expect(plan?.keep.hexa).toMatchObject({ fragmentPrice: 6_000_000, untradableFragmentCount: 80 })
    expect(plan?.keep.mesoAmount).toBe((70 + 75) * 6_000_000)
  })

  // 0 으로 세우면 거짓 금액이 된다.
  it('곱할 개수가 생겼는데 어느 기록에도 가격이 없으면 합치지 않는다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 17, levelTo: 18, hexa: { fragmentCount: 75, untradableFragmentCount: 75, fragmentPrice: null, useStorage: true, storageAsSpend: true } }),
      others: [기록({ hexa: { fragmentPrice: null, useStorage: true, storageUses: [{ ocid: 'main', fragments: 70 }] } })],
      storages: { other: null, hunts: [{ ocid: 'main', stored: 70 }] },
      saved: false,
    })

    expect(plan).toBeNull()
  })
})

describe('hexaMergePlan: 보관을 다시 배분한다', () => {
  it('묶인 기록의 몫을 되돌린 보관에서 기타 조각 · 강화한 캐릭터 · 다른 캐릭터 차례로 다시 가져온다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 17, levelTo: 18, hexa: { fragmentCount: 75, useStorage: true, storageUses: [{ ocid: 'main', fragments: 75 }] } }),
      others: [기록({ hexa: { useStorage: true, storageUses: [{ ocid: 'main', fragments: 70 }] } })],
      storages: {
        other: { accountId: 'A', worldKey: 'scania', stored: 40 },
        hunts: [
          { ocid: 'main', stored: 80 },
          { ocid: 'alt', stored: 100 },
        ],
      },
      saved: false,
    })

    expect(plan?.keep.hexa).toEqual({
      fragmentCount: 145,
      untradableFragmentCount: 0,
      fragmentPrice: null,
      activation: null,
      useStorage: true,
      storageAsSpend: false,
      storageUses: [
        { ocid: 'main', fragments: 80 },
        { ocid: 'alt', fragments: 25 },
      ],
      otherUse: { accountId: 'A', worldKey: 'scania', fragments: 40 },
    })
    expect(plan?.keep.mesoAmount).toBe(0)
  })

  it('보관을 쓰는데 보관을 읽지 못했으면 합치지 않는다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 17, levelTo: 18, hexa: { fragmentCount: 75, useStorage: true } }),
      others: [기록()],
      storages: null,
      saved: false,
    })

    expect(plan).toBeNull()
  })
})

describe('hexaMergePlan: 남는 기록', () => {
  it('저장하면 가장 먼저 적은 기록이 id 와 저장 시각을 지키며 남고 나머지는 지운다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 18, levelTo: 19, hexa: { fragmentCount: 80 } }),
      others: [
        기록({ id: 'b', levelFrom: 17, levelTo: 18, recordedAt: '2026-12-07T09:00:00.000Z', hexa: { fragmentCount: 75 } }),
        기록({ id: 'a', recordedAt: '2026-12-07T08:00:00.000Z' }),
      ],
      storages: null,
      saved: false,
    })

    expect(plan?.keep).toMatchObject({ id: 'a', recordedAt: '2026-12-07T08:00:00.000Z', levelFrom: 16, levelTo: 19 })
    expect(plan?.removeIds).toEqual(['b'])
  })

  // 고친 기록이 더 늦게 적은 것이면 그 기록이 지워지고 먼저 적은 기록이 합친 값으로 남는다.
  it('고치면 고친 기록도 묶음에 들어, 먼저 적은 기록이 남고 고친 기록은 지운다', () => {
    const plan = hexaMergePlan({
      record: 기록({ id: 'b', levelFrom: 15, levelTo: 18, recordedAt: '2026-12-07T09:00:00.000Z', hexa: { fragmentCount: 210 } }),
      others: [기록({ id: 'a', levelFrom: 13, levelTo: 17, recordedAt: '2026-12-07T08:00:00.000Z', hexa: { fragmentCount: 250 } })],
      storages: null,
      saved: true,
    })

    expect(plan?.keep).toMatchObject({ id: 'a', levelFrom: 13, levelTo: 18, hexa: { fragmentCount: 325 } })
    expect(plan?.removeIds).toEqual(['b'])
  })

  it('고친 기록이 가장 먼저 적은 것이면 그 기록이 남는다', () => {
    const plan = hexaMergePlan({
      record: 기록({ id: 'a', recordedAt: '2026-12-07T08:00:00.000Z' }),
      others: [기록({ id: 'b', levelFrom: 17, levelTo: 18, recordedAt: '2026-12-07T09:00:00.000Z', hexa: { fragmentCount: 75 } })],
      storages: null,
      saved: true,
    })

    expect(plan?.keep.id).toBe('a')
    expect(plan?.removeIds).toEqual(['b'])
  })

  it('묶을 다른 기록이 없으면 합치지 않는다', () => {
    expect(hexaMergePlan({ record: 새기록(), others: [], storages: null, saved: false })).toBeNull()
  })

  // 0 으로 세우면 거짓 금액이 된다.
  it('비용 표가 그 범위를 다 갖지 않으면 합치지 않는다', () => {
    const plan = hexaMergePlan({
      record: 새기록({ levelFrom: 29, levelTo: 31, hexa: { fragmentCount: 1 } }),
      others: [기록()],
      storages: null,
      saved: false,
    })

    expect(plan).toBeNull()
  })
})
