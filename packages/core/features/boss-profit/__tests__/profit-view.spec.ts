// 앱 화면과 웹 페이지가 함께 쓰는 보스 수익의 표시 값. 두 화면이 같은 규칙으로 금액을 덮고 배지를 세우는지 본다.
import itemsData from '../../../__fixtures__/game-data/items.json'
import { bossesInSection, bossNameOf } from '../../../lib/boss/bosses'
import type { RecordedDrop } from '../../../types/drops'
import type { CharacterGroup, WorldCrystalSummary } from '../character-groups'
import { partyPlanKey } from '../party-plans'
import type { BossProfitWeeklySubtotal } from '../period-snapshot'
import {
  bossRowParty,
  characterCardFacts,
  crystalBreakdown,
  monthlyCompletionLabel,
  periodSummaryFacts,
  weeklySubtotalFacts,
} from '../profit-view'
import type { BossProfitRow } from '../rows'
import { dropRowKey } from '../store'

const PERIOD = '2026-08-06'
const 주간보스 = bossesInSection('weekly')[0].key

function 보스행(overrides: Partial<BossProfitRow> = {}): BossProfitRow {
  const bossKey = overrides.bossKey ?? 주간보스
  return {
    ocid: 'ocid-1',
    characterName: '아델',
    imageUrl: null,
    world: null,
    worldKey: null,
    bossKey,
    bossName: bossNameOf(bossKey, bossKey),
    difficulty: 'hard',
    cycle: 'weekly',
    periodKey: PERIOD,
    periodLabel: '이번 주',
    priceMeso: 20_400_000_000,
    maxPartySize: 6,
    partySize: 3,
    payoutMeso: 6_800_000_000,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete: true,
    defeatedOn: null,
    source: 'auto',
    ...overrides,
  }
}

function 카드(rows: BossProfitRow[], weeklySubtotals: BossProfitWeeklySubtotal[] = []): CharacterGroup {
  return { ocid: 'ocid-1', characterName: '아델', imageUrl: null, bossRows: rows, weeklySubtotals }
}

function 주차(overrides: Partial<BossProfitWeeklySubtotal> = {}): BossProfitWeeklySubtotal {
  return {
    ocid: 'ocid-1',
    characterName: '아델',
    imageUrl: null,
    periodKey: PERIOD,
    totalMeso: 1_000_000_000,
    drops: [],
    state: 'recorded',
    ...overrides,
  }
}

const 고가아이템 = itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key
const 고가드롭: RecordedDrop = {
  dropRecordId: null,
  category: 'equipment',
  itemKey: 고가아이템,
  itemName: 고가아이템,
  quantity: 1,
  priceState: 'entered',
  priceMeso: 3_000_000_000,
  priceShare: 1,
}
const 고가드롭기록 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [고가드롭] }

describe('characterCardFacts: 금액을 말할 수 없는 카드', () => {
  it('조회할 수 없고 금액이 0 이면 금액 자리에 조회 불가가 서고, 같은 말이라 배지는 뺀다', () => {
    const facts = characterCardFacts(카드([보스행({ isComplete: false, payoutMeso: null })]), {}, {
      tab: 'weekly',
      issue: 'unavailable',
      keyLost: false,
    })

    expect(facts.cannotStateAmount).toBe(true)
    expect(facts.badgeIssue).toBeUndefined()
  })

  it('조회할 수 없어도 기록에서 온 금액이 있으면 덮지 않고 주간 탭은 배지를 세운다', () => {
    const facts = characterCardFacts(카드([보스행()]), {}, { tab: 'weekly', issue: 'unavailable', keyLost: false })

    expect(facts.cannotStateAmount).toBe(false)
    expect(facts.badgeIssue).toBe('unavailable')
  })

  it('월간 탭의 조회 불가는 주차 줄마다 적혀 카드 배지에서 뺀다. 동기화 실패는 카드 전체의 사실이라 남는다', () => {
    const input = { tab: 'monthly' as const, keyLost: false }

    expect(characterCardFacts(카드([보스행()]), {}, { ...input, issue: 'unavailable' }).badgeIssue).toBeUndefined()
    expect(characterCardFacts(카드([보스행()]), {}, { ...input, issue: 'failed' }).badgeIssue).toBe('failed')
  })
})

describe('characterCardFacts: 고가 드롭 강조와 아이템 내역', () => {
  it('고가 드롭이 있으면 빛나고 금액이 내역을 연다', () => {
    const facts = characterCardFacts(카드([보스행()]), 고가드롭기록, { tab: 'weekly', issue: undefined, keyLost: false })

    expect(facts.hasValuable).toBe(true)
    expect(facts.hasItemRevenue).toBe(true)
    expect(facts.totalMeso).toBe(6_800_000_000 + facts.itemMeso)
  })

  it('배지가 서면 빛을 끈다. 경고와 축하가 한 카드에 겹치지 않게 한다', () => {
    const facts = characterCardFacts(카드([보스행()]), 고가드롭기록, { tab: 'weekly', issue: 'failed', keyLost: false })

    expect(facts.hasValuable).toBe(false)
  })

  it('키 없는 계정의 카드는 빛도 내역도 없다. 총 수익에서 빠진 돈이다', () => {
    const facts = characterCardFacts(카드([보스행()]), 고가드롭기록, { tab: 'weekly', issue: undefined, keyLost: true })

    expect(facts.hasValuable).toBe(false)
    expect(facts.hasItemRevenue).toBe(false)
  })

  it('월간 내역 상자의 주차 줄은 아이템이 든 주만 서고 이름은 그 달의 차례다', () => {
    const subtotals = [
      주차({ periodKey: '2026-08-06' }),
      주차({ periodKey: '2026-08-13', drops: [고가드롭] }),
    ]

    const facts = characterCardFacts(카드([], subtotals), {}, { tab: 'monthly', issue: undefined, keyLost: false })

    expect(facts.weeklyItemLines.map((line) => [line.label, line.periodKey])).toEqual([['2주차', '2026-08-13']])
  })
})

