import { NEXT_CORE, NEXT_REGION, seedCoreRegions, ULTIMA_CORE, ULTIMA_POLIS } from '../../../__fixtures__/game-data/core-regions'
import type { DayRecord } from '../../cashbook/records'
import type { HuntingCalculatorDetail, IncomeRecord } from '../../../storage/income'
import type { SpendRecord } from '../../../storage/spend'
import {
  bossTotalsBetween,
  categoryTotalsBetween,
  characterCategoriesBetween,
  characterTotalsBetween,
  cumulativeNet,
  huntTotalsBetween,
  totalsBetween,
  totalsSeries,
} from '../aggregate'

function incomeRecord(overrides: Partial<IncomeRecord>): IncomeRecord {
  return {
    id: 'i',
    ocid: null,
    earnedOn: '2026-09-24',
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
    recordedAt: '2026-09-24T00:00:00.000Z',
    ...overrides,
  }
}

function spendRecord(overrides: Partial<SpendRecord>): SpendRecord {
  return {
    id: 's',
    ocid: null,
    spentOn: '2026-09-24',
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
    cashAmount: null,
    recordedAt: '2026-09-24T00:00:00.000Z',
    ...overrides,
  } as SpendRecord
}

function income(ocid: string | null, characterName: string, overrides: Partial<IncomeRecord>): DayRecord {
  return { kind: 'income', record: incomeRecord({ ocid, ...overrides }), characterName }
}

function spend(ocid: string | null, characterName: string, overrides: Partial<SpendRecord>): DayRecord {
  return { kind: 'spend', record: spendRecord({ ocid, ...overrides }), characterName }
}

function crystal(ocid: string, characterName: string, payoutMeso: number): DayRecord {
  return {
    kind: 'bossCrystal',
    ocid,
    characterName,
    payoutMeso,
    count: 1,
    bosses: [{ bossKey: 'lucid', bossName: '루시드', difficulty: 'hard', payoutMeso }],
  }
}

function dropSale(ocid: string, characterName: string, payoutMeso: number): DayRecord {
  return {
    kind: 'dropSale',
    ocid,
    characterName,
    payoutMeso,
    count: 1,
    items: [{ itemKey: null, itemName: '루즈 컨트롤 머신 마크', payoutMeso }],
  }
}

function enhancement(ocid: string, characterName: string, category: 'starforce' | 'cube_reset', payoutMeso: number): DayRecord {
  return {
    kind: 'enhancement',
    category,
    ocid,
    characterName,
    payoutMeso,
    count: 1,
    items: [{ totalId: 't1', itemKey: null, targetItem: '아케인셰이드 투구', count: 1, costMeso: payoutMeso, apiCostMeso: payoutMeso, corrected: false, fromStar: null, toStar: null }],
  }
}

const WEEK = { from: '2026-09-24', to: '2026-09-30' }

describe('totalsBetween', () => {
  it('범위 안의 날만 더하고 순수익은 수입 − 지출이다', () => {
    const byDate = {
      '2026-09-23': [crystal('a', '낟낟', 999)],
      '2026-09-24': [crystal('a', '낟낟', 500), spend(null, '', { mesoAmount: 120 })],
      '2026-09-30': [enhancement('a', '낟낟', 'starforce', 80)],
      '2026-10-01': [income(null, '', { mesoAmount: 777 })],
    }
    expect(totalsBetween(byDate, WEEK)).toEqual({ incomeMeso: 500, expenseMeso: 200, netMeso: 300 })
  })

  // 가계부와 같은 축이다. 메포는 시세로 환산해 넣고 캐시는 뺀다.
  it('메포는 시세로 환산하고 캐시는 안 센다', () => {
    const byDate = {
      '2026-09-25': [
        income(null, '', { pointAmount: 1000, pointPer100mMeso: 1000 }),
        spend(null, '', { cashAmount: 50000 }),
      ],
    }
    expect(totalsBetween(byDate, WEEK)).toEqual({ incomeMeso: 100_000_000, expenseMeso: 0, netMeso: 100_000_000 })
  })
})

describe('키가 없는 부계정의 기록', () => {
  // 가계부 칸 금액과 같은 기록을 같은 축으로 센다. 한쪽에서만 빠지면 통계와 가계부의 합이 어긋난다.
  it('합계 · 캐릭터별 · 분류별 어디에도 들지 않는다', () => {
    const byDate = {
      '2026-09-24': [crystal('a', '낟낟', 500), { ...crystal('b', '부캐', 300), keyLostMapleId: 'maple-sub' }],
      '2026-09-25': [{ ...spend('b', '부캐', { mesoAmount: 70 }), keyLostMapleId: 'maple-sub' }],
    }
    expect(totalsBetween(byDate, WEEK)).toEqual({ incomeMeso: 500, expenseMeso: 0, netMeso: 500 })
    expect(characterTotalsBetween(byDate, WEEK).map((row) => row.ocid)).toEqual(['a'])
    expect(categoryTotalsBetween(byDate, WEEK, 'expense')).toEqual([])
  })
})

