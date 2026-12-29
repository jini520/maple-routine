/// <reference types="node" />
/**
 * 드롭 · 파티 인원 · 직접 완료의 저장이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { SAVE_ROUTES } from '../../manual-save/routes'
import { cancelManualCompletion, saveManualCompletion, type ManualCompletionInput } from '../../manual-completion/record'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { getAllBossDropRecords, NO_WORLD, replaceBossDropRecords } from '../../../storage/boss-drops'
import { getBossPartyPeriodOverrides } from '../../../storage/boss-party-period-overrides'
import { getBossProfitRecords, upsertBossProfitRecord } from '../../../storage/boss-profit'
import { excludeDropPriceOf, loadDropPriceEntry, saveDropPriceOf, useDropPriceStore } from '../drop-price-store'
import type { PeriodSnapshot } from '../period-snapshot'
import type { BossProfitRow } from '../rows'
import { useBossProfitStore } from '../store'

jest.mock('../../app-review/request', () => ({ countCoreSave: jest.fn() }))
jest.mock('../../usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('../../maple-id/owners', () => ({ loadMapleIdOwners: jest.fn(async () => ({ ofOcid: { o: 'maple-a' }, order: ['maple-a'] })) }))

const save = installSaveHarness()

const WEEK = '2026-10-01'
const AT = '2026-10-03T00:00:00.000Z'
const NOW = new Date('2026-10-05T00:00:00.000Z')
const SHARES = { myShare: null, sharesTotal: null, splitFeePercent: null }
const KEY = { ocid: 'o', bossKey: 'lucid', difficulty: 'hard', cycle: 'weekly', periodKey: WEEK } as const

function row(over: Partial<BossProfitRow> = {}): BossProfitRow {
  return {
    ...KEY,
    characterName: '캐릭터',
    imageUrl: null,
    world: null,
    worldKey: null,
    bossName: '루시드',
    periodLabel: '이번 주',
    priceMeso: 504_000_000,
    maxPartySize: 6,
    partySize: null,
    payoutMeso: 0,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete: false,
    defeatedOn: null,
    source: 'auto',
    ...over,
  }
}

/** 보고 있는 기간에 그 행을 세운다. 스토어의 저장은 화면이 보는 행을 쿼리 캐시에서 찾는다 */
function showRow(shown: BossProfitRow): void {
  const snapshot: PeriodSnapshot = {
    rows: [shown],
    dropsByRowKey: {},
    weeklySubtotals: [],
    periodState: 'recorded',
    periodPendingAggregation: false,
    canGoPreviousPeriod: true,
    unqueryableCards: [],
  }
  queryClient.setQueryData(queryKeys.bossProfitPeriod('weekly', WEEK), snapshot)
  useBossProfitStore.setState({ tab: 'weekly', periodKey: WEEK, followsCurrentPeriod: false, partyPlans: {} })
}

const MARK = { dropRecordId: null, category: 'equipment' as const, itemKey: 'twilight_mark', itemName: '', quantity: 1 }
const INPUT: ManualCompletionInput = {
  ocid: 'o',
  bossKey: 'lucid',
  bossName: '루시드',
  cycle: 'weekly',
  periodKey: WEEK,
  difficulty: 'hard',
  partySize: 1,
  shares: SHARES,
  defeatedOn: '2026-10-03',
  world: null,
  worldKey: null,
}

beforeEach(() => {
  queryClient.clear()
})

describe('드롭 저장', () => {
  it('드롭을 수익 건과 함께 한 요청으로 보낸다', async () => {
    showRow(row())

    await useBossProfitStore.getState().setBossDrops(KEY, [MARK])

    expect(save.sent.map((one) => one.path)).toEqual(['/item-drop/drops'])
    expect(save.sentTables()).toEqual([['bossProfitEntries', 'bossDrops']])
    expect(await getAllBossDropRecords(['o'])).toHaveLength(1)
    expect(save.queued()).toEqual([])
  })

  it('서버가 받지 않으면 수익 건도 드롭도 남지 않는다', async () => {
    showRow(row())
    save.answer(() => REFUSED)

    await expect(useBossProfitStore.getState().setBossDrops(KEY, [MARK])).rejects.toMatchObject({ kind: 'failed' })

    expect(save.committedCount('boss_profit_entries')).toBe(0)
    expect(save.committedCount('boss_drops')).toBe(0)
    expect(save.queued()).toEqual([])
  })
})

describe('드롭 가격', () => {
  async function seededDrop() {
    await replaceBossDropRecords('o', 'lucid', 'hard', WEEK, [MARK], AT, NO_WORLD)
    const [drop] = await getAllBossDropRecords(['o'])
    save.sent.length = 0
    return drop!
  }
  const EVEN = { mode: 'even' as const, partySize: 1, myShare: 1, sharesTotal: 1 }

  it('한 건의 가격과 `기록 안함` 은 저마다의 경로로 간다', async () => {
    const drop = await seededDrop()

    await saveDropPriceOf(drop, 5_000, EVEN, undefined)
    await excludeDropPriceOf(drop, SAVE_ROUTES.itemDropSkip)

    expect(save.sent.map((one) => one.path)).toEqual(['/item-drop/price', '/item-drop/skip'])
    expect((await getAllBossDropRecords(['o'])).map((one) => one.priceState)).toEqual(['excluded'])
    expect(save.queued()).toEqual([])
  })

  it('가격을 이어 넣는 화면의 저장은 이어 넣기 경로로 간다', async () => {
    const drop = await seededDrop()
    const entry = await loadDropPriceEntry(drop)
    useDropPriceStore.setState({ status: 'ready', periodKey: WEEK, groups: [{ ocid: 'o', characterName: '캐릭터', imageUrl: null, entries: [entry] }] })

    await useDropPriceStore.getState().savePrice(entry, 5_000, EVEN, undefined)

    expect(save.sent.map((one) => one.path)).toEqual(['/item-drop/price-run'])
    expect((await getAllBossDropRecords(['o'])).map((one) => one.priceMeso)).toEqual([5_000])
  })
})

