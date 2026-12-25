/// <reference types="node" />
/**
 * 튜토리얼 판정에 쓰는 기록을 진짜 SQLite 에서 읽는다. 조각 가격을 비운 사냥만 보관으로 세고, 코어를 판 것도 판 것으로 센다.
 */
import { huntCores } from '../../lib/cashbook/hunting-grounds'
import { upsertBossProfitRecord } from '../boss-profit'
import { setBossPartySetting } from '../boss-party-settings'
import { readBossPartyEvidence, readHuntLootEvidence } from '../guide-signals'
import { insertIncomeRecord, type HuntingManualDetail, type IncomeRecord } from '../income'
import { __resetStoragePortsForTest, setSqlitePort } from '../ports'
import { closeBossProfitDb } from '../sqlite/db'
import { createRealSqlite, type RealSqlite } from '../sqlite/__tests__/node-sqlite-port'

let real: RealSqlite

beforeEach(() => {
  real = createRealSqlite()
  setSqlitePort(real.port)
})

afterEach(async () => {
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

const AT = '2026-10-03T00:00:00.000Z'
const SOLO = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }

async function clear(over: { difficulty?: string; periodKey?: string; partySize?: number }): Promise<void> {
  await upsertBossProfitRecord({
    ocid: 'ocid-1',
    bossKey: 'lucid',
    boss: '루시드',
    difficulty: 'hard',
    cycle: 'weekly',
    periodKey: '2026-10-01',
    partySize: 1,
    priceMeso: 1_000_000,
    payoutMeso: 1_000_000,
    recordedAt: AT,
    world: null,
    worldKey: null,
    ...SOLO,
    ...over,
  })
}

describe('readBossPartyEvidence', () => {
  it('1인으로 정한 줄은 파티가 아니고, 비율로 정한 줄은 인원과 관계없이 파티다', async () => {
    const setting = { ocid: 'ocid-1', bossKey: 'lucid', updatedAt: AT, ...SOLO }
    await setBossPartySetting({ ...setting, difficulty: 'normal', partySize: 1 })
    await setBossPartySetting({ ...setting, difficulty: 'hard', partySize: 2, crystalMyShare: 40_000, crystalSharesTotal: 100_000 })

    const { settings } = await readBossPartyEvidence('2026-10-01')

    expect(settings.map((row) => [row.difficulty, row.isParty]).sort()).toEqual([
      ['hard', true],
      ['normal', false],
    ])
  })

  it('시작 주 앞의 기록은 읽지 않는다', async () => {
    await clear({ periodKey: '2026-09-24', partySize: 2 })
    await clear({ periodKey: '2026-10-01', partySize: 3 })

    const { entries } = await readBossPartyEvidence('2026-10-01')

    expect(entries).toEqual([
      { ocid: 'ocid-1', bossKey: 'lucid', difficulty: 'hard', periodKey: '2026-10-01', isParty: true, isCleared: true },
    ])
  })
})

let next = 0

async function income(category: IncomeRecord['category'], over: Partial<IncomeRecord> = {}): Promise<void> {
  next += 1
  await insertIncomeRecord({
    id: `7a2c0e2c-0000-4000-8000-${String(next).padStart(12, '0')}`,
    ocid: 'ocid-1',
    earnedOn: '2026-10-02',
    category,
    item: null,
    itemKey: null,
    mesoAmount: 100,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
    recordedAt: AT,
    ...over,
  })
}

const manual: HuntingManualDetail = { mode: 'manual', typedMeso: 100, sojae: 1, fragments: 0, fragmentPrice: null }

describe('readHuntLootEvidence', () => {
  it('기록이 없으면 셋 다 거짓이다', async () => {
    expect(await readHuntLootEvidence()).toEqual({ hasHunt: false, hasStored: false, hasSold: false })
  })

  it('조각 가격을 적은 사냥은 보관이 아니다', async () => {
    await income('hunting', { hunt: { ...manual, fragments: 10, fragmentPrice: 5 } })

    expect(await readHuntLootEvidence()).toEqual({ hasHunt: true, hasStored: false, hasSold: false })
  })

  it('가격을 비운 조각과 코어는 보관이고, 조각이나 코어를 팔면 판 것이다', async () => {
    const [core] = huntCores()
    await income('hunting', { hunt: { ...manual, cores: [{ itemId: core!.itemId, quantity: 2, price: null }] } })
    expect(await readHuntLootEvidence()).toEqual({ hasHunt: true, hasStored: true, hasSold: false })

    await income('hunt_loot_sale', { itemKey: core!.key, quantity: 1 })
    expect(await readHuntLootEvidence()).toEqual({ hasHunt: true, hasStored: true, hasSold: true })
  })
})