describe('totalsSeries 와 cumulativeNet', () => {
  it('기간마다 합계를 내고 누적은 순수익을 차례로 더한다', () => {
    const byDate = {
      '2026-09-17': [crystal('a', '낟낟', 100)],
      '2026-09-24': [crystal('a', '낟낟', 50), spend(null, '', { mesoAmount: 80 })],
    }
    const series = totalsSeries(byDate, [
      { from: '2026-09-17', to: '2026-09-23' },
      { from: '2026-09-24', to: '2026-09-30' },
    ])
    expect(series.map((totals) => totals.netMeso)).toEqual([100, -30])
    expect(cumulativeNet(series)).toEqual([100, 70])
  })
})

describe('characterTotalsBetween', () => {
  it('캐릭터마다 수입 · 지출 · 순수익을 낸다', () => {
    const byDate = {
      '2026-09-24': [
        crystal('a', '낟낟', 500),
        dropSale('a', '낟낟', 100),
        income('b', '낟넘', { mesoAmount: 70 }),
        spend('b', '낟넘', { mesoAmount: 20 }),
      ],
    }
    expect(characterTotalsBetween(byDate, WEEK)).toEqual([
      { key: 'ocid:a', ocid: 'a', name: '낟낟', incomeMeso: 600, expenseMeso: 0, netMeso: 600 },
      { key: 'ocid:b', ocid: 'b', name: '낟넘', incomeMeso: 70, expenseMeso: 20, netMeso: 50 },
    ])
  })

  it('주인을 모르는 옛 손입력은 뺀다', () => {
    const byDate = { '2026-09-24': [income(null, '', { mesoAmount: 70 }), spend(null, '', { mesoAmount: 20 })] }
    expect(characterTotalsBetween(byDate, WEEK)).toEqual([])
  })

  // 이름은 가계부가 붙인 `메이플 ID · 대표 캐릭터` 이고, 같은 ID 의 기록은 대표가 누구든 한 줄이다.
  it('메이플 ID 기록은 ID 마다 한 줄이고 금액 순서대로 캐릭터 줄 사이에 선다', () => {
    const byDate = {
      '2026-09-24': [
        crystal('a', '낟낟', 500),
        spend(null, '메이플 ID · 본캐', { accountId: 'maple-a', mesoAmount: 30 }),
        income(null, '메이플 ID · 본캐', { accountId: 'maple-a', mesoAmount: 100 }),
        spend('b', '낟넘', { mesoAmount: 20 }),
      ],
    }
    expect(characterTotalsBetween(byDate, WEEK)).toEqual([
      { key: 'ocid:a', ocid: 'a', name: '낟낟', incomeMeso: 500, expenseMeso: 0, netMeso: 500 },
      { key: 'account:maple-a', ocid: null, accountId: 'maple-a', name: '메이플 ID · 본캐', incomeMeso: 100, expenseMeso: 30, netMeso: 70 },
      { key: 'ocid:b', ocid: 'b', name: '낟넘', incomeMeso: 0, expenseMeso: 20, netMeso: -20 },
    ])
  })

  // 강화 줄은 그날 그 이름이었던 캐릭터(ocid)에 붙어 있다. 이름으로 묶으면 이름을 바꾼 캐릭터가 둘로 갈린다.
  it('강화 지출은 그 줄을 붙인 캐릭터로 묶이고, 이름을 바꾼 캐릭터의 옛 이름 줄도 그 캐릭터다', () => {
    const byDate = {
      '2026-09-24': [crystal('a', '낟낟', 500), enhancement('a', '낟낟', 'starforce', 300), enhancement('a', '살름', 'cube_reset', 40)],
    }
    expect(characterTotalsBetween(byDate, WEEK)).toEqual([
      { key: 'ocid:a', ocid: 'a', name: '낟낟', incomeMeso: 500, expenseMeso: 340, netMeso: 160 },
    ])
  })
})

// today 의 이번 주 수익 위젯이 캐릭터 줄을 누르면 띄우는 항목별 금액이다. 캐릭터를 가르는 기준은
// characterTotalsBetween 과 같아야 한다. 다르면 줄의 금액과 팝오버의 합이 어긋난다.
describe('characterCategoriesBetween', () => {
  it('캐릭터마다 수입 · 지출 분류별 합계를 큰 순서로 내고, 합은 그 캐릭터의 수입 · 지출과 같다', () => {
    const byDate = {
      '2026-09-24': [
        crystal('a', '낟낟', 500),
        dropSale('a', '낟낟', 100),
        crystal('a', '낟낟', 200),
        enhancement('a', '낟낟', 'starforce', 300),
        income('b', '낟넘', { category: 'hunting', mesoAmount: 70 }),
        spend('b', '낟넘', { category: 'buff', mesoAmount: 20 }),
        enhancement('c', '단풍라떼', 'cube_reset', 40),
      ],
    }
    const byKey = characterCategoriesBetween(byDate, WEEK)

    expect(byKey.get('ocid:a')).toEqual({
      income: [
        { key: 'boss_crystal', name: '보스 결정석', meso: 700 },
        { key: 'boss_drop', name: '보스 드롭', meso: 100 },
      ],
      expense: [{ key: 'enhancement:starforce', name: '스타포스', meso: 300 }],
    })
    expect(byKey.get('ocid:b')?.income.map((total) => total.key)).toEqual(['hunting'])
    expect(byKey.get('ocid:b')?.expense.map((total) => total.key)).toEqual(['buff'])
    expect(byKey.get('ocid:c')?.expense.map((total) => total.meso)).toEqual([40])

    for (const row of characterTotalsBetween(byDate, WEEK)) {
      const categories = byKey.get(row.key)!
      expect(categories.income.reduce((sum, total) => sum + total.meso, 0)).toBe(row.incomeMeso)
      expect(categories.expense.reduce((sum, total) => sum + total.meso, 0)).toBe(row.expenseMeso)
    }
  })
})

