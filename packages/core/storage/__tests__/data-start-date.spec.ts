/// <reference types="node" />
/**
 * 기록 시작일의 저장과, 시작일을 옮길 수 있는 끝을 정하는 가장 이른 손입력. 손입력은 가계부 기록 · 드롭 · 직접 완료이고, 넥슨에서 받은
 * 자동 처치는 세지 않는다.
 */
import { NO_WORLD, replaceBossDropRecords } from '../boss-drops'
import { type BossProfitRecord, setBossProfitDefeatedOn, upsertBossProfitRecord } from '../boss-profit'
import { getDataStartDate, getEarliestHandEntries, setDataStartDate } from '../data-start-date'
import { insertIncomeRecord, type IncomeRecord } from '../income'
import { __resetStoragePortsForTest, setSqlitePort } from '../ports'
import { applyPulledPreferenceRecords } from '../server-sync-pull-preferences'
import { closeBossProfitDb, getBossProfitDb } from '../sqlite/db'
import { createRealSqlite, type RealSqlite } from '../sqlite/__tests__/node-sqlite-port'
import { installFakePreferences, type FakePreferences } from './fake-preferences'

let real: RealSqlite
let prefs: FakePreferences

beforeEach(async () => {
  real = createRealSqlite()
  setSqlitePort(real.port)
  prefs = installFakePreferences()
  await getBossProfitDb()
})

afterEach(async () => {
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

function queue(): string[] {
  return real.inspect((file) =>
    (file.prepare('SELECT record_id FROM server_sync_queue ORDER BY rowid').all() as { record_id: string }[]).map((row) => row.record_id),
  )
}

const AT = '2026-12-01T00:00:00.000Z'

function bossRecord(over: Partial<BossProfitRecord>): BossProfitRecord {
  return {
    ocid: 'ocid-1',
    bossKey: 'chosen_seren',
    boss: '선택받은 세렌',
    difficulty: 'hard',
    cycle: 'weekly',
    periodKey: '2026-12-10',
    partySize: 1,
    priceMeso: 1_000_000,
    payoutMeso: 1_000_000,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    recordedAt: AT,
    world: '엘리시움',
    worldKey: 'elysium',
    ...over,
  }
}

function income(earnedOn: string): IncomeRecord {
  return {
    id: '7a2c0e2c-0000-4000-8000-000000000001',
    ocid: 'ocid-1',
    earnedOn,
    category: 'item_sale',
    item: '앱솔 무기',
    itemKey: null,
    mesoAmount: 4_750_000_000,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: 'equipment',
    saleFeePercent: 5,
    saleFeeMeso: 250_000_000,
    saleFeeAuto: true,
    hunt: null,
    recordedAt: AT,
  }
}

/** 처치 기록을 쓰고 잡은 날을 적는다. 쓰기는 잡은 날 칸을 적지 않아 처치 날짜 찾기처럼 따로 적는다. */
async function defeat(over: Partial<BossProfitRecord>, defeatedOn: string | null): Promise<void> {
  const record = bossRecord(over)
  await upsertBossProfitRecord(record)
  if (defeatedOn !== null) await setBossProfitDefeatedOn(record, defeatedOn)
}

async function dropOn(periodKey: string, bossKey = 'chosen_seren', difficulty = 'hard'): Promise<void> {
  await replaceBossDropRecords('ocid-1', bossKey, difficulty, periodKey, [
    { dropRecordId: null, category: 'fixed', itemKey: 'black_boss_ring_box', itemName: '', quantity: 1 },
  ], AT, NO_WORLD)
}

describe('저장', () => {
  it('날짜 꼴이 아닌 값은 없는 값으로 읽는다', async () => {
    await prefs.set('dataStartDate', '어제')

    expect(await getDataStartDate()).toBeNull()
  })

  // 다른 기기와 웹이 같은 날짜를 쓰게 서버 설정 칸으로 올린다. 같은 값을 다시 적으면 올리지 않는다.
  it('바꾸면 서버로 보낼 설정 칸을 대기 표에 넣는다', async () => {
    await setDataStartDate('2026-11-24')
    await setDataStartDate('2026-11-24')

    expect(await getDataStartDate()).toBe('2026-11-24')
    expect(queue()).toEqual(['accountSettings:dataStartDate'])
  })

  it('서버에서 받은 값을 기기 키에 적는다', async () => {
    await applyPulledPreferenceRecords([{ table: 'accountSettings', values: { dataStartDate: '2026-10-02' } }])

    expect(await getDataStartDate()).toBe('2026-10-02')
  })
})

describe('가장 이른 손입력', () => {
  it('아무것도 적지 않았으면 둘 다 없다', async () => {
    expect(await getEarliestHandEntries()).toEqual({ cashbookDateKey: null, bossDateKey: null })
  })

  it('가계부 기록은 그 기록의 날이다', async () => {
    await insertIncomeRecord(income('2026-11-24'))

    expect((await getEarliestHandEntries()).cashbookDateKey).toBe('2026-11-24')
  })

  // 넥슨에서 받은 기록은 숨겨도 꼬이는 것이 없어 끝을 막지 않는다.
  it('드롭이 없는 자동 처치는 세지 않는다', async () => {
    await defeat({}, '2026-12-11')

    expect((await getEarliestHandEntries()).bossDateKey).toBeNull()
  })

  it('드롭은 짝인 처치의 잡은 날이고, 잡은 날을 모르면 그 기간의 첫날이다', async () => {
    await defeat({}, '2026-12-12')
    await dropOn('2026-12-10')
    expect((await getEarliestHandEntries()).bossDateKey).toBe('2026-12-12')

    // 월간 보스를 잡은 날을 모르면 그 달 1일로 센다.
    await defeat({ bossKey: 'black_mage', difficulty: 'extreme', cycle: 'monthly', periodKey: '2026-11' }, null)
    await dropOn('2026-11', 'black_mage', 'extreme')
    expect((await getEarliestHandEntries()).bossDateKey).toBe('2026-11-01')
  })

  it('직접 완료는 그 기록의 잡은 날이다', async () => {
    await defeat({ periodKey: '2026-12-03', source: 'manual' }, '2026-12-05')

    expect((await getEarliestHandEntries()).bossDateKey).toBe('2026-12-05')
  })
})