describe('파티 인원 · 분배', () => {
  it('안 잡은 행은 그 기간의 값을 수익 건으로 보내고, 받은 뒤에 화면의 값이 바뀐다', async () => {
    showRow(row())

    await useBossProfitStore.getState().setRowParty(KEY, { partySize: 3, shares: SHARES })

    expect(save.sent.map((one) => one.path)).toEqual(['/boss-profit/party'])
    expect(save.sentTables()).toEqual([['bossProfitEntries']])
    expect((await getBossPartyPeriodOverrides(['o'], [WEEK])).map((one) => one.partySize)).toEqual([3])
    expect(Object.values(useBossProfitStore.getState().partyPlans).map((plan) => plan.partySize)).toEqual([3])
  })

  it('안 잡은 행의 저장을 서버가 받지 않으면 화면의 값이 그대로다', async () => {
    showRow(row())
    save.answer(() => REFUSED)

    await expect(useBossProfitStore.getState().setRowParty(KEY, { partySize: 3, shares: SHARES })).rejects.toMatchObject({ kind: 'failed' })

    expect(useBossProfitStore.getState().partyPlans).toEqual({})
    expect(save.committedCount('boss_profit_entries')).toBe(0)
  })

  it('잡은 행은 처치 기록을 고쳐 보낸다', async () => {
    await upsertBossProfitRecord({
      ...KEY,
      boss: '루시드',
      partySize: 1,
      priceMeso: 504_000_000,
      payoutMeso: 504_000_000,
      crystalMyShare: null,
      crystalSharesTotal: null,
      splitFeePercent: null,
      recordedAt: AT,
      world: null,
      worldKey: null,
      source: 'auto',
    })
    showRow(row({ isComplete: true, partySize: 1, payoutMeso: 504_000_000 }))
    save.sent.length = 0

    await useBossProfitStore.getState().setRowParty(KEY, { partySize: 2, shares: SHARES })

    expect(save.sent.map((one) => one.path)).toEqual(['/boss-profit/party'])
    expect((await getBossProfitRecords(['o'], [WEEK])).map((one) => [one.partySize, one.payoutMeso])).toEqual([[2, 252_000_000]])
    // 고치기 전의 처치가 아직 대기 중이었어도, 서버가 지금 값을 받았으니 그 대기 줄은 남지 않는다.
    expect(save.queued()).toEqual([])
  })
})

describe('직접 완료', () => {
  // 서버가 새 처치를 먼저 받으면 옛 처치와 같은 기간 · 보스의 처치라 거절한다. 한 요청 안에서도 옛 수익 건이 앞이다.
  it('난이도를 고치면 처치를 걷은 옛 수익 건을 새 처치보다 앞에 실어 한 요청으로 보낸다', async () => {
    await saveManualCompletion(INPUT, NOW)
    await replaceBossDropRecords('o', 'lucid', 'hard', WEEK, [MARK], AT, NO_WORLD)
    save.sent.length = 0

    await saveManualCompletion({ ...INPUT, difficulty: 'normal', previousDifficulty: 'hard' }, NOW)

    expect(save.sent.map((one) => one.path)).toEqual(['/boss-profit/manual-completion'])
    expect(save.sent[0]!.records.map((one) => [one.table, one.row.clearRecordedBy ?? null])).toEqual([
      ['bossProfitEntries', null],
      ['bossProfitEntries', 'manual'],
    ])
    expect((await getBossProfitRecords(['o'], [WEEK])).map((one) => one.difficulty)).toEqual(['normal'])
    // 드롭은 서버가 같은 규칙으로 새 수익 건에 옮긴다. 기기는 옮긴 것을 보내지 않는다.
    expect((await getAllBossDropRecords(['o'])).map((one) => one.difficulty)).toEqual(['normal'])
  })

  it('취소는 드롭과 처치를 한 요청으로 지운다', async () => {
    await saveManualCompletion(INPUT, NOW)
    await replaceBossDropRecords('o', 'lucid', 'hard', WEEK, [MARK], AT, NO_WORLD)
    save.sent.length = 0

    await cancelManualCompletion({ ocid: 'o', bossKey: 'lucid', difficulty: 'hard', periodKey: WEEK }, NOW)

    expect(save.sent.map((one) => one.path)).toEqual(['/boss-profit/manual-completion-cancel'])
    expect(save.sent[0]!.records.map((one) => [one.table, one.action])).toEqual([
      ['bossProfitEntries', 'delete'],
      ['bossDrops', 'delete'],
    ])
    expect(await getBossProfitRecords(['o'], [WEEK])).toEqual([])
    expect(await getAllBossDropRecords(['o'])).toEqual([])
    expect(save.queued()).toEqual([])
  })
})