describe('categoryTotalsBetween', () => {
  it('수입 분류는 결정석 · 보스 드롭 · 손입력 분류이고 큰 순서다. 보스 드롭과 아이템 판매는 다른 분류다', () => {
    const byDate = {
      '2026-09-24': [
        crystal('a', '낟낟', 500),
        dropSale('a', '낟낟', 100),
        income(null, '', { category: 'item_sale', mesoAmount: 50 }),
        income(null, '', { category: 'etc', mesoAmount: 30 }),
        spend(null, '', { mesoAmount: 999 }),
      ],
    }
    expect(categoryTotalsBetween(byDate, WEEK, 'income')).toEqual([
      // 보스 결정석만 줄이 없다. 아래 보스별 수익 카드가 나눈다
      { key: 'boss_crystal', name: '보스 결정석', meso: 500 },
      {
        key: 'boss_drop',
        name: '보스 드롭',
        meso: 100,
        parts: [{ key: 'item:루즈 컨트롤 머신 마크', name: '루즈 컨트롤 머신 마크', meso: 100 }],
      },
      { key: 'item_sale', name: '아이템 판매', meso: 50, parts: [{ key: 'unnamed', name: '이름 없음', meso: 50 }] },
      { key: 'etc', name: '기타', meso: 30, parts: [{ key: 'unnamed', name: '이름 없음', meso: 30 }] },
    ])
  })

  it('사냥과 솔 에르다 조각은 사냥 한 분류이고, 사냥 기록의 조각 값은 조각 쪽으로 나눈다', () => {
    const byDate = {
      '2026-09-24': [
        income(null, '', {
          category: 'hunting',
          mesoAmount: 1000,
          hunt: { mode: 'manual', typedMeso: 700, sojae: 1, fragments: 3, fragmentPrice: 100 },
        }),
        // 조각 가격을 안 적은 사냥은 조각 값이 합계에 없다
        income(null, '', {
          category: 'hunting',
          mesoAmount: 400,
          hunt: { mode: 'manual', typedMeso: 400, sojae: 1, fragments: 5, fragmentPrice: null },
        }),
        // 계산기 도입 전의 사냥 행은 합계가 곧 사냥 메소다
        income(null, '', { category: 'hunting', mesoAmount: 50 }),
        income(null, '', { category: 'sol_erda_fragment', mesoAmount: 200 }),
      ],
    }
    expect(categoryTotalsBetween(byDate, WEEK, 'income')).toEqual([
      {
        key: 'hunting',
        name: '사냥',
        meso: 1650,
        parts: [
          { key: 'hunting_meso', name: '사냥 메소', meso: 1150 },
          { key: 'sol_erda_fragment', name: '솔 에르다 조각', meso: 500 },
        ],
      },
    ])
  })

  it('조각만 있는 사냥도 사냥 분류이고 0 인 줄은 나눈 목록에 없다', () => {
    const byDate = { '2026-09-24': [income(null, '', { category: 'sol_erda_fragment', mesoAmount: 200 })] }
    expect(categoryTotalsBetween(byDate, WEEK, 'income')).toEqual([
      {
        key: 'hunting',
        name: '사냥',
        meso: 200,
        parts: [{ key: 'sol_erda_fragment', name: '솔 에르다 조각', meso: 200 }],
      },
    ])
  })

  // 사냥이 낸 돈을 한 조각에 모은다(사용자 선택 2026-10-29). 같은 아이템의 판매는 한 줄로 더한다.
  it('사냥 전리품 판매도 사냥 분류이고 아이템 이름으로 나눈다', () => {
    const byDate = {
      '2026-09-24': [
        income(null, '', { category: 'sol_erda_fragment', mesoAmount: 200 }),
        income(null, '', { category: 'hunt_loot_sale', itemKey: 'reindeer_milk', mesoAmount: 30 }),
        income(null, '', { category: 'hunt_loot_sale', itemKey: 'reindeer_milk', mesoAmount: 20 }),
        income(null, '', { category: 'hunt_loot_sale', itemKey: 'suspicious_magnifier', mesoAmount: 100 }),
      ],
    }
    expect(categoryTotalsBetween(byDate, WEEK, 'income')).toEqual([
      {
        key: 'hunting',
        name: '사냥',
        meso: 350,
        parts: [
          { key: 'sol_erda_fragment', name: '솔 에르다 조각', meso: 200 },
          { key: 'hunt_loot:suspicious_magnifier', name: '수상한 돋보기', meso: 100 },
          { key: 'hunt_loot:reindeer_milk', name: '순록의 우유', meso: 50 },
        ],
      },
    ])
  })

  it('버프는 한 분류이고 선택 목록의 묶음(보스 버프 · 사냥 버프)으로 나눈다', () => {
    const byDate = {
      '2026-09-24': [
        spend(null, '', { category: 'buff', itemKey: 'seiram_elixir', mesoAmount: 2000000 }),
        spend(null, '', { category: 'buff', itemKey: 'vip_buff_stat', mesoAmount: 500000 }),
        spend(null, '', { category: 'buff', itemKey: 'vip_buff_exp', mesoAmount: 1500000 }),
      ],
    }
    expect(categoryTotalsBetween(byDate, WEEK, 'expense')).toEqual([
      {
        key: 'buff',
        name: '버프',
        meso: 4000000,
        parts: [
          { key: 'boss_buff', name: '보스 버프', meso: 2500000 },
          { key: 'hunting_buff', name: '사냥 버프', meso: 1500000 },
        ],
      },
    ])
  })

  it('지출 분류는 강화 분류와 손입력 분류이고 0 인 분류는 없다', () => {
    const byDate = {
      '2026-09-24': [
        enhancement('a', '낟낟', 'starforce', 300),
        enhancement('b', '낟넘', 'starforce', 100),
        enhancement('b', '낟넘', 'cube_reset', 50),
        spend(null, '', { category: 'symbol', mesoAmount: 70 }),
        spend(null, '', { category: 'etc', cashAmount: 10000 }),
      ],
    }
    expect(categoryTotalsBetween(byDate, WEEK, 'expense')).toEqual([
      {
        key: 'enhancement:starforce',
        name: '스타포스',
        meso: 400,
        parts: [{ key: 'equipment:아케인셰이드 투구', name: '아케인셰이드 투구', meso: 400 }],
      },
      { key: 'symbol', name: '심볼 강화', meso: 70, parts: [{ key: 'unnamed', name: '이름 없음', meso: 70 }] },
      {
        key: 'enhancement:cube_reset',
        name: '큐브 재설정',
        meso: 50,
        parts: [{ key: 'equipment:아케인셰이드 투구', name: '아케인셰이드 투구', meso: 50 }],
      },
    ])
  })

  // 이슈 #632. 사냥 · 버프만 나뉘던 것을 보스 결정석 빼고 전부 나눈다. 줄의 축은 분류마다 하나다.
  describe('조각마다의 줄', () => {
    it('보스 드롭은 아이템별이고 같은 아이템은 합친다', () => {
      const sale = (ocid: string, items: { itemKey: string | null; itemName: string; payoutMeso: number }[]): DayRecord => ({
        kind: 'dropSale',
        ocid,
        characterName: '낟낟',
        payoutMeso: items.reduce((sum, item) => sum + item.payoutMeso, 0),
        count: items.length,
        items,
      })
      const byDate = {
        '2026-09-24': [
          sale('a', [
            { itemKey: 'genesis_badge', itemName: '창세의 뱃지', payoutMeso: 300 },
            { itemKey: 'immortal_legacy', itemName: '불멸의 유산', payoutMeso: 100 },
          ]),
          sale('b', [{ itemKey: 'genesis_badge', itemName: '창세의 뱃지', payoutMeso: 200 }]),
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'income')[0].parts).toEqual([
        { key: 'item:genesis_badge', name: '창세의 뱃지', meso: 500 },
        { key: 'item:immortal_legacy', name: '불멸의 유산', meso: 100 },
      ])
    })

    it('컨텐츠 · 이벤트·BM · 주문서는 선택 목록의 타일별이다. 단계와 형태별 항목은 타일에 접힌다', () => {
      const byDate = {
        '2026-09-24': [
          spend(null, '', { category: 'content', itemKey: 'high_mountain_1', mesoAmount: 100 }),
          spend(null, '', {
            category: 'content',
            itemKey: null,
            formItemKeys: { exp: 'high_mountain_1', sol_erda: 'high_mountain_2' },
            mesoAmount: 50,
          }),
          spend(null, '', { category: 'content', itemKey: 'angler_company_1', mesoAmount: 30 }),
          spend(null, '', { category: 'event_bm', itemKey: 'mechaberry_farm', mesoAmount: 20 }),
          spend(null, '', { category: 'scroll', itemKey: 'magical_one_handed_weapon_attack_scroll_100', mesoAmount: 10 }),
          spend(null, '', { category: 'scroll', itemKey: 'magical_two_handed_weapon_attack_scroll_100', mesoAmount: 5 }),
        ],
      }
      const totals = categoryTotalsBetween(byDate, WEEK, 'expense')
      expect(totals.find((total) => total.key === 'content')?.parts).toEqual([
        { key: 'tile:high_mountain', name: '하이마운틴', meso: 150 },
        { key: 'tile:angler_company', name: '앵글러 컴퍼니', meso: 30 },
      ])
      expect(totals.find((total) => total.key === 'event_bm')?.parts).toEqual([
        { key: 'tile:mechaberry_farm', name: '메카베리 농장', meso: 20 },
      ])
      expect(totals.find((total) => total.key === 'scroll')?.parts).toEqual([
        { key: 'tile:magical_scroll', name: '매지컬 주문서', meso: 15 },
      ])
    })

    it('심볼 강화는 심볼별이고 표에 없는 key 는 친 이름이다', () => {
      const byDate = {
        '2026-09-24': [
          spend(null, '', { category: 'symbol', itemKey: 'road_of_vanishing', item: '소멸의 여로 Lv.3 → 7', mesoAmount: 100 }),
          spend(null, '', { category: 'symbol', itemKey: 'road_of_vanishing', item: '소멸의 여로 Lv.7 → 9', mesoAmount: 50 }),
          spend(null, '', { category: 'symbol', itemKey: 'no_such_symbol', item: '옛 심볼', mesoAmount: 10 }),
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'expense')[0].parts).toEqual([
        { key: 'symbol:road_of_vanishing', name: '소멸의 여로', meso: 150 },
        { key: 'name:옛 심볼', name: '옛 심볼', meso: 10 },
      ])
    })

    it('헥사 매트릭스는 코어 · 스탯별이다', () => {
      const 조각 = { fragmentCount: 1, untradableFragmentCount: 0, fragmentPrice: 1, useStorage: false, storageAsSpend: false, storageUses: [] }
      const byDate = {
        '2026-09-24': [
          spend(null, '', { category: 'hexa_matrix', itemKey: '창룡파천검 : 만참', mesoAmount: 100, hexa: { ...조각, activation: null } }),
          spend(null, '', { category: 'hexa_matrix', itemKey: '창룡파천검 : 만참', mesoAmount: 50, hexa: { ...조각, activation: null } }),
          spend(null, '', { category: 'hexa_matrix', itemKey: 'hexa_stat_2', mesoAmount: 10, hexa: { ...조각, activation: true } }),
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'expense')[0].parts).toEqual([
        { key: 'core:창룡파천검 : 만참', name: '창룡파천검 : 만참', meso: 150 },
        { key: 'stat:hexa_stat_2', name: '헥사 스탯 Ⅱ', meso: 10 },
      ])
    })

    // 비슷한 이름을 추정해 묶지 않는다. 공백과 NFC 만 맞춘다.
    it('아이템 구매 · 판매 · 기타는 친 이름별이고 앞뒤 공백 · NFC 만 맞춘다. 이름이 없으면 이름 없음이다', () => {
      const byDate = {
        '2026-09-24': [
          spend(null, '', { category: 'item_purchase', item: '칠흑 장신구 ', mesoAmount: 100 }),
          spend(null, '', { category: 'item_purchase', item: '칠흑 장신구'.normalize('NFD'), mesoAmount: 50 }),
          spend(null, '', { category: 'item_purchase', item: '칠흑장신구', mesoAmount: 20 }),
          spend(null, '', { category: 'item_purchase', item: null, mesoAmount: 5 }),
          income(null, '', { category: 'item_sale', item: '여명 펜던트', mesoAmount: 70 }),
          income(null, '', { category: 'etc', item: null, mesoAmount: 30 }),
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'expense')[0].parts).toEqual([
        { key: 'name:칠흑 장신구', name: '칠흑 장신구', meso: 150 },
        { key: 'name:칠흑장신구', name: '칠흑장신구', meso: 20 },
        { key: 'unnamed', name: '이름 없음', meso: 5 },
      ])
      const income_ = categoryTotalsBetween(byDate, WEEK, 'income')
      expect(income_.find((total) => total.key === 'item_sale')?.parts).toEqual([
        { key: 'name:여명 펜던트', name: '여명 펜던트', meso: 70 },
      ])
      expect(income_.find((total) => total.key === 'etc')?.parts).toEqual([{ key: 'unnamed', name: '이름 없음', meso: 30 }])
    })

    // 인벤토리에서 판 기록은 이름 칸이 비어 있어 아이템 표의 이름을 친 이름처럼 쓴다. 같은 이름을 친 판매와 한 줄이다.
    it('이름 칸이 빈 아이템 판매는 아이템 표의 이름으로 묶는다', () => {
      const byDate = {
        '2026-09-24': [
          income(null, '', { category: 'item_sale', item: null, itemKey: 'soul_ether_1', mesoAmount: 70 }),
          income(null, '', { category: 'item_sale', item: '1단계 소울 에테르', mesoAmount: 30 }),
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'income').find((total) => total.key === 'item_sale')?.parts).toEqual([
        { key: 'name:1단계 소울 에테르', name: '1단계 소울 에테르', meso: 100 },
      ])
    })

    it('목록에서 고른 아이템 구매도 아이템 표의 이름으로 묶는다', () => {
      const byDate = {
        '2026-09-24': [
          spend(null, '', { category: 'item_purchase', item: null, itemKey: 'soul_ether_1', mesoAmount: 70 }),
          spend(null, '', { category: 'item_purchase', item: '1단계 소울 에테르', mesoAmount: 30 }),
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'expense').find((total) => total.key === 'item_purchase')?.parts).toEqual([
        { key: 'name:1단계 소울 에테르', name: '1단계 소울 에테르', meso: 100 },
      ])
    })

    it('강화는 장비별이고 값을 못 매긴 건은 금액에 없다', () => {
      const byDate = {
        '2026-09-24': [
          {
            kind: 'enhancement' as const,
            category: 'starforce' as const,
            ocid: 'a',
            characterName: '낟낟',
            payoutMeso: 300,
            count: 3,
            unpricedCount: 1,
            items: [
              { totalId: 't1', itemKey: 'arcane_shade_hat', targetItem: '아케인셰이드 투구', count: 2, costMeso: 300, apiCostMeso: 300, corrected: false, unpricedCount: 0, fromStar: null, toStar: null },
              { totalId: 't2', itemKey: null, targetItem: '모르는 장비', count: 1, costMeso: 0, apiCostMeso: 0, corrected: false, unpricedCount: 1, fromStar: null, toStar: null },
            ],
          },
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'expense')[0].parts).toEqual([
        { key: 'equipment:arcane_shade_hat', name: '아케인셰이드 투구', meso: 300 },
      ])
    })

    // 줄의 금액과 몫이 같은 값이어야 도넛 조각과 조각 안의 줄이 맞는다.
    it('보정한 장비의 몫은 보정한 금액이다', () => {
      const byDate = {
        '2026-09-24': [
          {
            kind: 'enhancement' as const,
            category: 'starforce' as const,
            ocid: 'a',
            characterName: '낟낟',
            payoutMeso: 510,
            count: 2,
            items: [
              { totalId: 't1', itemKey: 'arcane_shade_hat', targetItem: '아케인셰이드 투구', count: 2, costMeso: 510, apiCostMeso: 821, corrected: true, fromStar: 17, toStar: 22 },
            ],
          },
        ],
      }
      expect(categoryTotalsBetween(byDate, WEEK, 'expense')[0]).toMatchObject({
        meso: 510,
        parts: [{ key: 'equipment:arcane_shade_hat', name: '아케인셰이드 투구', meso: 510 }],
      })
    })

    // 팝오버는 스크롤이 없다. 도넛이 조각 넷 뒤를 묶듯 줄도 일곱 뒤를 묶는다.
    it('줄이 일곱을 넘으면 그 외 n 으로 묶고, 남는 것이 하나면 묶지 않는다', () => {
      const names = (count: number): DayRecord[] =>
        Array.from({ length: count }, (_, index) =>
          spend(null, '', { category: 'etc', item: `항목 ${index + 1}`, mesoAmount: 100 - index }),
        )
      const eight = categoryTotalsBetween({ '2026-09-24': names(8) }, WEEK, 'expense')[0].parts
      expect(eight).toHaveLength(8)
      expect(eight?.some((part) => part.key === 'rest')).toBe(false)

      const nine = categoryTotalsBetween({ '2026-09-24': names(9) }, WEEK, 'expense')[0].parts
      expect(nine).toHaveLength(8)
      expect(nine?.[7]).toEqual({ key: 'rest', name: '그 외 2', meso: 93 + 92 })
    })
  })
})

