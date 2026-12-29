/** 데모 화면의 값이 설명하는 말과 맞는지. 보스와 사냥터가 바뀌는 서버 표에서 읽으므로 값이 아니라 관계를 본다. */
import { inventoryMenuOf } from '../../inventory/cells'
import { groupTotalMeso } from '../../boss-profit/character-groups'
import { undecidedPartyCount } from '../../party-appointments/parties'
import { DEMO_BOSS_KEY, DEMO_UNCLEARED_KEY, demoBossManage, demoBossProfit, demoCalculatorBoard } from '../demo/bosses'
import { demoNowOf, KANG_EUNHO } from '../demo/characters'
import { DEMO_FRAGMENTS, DEMO_SOLD_FRAGMENTS, demoHuntRecord, demoIncomeRecords, demoInventory, demoSaleRecord } from '../demo/loot'
import { DEMO_PARTY, demoParties } from '../demo/party'
import { bossManage, bossProfit, calculator } from '../demo/scenes'

const NOW = demoNowOf(new Date('2026-12-23T03:00:00+09:00'))

describe('demoNowOf', () => {
  it('리셋 전 새벽이어도 그 주의 목요일이다', () => {
    expect(NOW.toISOString()).toBe('2026-12-17T09:30:00.000Z')
  })
})

describe('demoBossProfit', () => {
  it('두 명으로 바꾸면 그 줄의 금액이 절반이 된다', () => {
    const solo = demoBossProfit(bossProfit(), NOW).row
    const duo = demoBossProfit(bossProfit({ partySize: 2 }), NOW).row
    expect(solo.payoutMeso).toBe(solo.priceMeso)
    expect(duo.payoutMeso).toBe(Math.floor(solo.priceMeso! / 2))
  })

  it('다른 난이도로 클리어하면 등록한 난이도의 줄이 그 난이도의 줄로 바뀌고 받는 금액이 더해진다', () => {
    const mainOf = (otherCleared: boolean) => demoBossProfit(bossProfit({ otherCleared }), NOW).groups[0]!
    const rowOf = (otherCleared: boolean) => mainOf(otherCleared).bossRows.filter((row) => row.bossKey === DEMO_UNCLEARED_KEY)
    expect(rowOf(false)).toHaveLength(1)
    expect(rowOf(true)).toHaveLength(1)
    expect(rowOf(false)[0]).toMatchObject({ isComplete: false, payoutMeso: 0 })
    expect(rowOf(true)[0]!.isComplete).toBe(true)
    expect(rowOf(true)[0]!.difficulty).not.toBe(rowOf(false)[0]!.difficulty)
    expect(groupTotalMeso(mainOf(true), {})).toBe(groupTotalMeso(mainOf(false), {}) + rowOf(true)[0]!.payoutMeso!)
  })
})

describe('demoBossManage', () => {
  it('다른 난이도에는 정해 둔 인원이 없다', () => {
    const { difficulty, partySizes } = demoBossManage(bossManage({ partySize: 2, difficulty: 'other' }), NOW)
    expect(partySizes[`${KANG_EUNHO.ocid}:${DEMO_BOSS_KEY}:${difficulty}`]).toBeUndefined()
  })
})

describe('demoCalculatorBoard', () => {
  it('캐릭터마다 가져와야 합계가 늘어난다', () => {
    const sumOf = (filled: 0 | 1 | 2) => demoCalculatorBoard(calculator({ filled }), NOW).characterTotals.reduce((sum, { meso }) => sum + meso, 0)
    expect(sumOf(0)).toBe(0)
    expect(sumOf(1)).toBeGreaterThan(0)
    expect(sumOf(2)).toBeGreaterThan(sumOf(1))
  })
})

describe('demoParties', () => {
  it('정한 시간은 이번 주의 지나지 않은 시간이고, 정하면 시간 미정이 없어진다', () => {
    const { appointments, decided, occurrence, weekStart } = demoParties(NOW)
    expect(occurrence.startsAt.getTime()).toBeGreaterThan(NOW.getTime())
    expect(undecidedPartyCount([DEMO_PARTY], appointments, weekStart)).toBe(1)
    expect(undecidedPartyCount([DEMO_PARTY], [...appointments, decided], weekStart)).toBe(0)
  })
})

describe('사냥 조각', () => {
  it('일부만 팔고 나머지가 인벤토리에 남는다', () => {
    const [cell] = demoInventory().cells
    expect(cell).toMatchObject({ kind: 'hunt', tag: '사냥', count: DEMO_FRAGMENTS - DEMO_SOLD_FRAGMENTS })
    expect(inventoryMenuOf(cell!)).toEqual(['판매'])
  })

  it('사냥 기록에는 조각 값이 없고 판매 기록에만 있다', () => {
    const [hunt, sale] = demoIncomeRecords({ hunted: true, sold: true }, NOW)
    expect(hunt!.hunt).toMatchObject({ fragments: DEMO_FRAGMENTS, fragmentPrice: null })
    expect(hunt!.saleFeeMeso).toBeNull()
    expect(sale!.mesoAmount).toBeGreaterThan(0)
    expect(demoSaleRecord(NOW, false)).toMatchObject({ mesoAmount: 0, quantity: DEMO_SOLD_FRAGMENTS })
  })

  it('사냥 폼은 캐릭터 · 사냥터 · 소재 · 조각 차례로 채워진다', () => {
    const fills = (['empty', 'character', 'ground', 'sojae', 'fragments'] as const).map((fill) => demoHuntRecord(NOW, fill))
    expect(fills.map(({ ocid }) => ocid !== null)).toEqual([false, true, true, true, true])
    expect(fills.map(({ itemKey }) => itemKey !== null)).toEqual([false, false, true, true, true])
    expect(fills.map(({ hunt }) => hunt)).toMatchObject([
      { sojae: 1, fragments: 0 },
      { sojae: 1, fragments: 0 },
      { sojae: 1, fragments: 0 },
      { sojae: 4, fragments: 0 },
      { sojae: 4, fragments: DEMO_FRAGMENTS },
    ])
  })
})