describe('bossRowParty', () => {
  it('완료 줄은 기록에 든 파티를 쓰고, 가격을 모르면 다시 셀 수 없어 고치지 못한다', () => {
    const party = bossRowParty(보스행({ partySize: 2, crystalExcluded: true, priceMeso: null }), {})

    expect(party.partySize).toBe(2)
    expect(party.shares.excluded).toBe(true)
    expect(party.editable).toBe(false)
  })

  it('미완료 줄은 그 기간의 파티 계획을 쓰고, 계획이 없으면 솔로다', () => {
    const row = 보스행({ isComplete: false, payoutMeso: null })
    const plans = {
      [partyPlanKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)]: {
        partySize: 4,
        crystalMyShare: 2,
        crystalSharesTotal: 5,
        splitFeePercent: null,
        splitFeeAuto: false,
      },
    }

    expect(bossRowParty(row, plans)).toMatchObject({ partySize: 4, shares: { myShare: 2, sharesTotal: 5 }, editable: true })
    expect(bossRowParty(row, {}).partySize).toBe(1)
  })
})

describe('monthlyCompletionLabel', () => {
  it('처치일을 모르면 날짜를 지어내지 않고, 분배에서 빠지면 인원 대신 제외다', () => {
    expect(monthlyCompletionLabel({ partySize: 2, crystalExcluded: false, defeatedOn: '2026-09-02' })).toBe('2인 · 9월 2일 완료')
    expect(monthlyCompletionLabel({ partySize: 2, crystalExcluded: true, defeatedOn: null })).toBe('제외 · 완료')
  })
})

describe('weeklySubtotalFacts', () => {
  it('조회할 수 없는 캐릭터의 진행 중인 주는 0 메소도 진행 중도 말하지 않는다', () => {
    const facts = weeklySubtotalFacts(주차({ state: 'inProgress', totalMeso: 0 }), true)

    expect(facts).toMatchObject({ cannotStateWeek: true, showsMeso: false, inProgress: false })
  })

  it('조회할 수 없어도 기록이 있는 주는 받아 둔 사실이라 금액을 그린다', () => {
    expect(weeklySubtotalFacts(주차({ state: 'recorded' }), true)).toMatchObject({ cannotStateWeek: false, showsMeso: true })
  })

  it('불러오지 못한 주는 다시 시도가 서고, 읽을 수 없는 주는 흐린 글자만 선다', () => {
    expect(weeklySubtotalFacts(주차({ state: 'failed' }), false)).toMatchObject({ retry: true, showsMeso: false })
    expect(weeklySubtotalFacts(주차({ state: 'upcoming' }), false)).toMatchObject({ staticLabel: '예정', showsMeso: false })
  })
})

describe('periodSummaryFacts', () => {
  it('결정석 합은 총액에서 아이템을 뺀 값이라 두 줄의 합이 늘 총액과 맞는다', () => {
    const summary = periodSummaryFacts([카드([보스행()])], 고가드롭기록)

    expect(summary.crystalMeso + summary.itemMeso).toBe(summary.totalMeso)
    expect(summary.valuableDrops).toHaveLength(1)
  })
})

function 월드(overrides: Partial<WorldCrystalSummary>): WorldCrystalSummary {
  return { accountId: null, worldKey: 'scania', world: '스카니아', cleared: 10, monthlyCleared: 0, ...overrides }
}

describe('crystalBreakdown', () => {
  const 메이플ID마다세는주 = '2026-11-26'
  const 월드마다세는주 = '2026-11-12'

  it('메이플 ID 차례대로 묶고, 차례를 모르는 메이플 ID 와 소속을 가르지 않은 묶음은 뒤에 선다', () => {
    const worlds = [월드({ accountId: null }), 월드({ accountId: 'b' }), 월드({ accountId: 'x' }), 월드({ accountId: 'a' })]

    const breakdown = crystalBreakdown(worlds, ['a', 'b'], 메이플ID마다세는주)

    expect(breakdown.sections.map((section) => section.accountId)).toEqual(['a', 'b', null, 'x'])
    expect(breakdown.namesMapleIds).toBe(true)
    expect(breakdown.titleLine).toBeNull()
  })

  it('메이플 ID 가 하나이고 한도 줄이 하나면 판 수를 제목 줄에 둔다', () => {
    const breakdown = crystalBreakdown([월드({ accountId: 'a' }), 월드({ accountId: 'a', worldKey: 'bera', world: '베라' })], ['a'], 메이플ID마다세는주)

    expect(breakdown.namesMapleIds).toBe(false)
    expect(breakdown.titleLine?.cleared).toBe(20)
  })

  it('월드마다 세던 주와 월간 탭은 한도 줄 없이 월드 줄마다 판 수다', () => {
    expect(crystalBreakdown([월드({})], [], 월드마다세는주).lineSections).toBeNull()
    expect(crystalBreakdown([월드({})], [], null).lineSections).toBeNull()
  })
})