describe('bossTotalsBetween', () => {
  function crystalOf(ocid: string, bosses: [string, 'hard' | 'normal', number][]): DayRecord {
    return {
      kind: 'bossCrystal',
      ocid,
      characterName: ocid,
      payoutMeso: bosses.reduce((sum, [, , meso]) => sum + meso, 0),
      count: bosses.length,
      bosses: bosses.map(([bossKey, difficulty, payoutMeso]) => ({ bossKey, bossName: bossKey, difficulty, payoutMeso })),
    }
  }
  const byDate = {
    '2026-09-24': [crystalOf('a', [['lucid', 'hard', 300], ['chosen_seren', 'hard', 500]])],
    '2026-09-25': [crystalOf('b', [['lucid', 'normal', 100], ['chosen_seren', 'hard', 500]])],
    '2026-10-01': [crystalOf('a', [['lucid', 'hard', 999]])],
  }

  it('난이도별은 보스 · 난이도마다 금액과 처치 횟수를 내고 이름은 alias 다', () => {
    expect(bossTotalsBetween(byDate, WEEK, 'difficulty')).toEqual([
      { key: 'chosen_seren|hard', bossKey: 'chosen_seren', name: '세렌', difficulty: 'hard', meso: 1000, count: 2 },
      { key: 'lucid|hard', bossKey: 'lucid', name: '루시드', difficulty: 'hard', meso: 300, count: 1 },
      { key: 'lucid|normal', bossKey: 'lucid', name: '루시드', difficulty: 'normal', meso: 100, count: 1 },
    ])
  })

  it('보스별은 난이도를 합치고 난이도를 안 든다', () => {
    expect(bossTotalsBetween(byDate, WEEK, 'boss')).toEqual([
      { key: 'chosen_seren', bossKey: 'chosen_seren', name: '세렌', difficulty: null, meso: 1000, count: 2 },
      { key: 'lucid', bossKey: 'lucid', name: '루시드', difficulty: null, meso: 400, count: 2 },
    ])
  })

  describe('월간 보스', () => {
    it('주간에도 검은 마법사 타일이 다른 보스와 함께 선다', () => {
      const withMonthly = {
        '2026-09-24': [crystalOf('a', [['lucid', 'hard', 300], ['black_mage', 'hard', 5000]])],
      }
      expect(bossTotalsBetween(withMonthly, WEEK, 'boss').map((row) => row.bossKey)).toEqual([
        'black_mage',
        'lucid',
      ])
    })
  })
})

/** 계산기로 적은 사냥의 입력. 집계가 보는 칸은 소재 · 조각 · 조각 가격뿐이다. */
function calculator(overrides: Partial<HuntingCalculatorDetail>): HuntingCalculatorDetail {
  return {
    mode: 'calculator',
    characterLevel: 280,
    missedMobs: 0,
    boosts: [],
    sojae: 1,
    fragments: 0,
    fragmentPrice: null,
    mesoRate: 0,
    unionTier: 3,
    ...overrides,
  }
}

describe('사냥 기록의 조각 판매 대금', () => {
  // 사냥 기록 금액에는 수수료를 뗀 조각 값이 들어 있다. 수수료를 떼기 전 값을 빼면 사냥 메소가 수수료만큼 작아진다.
  it('수입 내역의 사냥 메소는 수수료를 뗀 조각 판매 대금만 빼고, 사냥 조각 합계는 그대로다', () => {
    const byDate = {
      '2026-09-24': [
        income(null, '', {
          category: 'hunting',
          mesoAmount: 1650,
          saleFeePercent: 5,
          saleFeeMeso: 50,
          hunt: { mode: 'manual', typedMeso: 700, sojae: 1, fragments: 10, fragmentPrice: 100 },
        }),
      ],
    }
    expect(categoryTotalsBetween(byDate, WEEK, 'income')).toEqual([
      {
        key: 'hunting',
        name: '사냥',
        meso: 1650,
        parts: [
          { key: 'sol_erda_fragment', name: '솔 에르다 조각', meso: 950 },
          { key: 'hunting_meso', name: '사냥 메소', meso: 700 },
        ],
      },
    ])
  })

  // 기록에는 뗀 수수료의 합만 남는다. 아이템마다 다시 세지 않으면 조각과 코어의 몫이 갈리지 않는다.
  it('바로 판 코어는 사냥 메소에서 빼고 아이템마다 나눈다. 같은 코어의 전리품 판매와 합쳐지고, 사냥 수입 카드에서는 전리품 판매다', () => {
    const restore = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
    const byDate = {
      '2026-09-24': [
        income(null, '', {
          category: 'hunting',
          // 700 + (333 − 9) + (333 − 9) + (666 − 19)
          mesoAmount: 1_995,
          saleFeePercent: 3,
          saleFeeMeso: 37,
          hunt: {
            mode: 'manual', typedMeso: 700, sojae: 1, fragments: 1, fragmentPrice: 333,
            cores: [
              { itemId: ULTIMA_CORE.id, quantity: 1, price: 333 },
              { itemId: NEXT_CORE.id, quantity: 2, price: 333 },
            ],
          },
        }),
        // 조각과 한 코어를 보관한 사냥
        income(null, '', {
          category: 'hunting',
          mesoAmount: 110,
          hunt: {
            mode: 'manual', typedMeso: 100, sojae: 1, fragments: 5, fragmentPrice: null,
            cores: [
              { itemId: ULTIMA_CORE.id, quantity: 3, price: null },
              { itemId: NEXT_CORE.id, quantity: 1, price: 10 },
            ],
          },
        }),
        income(null, '', { category: 'hunt_loot_sale', itemKey: ULTIMA_CORE.key, mesoAmount: 1_000, quantity: 1 }),
      ],
    }
    const [hunting] = categoryTotalsBetween(byDate, WEEK, 'income')
    expect(hunting?.parts).toEqual([
      { key: `hunt_loot:${ULTIMA_CORE.key}`, name: ULTIMA_CORE.name, meso: 1_324 },
      { key: 'hunting_meso', name: '사냥 메소', meso: 800 },
      { key: `hunt_loot:${NEXT_CORE.key}`, name: NEXT_CORE.name, meso: 657 },
      { key: 'sol_erda_fragment', name: '솔 에르다 조각', meso: 324 },
    ])
    expect(huntTotalsBetween(byDate, WEEK, [])).toMatchObject({ huntMeso: 800, fragmentSaleMeso: 324, lootSaleMeso: 1_981, totalMeso: 3_105 })
    restore()
  })
})

describe('huntTotalsBetween', () => {
  const byDate = {
    // 기간 밖
    '2026-09-23': [income('a', '', { category: 'hunting', mesoAmount: 9_000, hunt: calculator({ sojae: 9, fragments: 90 }) })],
    '2026-09-24': [
      // 계산기 · 보관
      income('a', '', { category: 'hunting', mesoAmount: 10_000, hunt: calculator({ sojae: 3, fragments: 100 }) }),
      // 계산기 · 그 자리에서 판매. 조각 50 × 100 = 5,000 에서 수수료 250 을 뗀 4,750 이 합계에 들어 있다
      income('a', '', {
        category: 'hunting',
        mesoAmount: 24_750,
        saleFeePercent: 5,
        saleFeeMeso: 250,
        hunt: calculator({ sojae: 2, fragments: 50, fragmentPrice: 100 }),
      }),
    ],
    '2026-09-26': [
      // 직접 입력 · 보관
      income('b', '', {
        category: 'hunting',
        mesoAmount: 7_000,
        hunt: { mode: 'manual', typedMeso: 7_000, sojae: 3, fragments: 10, fragmentPrice: null },
      }),
      // 계산기 전 기록
      income('b', '', { category: 'hunting', mesoAmount: 500 }),
      income('a', '', { category: 'sol_erda_fragment', mesoAmount: 9_999, quantity: 30 }),
      income('b', '', { category: 'hunt_loot_sale', itemKey: 'reindeer_milk', mesoAmount: 300 }),
      income('b', '', { category: 'hunt_loot_sale', itemKey: 'reindeer_milk', mesoAmount: 200 }),
      income('b', '', { category: 'item_sale', mesoAmount: 777 }),
    ],
  }
  /** 위 기록의 조각 장부. 가격을 비운 사냥은 들어오고, 정산 · 헥사 강화는 나간다 */
  const moves = [
    { ocid: 'a', date: '2026-09-23', delta: 90 },
    { ocid: 'a', date: '2026-09-24', delta: 100 },
    { ocid: 'a', date: '2026-09-26', delta: -30 },
    { ocid: 'b', date: '2026-09-26', delta: 10 },
    { ocid: 'b', date: '2026-09-27', delta: -40 },
    // 기간 뒤
    { ocid: 'a', date: '2026-10-02', delta: -20 },
  ]

  // 직접 입력 기록도 소재 줄이 있다. 계산기 전 기록은 소재 수를 몰라 업데이트 전 직접 입력 기록처럼 1소재로 센다.
  // 직접 입력 건수는 그 합 가운데 계산기로 적지 않은 기록의 수다(사용자 선택 2026-11-30).
  it('소재는 모든 사냥 기록을 더하고 계산기 전 기록은 1소재이며, 직접 입력 건수는 계산기가 아닌 기록의 수다', () => {
    const totals = huntTotalsBetween(byDate, WEEK, moves)
    // 계산기 3 + 2, 직접 입력 3, 계산기 전 1
    expect(totals.sojae).toBe(9)
    expect(totals.manualCount).toBe(2)
  })

  // 핸즈는 소재(30분)가 아니라 시간으로 적는다. 소재 합에 넣으면 단위가 섞인다(사용자 지정 2026-12-21).
  it('핸즈 기록은 소재 합과 직접 입력 건수에 넣지 않고 시간을 따로 더하며, 메소 · 조각은 다른 사냥처럼 센다', () => {
    const hands = (ocid: string, hours: number) =>
      income(ocid, '', {
        category: 'hunting',
        mesoAmount: 3_000,
        hunt: { mode: 'hands', characterLevel: 290, hours, mesoRate: 100, fragments: 20, fragmentPrice: null },
      })
    const totals = huntTotalsBetween({ ...byDate, '2026-09-25': [hands('a', 2), hands('b', 3)] }, WEEK, moves)

    expect(totals).toMatchObject({ sojae: 9, manualCount: 2, handsHours: 5, fragments: 200, huntMeso: 43_500 })
    expect(huntTotalsBetween(byDate, WEEK, moves).handsHours).toBe(0)
  })

  it('조각은 그 기간 사냥 기록에서 얻은 것을 판 것과 보관한 것 모두 센다', () => {
    expect(huntTotalsBetween(byDate, WEEK, moves).fragments).toBe(160)
  })

  // 장부는 어느 사냥의 조각이 언제 팔렸는지 모른다. 그래서 기간이 끝날 때 들고 있는 개수를 센다
  it('보유 조각은 기간의 마지막 날까지의 장부를 캐릭터마다 세고, 0 아래인 캐릭터는 0 으로 더한다', () => {
    // a: 90 + 100 − 30 = 160, b: 10 − 40 → 0
    expect(huntTotalsBetween(byDate, WEEK, moves).heldFragments).toBe(160)
  })

  it('조각 판매는 바로 판 대금과 정산을 더하고, 메소 합계는 세 금액의 합이다', () => {
    expect(huntTotalsBetween(byDate, WEEK, moves)).toMatchObject({
      recorded: true,
      huntMeso: 37_500,
      fragmentSaleMeso: 14_749,
      lootSaleMeso: 500,
      totalMeso: 52_749,
    })
  })

  // 두 카드가 같은 나눔을 써야 사냥 메소가 갈리지 않는다
  it('사냥 메소와 메소 합계는 수입 내역의 사냥 조각과 같다', () => {
    const hunting = categoryTotalsBetween(byDate, WEEK, 'income').find((total) => total.key === 'hunting')
    const totals = huntTotalsBetween(byDate, WEEK, moves)
    expect(hunting?.parts?.find((each) => each.key === 'hunting_meso')?.meso).toBe(totals.huntMeso)
    expect(hunting?.meso).toBe(totals.totalMeso)
  })

  it('정산이나 전리품 판매만 있는 기간도 기록이 있는 기간이다', () => {
    const settleOnly = { '2026-09-24': [income('a', '', { category: 'sol_erda_fragment', mesoAmount: 9_999, quantity: 30 })] }
    const lootOnly = { '2026-09-24': [income(null, '', { category: 'hunt_loot_sale', itemKey: 'reindeer_milk', mesoAmount: 300 })] }
    expect(huntTotalsBetween(settleOnly, WEEK, [])).toMatchObject({ recorded: true, sojae: 0, fragments: 0, fragmentSaleMeso: 9_999 })
    expect(huntTotalsBetween(lootOnly, WEEK, [])).toMatchObject({ recorded: true, huntMeso: 0, lootSaleMeso: 300 })
  })

  it('사냥 · 정산 · 전리품 판매 기록이 없으면 들고 있는 조각이 있어도 기록이 없는 기간이다', () => {
    const otherOnly = { '2026-09-24': [income(null, '', { category: 'item_sale', mesoAmount: 777 })] }
    expect(huntTotalsBetween(otherOnly, WEEK, moves).recorded).toBe(false)
  })
})
