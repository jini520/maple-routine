/// <reference types="node" />
/**
 * 가계부 기록 표를 진짜 SQLite 로 태운다. 가계부 손입력 두 표(`spend_records` · `income_records`)를 기록 표로 옮기는 버전 15 와
 * 그 뒤 이관, 그리고 1.0.15 기기 변환 뒤의 표를 쓰는 어댑터를 본다.
 *
 * 버전 15 는 옛 행을 심고 버전 14 로 되돌린 뒤 다시 열어, 기기 변환까지 돌려 저장 함수로 되읽은 기록을 옛 값과 견준다. 손입력은
 * 되살릴 API 가 없어 한 건이라도 잃으면 끝이다.
 */
import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

import { itemTargetIdOf } from '../../../lib/cashbook/entry-ids'
import { findWorld } from '../../../lib/world/worlds'
import { saveCharacterProfile } from '../../character-profiles'
import { getIncomeRecordsBetween, updateIncomeRecord, type IncomeRecord } from '../../income'
import { __resetStoragePortsForTest, setSqlitePort } from '../../ports'
import { deleteSpendRecord, getSpendRecordsBetween, insertSpendRecord, updateSpendRecord, type SpendRecord } from '../../spend'
import { closeBossProfitDb, getBossProfitDb } from '../db'
import { runDeviceConversion } from '../device-conversion'
import { __setMigrationCeilingForTest, DB_VERSION } from '../migrations'
import { createRealSqlite, type RealSqlite } from './node-sqlite-port'

let real: RealSqlite

beforeEach(() => {
  real = createRealSqlite()
  setSqlitePort(real.port)
})

afterEach(async () => {
  __setMigrationCeilingForTest(null)
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

type Row = Record<string, unknown>

function all(sql: string): Row[] {
  return real.inspect((db) => db.prepare(sql).all() as Row[])
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const AT = '2026-10-05T01:00:00.000Z'

/** 그 버전 기기를 만든다. 그 버전까지만 이관한 DB 의 옛 표에 행을 넣는다. */
async function seedVersion(version: number, seed: (db: DatabaseSync) => void): Promise<void> {
  __setMigrationCeilingForTest(version)
  await getBossProfitDb()
  await closeBossProfitDb()
  real.inspect(seed)
  __setMigrationCeilingForTest(null)
}

/** 버전 14 기기를 만든다. */
function seedVersion14(seed: (db: DatabaseSync) => void): Promise<void> {
  return seedVersion(14, seed)
}

/**
 * 이관을 다 돈 DB 에 기기 변환까지 돌린다. 저장 함수는 변환한 표를 읽는다. 주인을 모르는 옛 기록은 대표 캐릭터 `ocid-1` 과 그
 * 메이플 ID 에 붙는다.
 */
async function convertAfterMigrations(): Promise<void> {
  const db = await getBossProfitDb()
  await db.run(`INSERT INTO character_accounts (ocid, name, account_id, nexon_account_id, first_seen_date, last_seen_date)
                VALUES ('ocid-1', '대표', 'maple-1', 'account-1', '2026-01-01', '2026-11-01')`)
  await runDeviceConversion(db, { backup: false, context: { representativeOcid: 'ocid-1' } })
}

const SPEND_COLUMNS =
  'id, ocid, spent_on, category, category_key, item, item_key, form_item_keys, item_kind_key, quantity, level_from, level_to, meso_amount, tariff_meso, point_amount, point_per_100m_meso, cash_amount, memo, recorded_at'
const INCOME_COLUMNS =
  'id, ocid, earned_on, category, category_key, item, item_key, meso_amount, sale_fee_percent, sale_fee_meso, sale_fee_auto, point_amount, point_per_100m_meso, cash_amount, quantity, item_kind_key, hunt_character_level, hunt_missed_mobs, hunt_boosts, hunt_sojae, hunt_fragments, hunt_fragment_price, hunt_meso_rate, hunt_typed_meso, hunt_union_tier, memo, recorded_at'

function seedDevice(db: DatabaseSync): void {
  db.exec(`INSERT INTO spend_records (${SPEND_COLUMNS}) VALUES
    ('mg1abc-x1', NULL, '2026-10-01', '버프', 'buff', '세이람의 영약', 'seiram_elixir', NULL, NULL, 2, NULL, NULL, 4000000, NULL, NULL, NULL, NULL, '메모', '2026-10-01T01:00:00.000Z'),
    ('mg1abc-x2', 'ocid-1', '2026-10-01', '컨텐츠', 'content', '하이마운틴 EXP 1단계, 솔 2단계', NULL, '{"exp":"high_mountain_1","sol_erda":"high_mountain_2"}', NULL, 1, NULL, NULL, NULL, NULL, 37501, 1180, NULL, NULL, '2026-10-01T02:00:00.000Z'),
    ('mg1abc-x3', 'ocid-1', '2026-10-02', '심볼 강화', 'symbol', '세르니움', 'cernium', NULL, NULL, NULL, 7, 10, 90000000, NULL, NULL, NULL, NULL, NULL, '2026-10-02T00:00:00.000Z'),
    ('mg1abc-x4', NULL, '2026-10-02', '아이템 구매', 'item_purchase', '앱솔랩스 아처슈즈', NULL, NULL, 'equipment', NULL, NULL, NULL, 1100000000, 100000000, NULL, NULL, NULL, NULL, '2026-10-02T01:00:00.000Z'),
    ('mg1abc-x5', NULL, '2026-10-03', '없어진 분류', NULL, '옛 지출', NULL, NULL, NULL, NULL, NULL, NULL, 500, NULL, NULL, NULL, NULL, NULL, '2026-10-03T00:00:00.000Z')`)
  db.exec(`INSERT INTO income_records (${INCOME_COLUMNS}) VALUES
    ('mg1abc-y1', 'ocid-1', '2026-10-01', '사냥', 'hunting', '밤의 길 3', 'tallahart_road_of_night_3', 900000000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 285, 2, 'potion', 8, 30, NULL, 120, NULL, 2, NULL, '2026-10-01T03:00:00.000Z'),
    ('mg1abc-y2', 'ocid-1', '2026-10-02', '사냥', 'hunting', NULL, NULL, 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 12, 0, NULL, 0, NULL, NULL, '2026-10-02T03:00:00.000Z'),
    ('mg1abc-y3', 'ocid-1', '2026-10-03', '아이템 판매', 'item_sale', '루즈 컨트롤 머신 마크', NULL, 950000000, 5, 50000000, 1, NULL, NULL, NULL, 10, 'consumable', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '판매', '2026-10-03T03:00:00.000Z'),
    ('mg1abc-y4', NULL, '2026-10-03', '솔 에르다 조각', 'sol_erda_fragment', NULL, NULL, 400000000, NULL, NULL, NULL, NULL, NULL, NULL, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-10-03T04:00:00.000Z')`)
}

describe('버전 15: 가계부 손입력 두 표를 기록 표 셋으로 옮긴다', () => {
  it('새 DB 는 옮길 것 없이 마지막 버전으로 선다', async () => {
    await getBossProfitDb()

    expect(real.inspect((db) => (db.prepare('PRAGMA user_version').get() as Row).user_version)).toBe(DB_VERSION)
    expect(all('SELECT count(*) AS n FROM cashbook_entries')).toEqual([{ n: 0 }])
  })

  it('한 건도 안 잃고 값이 그대로다. id 는 새 uuid 이고 저장 시각이 차례를 지킨다', async () => {
    await seedVersion14(seedDevice)
    await convertAfterMigrations()

    const spend = await getSpendRecordsBetween('2026-10-01', '2026-10-31')
    const income = await getIncomeRecordsBetween('2026-10-01', '2026-10-31')

    expect(spend.every((record) => UUID.test(record.id))).toBe(true)
    expect(income.every((record) => UUID.test(record.id))).toBe(true)
    const withoutId = <T extends { id: string }>(records: T[]) =>
      records.map((record) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'id')))
    expect(withoutId(spend)).toEqual([
      // key 가 있는 기록은 이름을 안 옮긴다. 화면은 key 로 이름을 찾는다.
      expect.objectContaining({ recordedAt: '2026-10-01T01:00:00.000Z', category: 'buff', item: null, itemKey: 'seiram_elixir', quantity: 2, mesoAmount: 4_000_000 }),
      expect.objectContaining({
        ocid: 'ocid-1',
        category: 'content',
        item: null,
        itemKey: null,
        formItemKeys: { exp: 'high_mountain_1', sol_erda: 'high_mountain_2' },
        pointAmount: 37_501,
        pointPer100mMeso: 1_180,
      }),
      expect.objectContaining({ category: 'symbol', itemKey: 'cernium', levelFrom: 7, levelTo: 10, mesoAmount: 90_000_000 }),
      expect.objectContaining({ category: 'item_purchase', item: '앱솔랩스 아처슈즈', itemKind: 'equipment', mesoAmount: 1_100_000_000, tariffMeso: 100_000_000 }),
      // 버전 2 가 key 를 못 찾은 분류는 기타로 옮긴다. 버리면 그 지출이 사라진다.
      expect.objectContaining({ category: 'etc', item: '옛 지출', mesoAmount: 500 }),
    ])
    expect(withoutId(income)).toEqual([
      expect.objectContaining({
        category: 'hunting',
        item: null,
        itemKey: 'tallahart_road_of_night_3',
        mesoAmount: 900_000_000,
        quantity: null,
        hunt: {
          mode: 'calculator',
          characterLevel: 285,
          missedMobs: 2,
          boosts: ['potion'],
          sojae: 8,
          fragments: 30,
          fragmentPrice: null,
          mesoRate: 120,
          unionTier: 2,
        },
      }),
      expect.objectContaining({ category: 'hunting', mesoAmount: 0, hunt: { mode: 'manual', typedMeso: 0, sojae: 1, fragments: 12, fragmentPrice: 0 } }),
      expect.objectContaining({
        category: 'item_sale',
        item: '루즈 컨트롤 머신 마크',
        itemKind: 'consumable',
        quantity: 10,
        saleFeePercent: 5,
        saleFeeMeso: 50_000_000,
        saleFeeAuto: true,
      }),
      expect.objectContaining({ category: 'sol_erda_fragment', quantity: 20, mesoAmount: 400_000_000, hunt: null }),
    ])
  })

  it('에픽던전 형태 둘은 품목 둘로 나뉘고 금액은 단계 단가대로 나뉜다', async () => {
    await seedVersion14(seedDevice)
    await getBossProfitDb()

    expect(
      all(`SELECT i.form_key, i.amount_point FROM cashbook_entry_items i JOIN cashbook_entries e ON e.id = i.entry_id
           WHERE e.category_key = 'content' ORDER BY i.sort_order`),
    ).toEqual([
      { form_key: 'exp', amount_point: 7_501 },
      { form_key: 'sol_erda', amount_point: 30_000 },
    ])
  })

  it('이관은 한 번만 돈다', async () => {
    await seedVersion14(seedDevice)
    await getBossProfitDb()
    await closeBossProfitDb()
    await getBossProfitDb()

    expect(all('SELECT count(*) AS n FROM cashbook_entries')).toEqual([{ n: 9 }])
  })

  /** 이관 전 사본의 경로. DB 파일 옆에 버전 이름을 붙여 둔다. */
  function backupPath(): string {
    const main = real.inspect((db) => (db.prepare('PRAGMA database_list').all() as Row[]).find((row) => row.name === 'main'))
    return String(main!.file).replace(/\.db$/, '-before-v15.db')
  }

  // 손입력은 되살릴 API 가 없다. 옮기다 무엇이 틀려도 옮기기 전 DB 를 통째로 되돌릴 수 있어야 한다.
  it('옮기기 전 DB 를 파일째 사본으로 남긴다. 새 DB 는 사본이 없다', async () => {
    __setMigrationCeilingForTest(14)
    await getBossProfitDb()
    expect(existsSync(backupPath())).toBe(false)
    await closeBossProfitDb()
    real.inspect(seedDevice)
    __setMigrationCeilingForTest(null)

    await getBossProfitDb()

    const backup = new DatabaseSync(backupPath(), { readOnly: true })
    try {
      expect((backup.prepare('PRAGMA user_version').get() as Row).user_version).toBe(14)
      expect(backup.prepare('SELECT count(*) AS n FROM spend_records').get()).toEqual({ n: 5 })
      expect(backup.prepare('SELECT count(*) AS n FROM cashbook_entries').get()).toEqual({ n: 0 })
    } finally {
      backup.close()
    }
  })

  // 한 번 실패한 기기가 다음 부팅에 다시 옮길 때 사본이 반쯤 옮긴 DB 로 바뀌면 안 된다.
  it('옮기다 실패하면 버전 14 와 옛 표 그대로 되돌아가고, 다시 열어도 처음 사본을 덮지 않는다', async () => {
    await seedVersion14((db) => {
      seedDevice(db)
      db.exec(`UPDATE spend_records SET form_item_keys = '{깨진' WHERE id = 'mg1abc-x2'`)
    })

    await expect(getBossProfitDb()).rejects.toThrow()
    await expect(getBossProfitDb()).rejects.toThrow()

    expect(real.inspect((db) => (db.prepare('PRAGMA user_version').get() as Row).user_version)).toBe(14)
    expect(all('SELECT count(*) AS n FROM cashbook_entries')).toEqual([{ n: 0 }])
    expect(all('SELECT count(*) AS n FROM spend_records')).toEqual([{ n: 5 }])
    const backup = new DatabaseSync(backupPath(), { readOnly: true })
    try {
      expect(backup.prepare(`SELECT form_item_keys FROM spend_records WHERE id = 'mg1abc-x2'`).get()).toEqual({
        form_item_keys: '{깨진',
      })
    } finally {
      backup.close()
    }
  })
})

// 리프로 기록을 새 ocid 로 옮겨도 기록은 그때의 월드에 남아야 한다. 그래서 적을 때의 월드를 기록이 든다.
describe('가계부 기록의 월드', () => {
  const 버프: SpendRecord = {
    id: '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a',
    ocid: 'ocid-1',
    spentOn: '2026-10-05',
    category: 'buff',
    item: null,
    itemKey: 'seiram_elixir',
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: 1,
    mesoAmount: 4_000_000,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-10-05T01:00:00.000Z',
  }
  const 메이플ID기록: SpendRecord = {
    ...버프,
    id: '3e4f5a6b-7c8d-4e9f-8a1b-2c3d4e5f6a7b',
    ocid: null,
    accountId: 'acc-1',
    category: 'etc',
    item: '패스',
    itemKey: null,
  }

  async function saveWorld(ocid: string, world: string, worldKey: string): Promise<void> {
    await saveCharacterProfile({ ocid, name: ocid, imageUrl: '', world, worldKey, level: 285, jobClass: '레테', updatedAt: '2026-10-01T00:00:00.000Z' })
  }

  function worldOf(id: string): unknown {
    return all(`SELECT world_id FROM cashbook_entries WHERE id = '${id}'`)[0]?.world_id
  }

  const worldIdOf = (key: string) => findWorld(key)!.id

  it('캐릭터 기록은 적을 때 그 캐릭터의 프로필 월드를 채우고, 메이플 ID 기록은 비운다', async () => {
    await saveWorld('ocid-1', '엘리시움', 'elysium')

    await insertSpendRecord(버프)
    await insertSpendRecord(메이플ID기록)

    expect(worldOf(버프.id)).toBe(worldIdOf('elysium'))
    expect(worldOf(메이플ID기록.id)).toBeNull()
  })

  // 옮긴 기록을 고칠 때 새 ocid 의 월드로 덮으면 리프 전 기록이 새 월드로 옮겨 간다.
  it('고칠 때는 캐릭터를 바꿨을 때만 그 캐릭터의 월드로 다시 채운다', async () => {
    await saveWorld('ocid-1', '챌린저스2', 'challengers_2')
    await saveWorld('ocid-2', '엘리시움', 'elysium')
    await saveWorld('ocid-3', '스카니아', 'scania')
    await insertSpendRecord(버프)
    real.inspect((db) => db.exec(`UPDATE cashbook_entries SET ocid = 'ocid-2' WHERE id = '${버프.id}'`))

    await updateSpendRecord({ ...버프, ocid: 'ocid-2', mesoAmount: 5_000_000 })
    expect(worldOf(버프.id)).toBe(worldIdOf('challengers_2'))

    await updateSpendRecord({ ...버프, ocid: 'ocid-3' })
    expect(worldOf(버프.id)).toBe(worldIdOf('scania'))
  })

  it('버전 19 는 이미 있는 캐릭터 기록의 월드를 그 캐릭터의 프로필 월드로 채운다', async () => {
    await seedVersion(18, (db) => {
      db.exec(`INSERT INTO character_profiles (ocid, name, image_url, world, world_key, level, updated_at)
               VALUES ('ocid-1', 'ocid-1', '', '엘리시움', 'elysium', 285, '2026-10-01T00:00:00.000Z')`)
      db.exec(`INSERT INTO cashbook_entries (id, ocid, account_id, entry_type, category_key, entry_date, created_at, updated_at)
               VALUES ('${버프.id}', 'ocid-1', NULL, 'spend', 'buff', '2026-10-05', '${AT}', '${AT}'),
                      ('${메이플ID기록.id}', NULL, 'acc-1', 'spend', 'etc', '2026-10-05', '${AT}', '${AT}')`)
    })

    await getBossProfitDb()

    expect(all('SELECT id, world_key FROM cashbook_entries ORDER BY id')).toEqual([
      { id: 버프.id, world_key: 'elysium' },
      { id: 메이플ID기록.id, world_key: null },
    ])
  })
})

describe('메포 지출의 메소마켓 수수료율', () => {
  const 메포지출: SpendRecord = {
    id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
    ocid: 'ocid-1',
    spentOn: '2026-10-05',
    category: 'content',
    item: null,
    itemKey: null,
    formItemKeys: { exp: 'high_mountain_1', sol_erda: 'high_mountain_2' },
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: 1,
    mesoAmount: null,
    tariffMeso: null,
    pointAmount: 37_500,
    pointPer100mMeso: 1_180,
    mesoMarketFeePercent: 2,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-10-05T01:00:00.000Z',
  }
  const 메소지출: SpendRecord = {
    ...메포지출,
    id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
    formItemKeys: null,
    itemKey: 'seiram_elixir',
    category: 'buff',
    mesoAmount: 4_000_000,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
  }
  const 메포수입: IncomeRecord = {
    id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
    ocid: 'ocid-1',
    earnedOn: '2026-10-05',
    category: 'etc',
    item: '이벤트 보상',
    itemKey: null,
    mesoAmount: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    pointAmount: 30_000,
    pointPer100mMeso: 1_180,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    hunt: null,
    recordedAt: '2026-10-05T02:00:00.000Z',
  }

  function feesOf(entryId: string): unknown[] {
    return all(`SELECT meso_market_fee_percent FROM cashbook_entry_items WHERE entry_id = '${entryId}' ORDER BY rowid`).map(
      (row) => row.meso_market_fee_percent,
    )
  }

  // 에픽던전 형태 둘은 품목 둘로 나뉜다. 두 품목 모두 같은 요율이어야 되읽은 기록이 그 요율이다.
  it('적은 요율을 형태마다 품목에 저장하고 그대로 되읽는다', async () => {
    await insertSpendRecord(메포지출)

    expect(feesOf(메포지출.id)).toEqual([2, 2])
    const [read] = await getSpendRecordsBetween('2026-10-05', '2026-10-05')
    expect(read?.mesoMarketFeePercent).toBe(2)
  })

  it('버전 20 은 메포 지출 품목에만 요율 1 을 채우고, 메소 지출과 메포 수입은 비워 둔다', async () => {
    await seedVersion(19, (db) => {
      db.exec(`INSERT INTO cashbook_entries (id, ocid, entry_type, category_key, entry_date, created_at, updated_at)
               VALUES ('${메포지출.id}', 'ocid-1', 'spend', 'content', '2026-10-05', '${AT}', '${AT}'),
                      ('${메소지출.id}', 'ocid-1', 'spend', 'buff', '2026-10-05', '${AT}', '${AT}'),
                      ('${메포수입.id}', 'ocid-1', 'income', 'etc', '2026-10-05', '${AT}', '${AT}')`)
      db.exec(`INSERT INTO cashbook_entry_items (id, entry_id, sort_order, item_key, amount_meso, amount_point)
               VALUES ('i1', '${메포지출.id}', 0, 'high_mountain_1', NULL, 7501),
                      ('i2', '${메포지출.id}', 1, 'high_mountain_2', NULL, 29999),
                      ('i3', '${메소지출.id}', 0, 'seiram_elixir', 4000000, NULL),
                      ('i4', '${메포수입.id}', 0, NULL, NULL, 30000)`)
    })

    await getBossProfitDb()

    expect(feesOf(메포지출.id)).toEqual([1, 1])
    expect(feesOf(메소지출.id)).toEqual([null])
    expect(feesOf(메포수입.id)).toEqual([null])
  })
})

describe('시트 입력 표: 주간 보스 수입 이전 · 메소마켓 환전 수수료', () => {
  const 기타지출: SpendRecord = {
    id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f',
    ocid: 'ocid-1',
    spentOn: '2026-11-20',
    category: 'etc',
    item: '주간 보스 수입 이전',
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: 1,
    mesoAmount: 108_000_000,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-11-20T01:00:00.000Z',
  }
  const 이전: SpendRecord = {
    ...기타지출,
    transfer: { receiverOcid: 'ocid-2', transferMeso: 3_600_000_000, feePercent: 3, feeAuto: true },
  }
  const 판매만: SpendRecord = {
    ...기타지출,
    id: '8d9e0f1a-2b3c-4d4e-9f5a-6b7c8d9e0f1a',
    ocid: null,
    accountId: 'maple-1',
    item: '메소마켓 환전 수수료',
    mesoAmount: 4_962_193,
    exchange: { soldMeso: 500_000_000, sellPointPer100mMeso: 2_116, boughtMeso: null, buyPointPer100mMeso: null, mesoMarketFeePercent: 1 },
  }

  function countOf(table: string, entryId: string): number {
    return Number(all(`SELECT COUNT(*) AS n FROM ${table} WHERE entry_id = '${entryId}'`)[0]?.n)
  }

  it('주간 보스 수입 이전의 시트 입력을 쓰고 그대로 되읽는다', async () => {
    await insertSpendRecord(이전)

    const [read] = await getSpendRecordsBetween('2026-11-20', '2026-11-20')
    expect(read).toMatchObject({ category: 'etc', mesoAmount: 108_000_000, transfer: 이전.transfer })
    expect(read?.exchange).toBeUndefined()
  })

  it('판매만 적은 환전은 구매 칸을 비워 두고, 구매를 더해 고치면 시트 입력을 갈아 끼운다', async () => {
    await insertSpendRecord(판매만)
    const [first] = await getSpendRecordsBetween('2026-11-20', '2026-11-20')
    expect(first?.exchange).toEqual(판매만.exchange)

    const 구매더함 = {
      ...판매만,
      mesoAmount: 20_841_210,
      exchange: { ...판매만.exchange!, boughtMeso: 400_000_000, buyPointPer100mMeso: 2_200 },
    }
    await updateSpendRecord(구매더함)

    const [read] = await getSpendRecordsBetween('2026-11-20', '2026-11-20')
    expect(read).toMatchObject({ id: 판매만.id, recordedAt: 판매만.recordedAt, exchange: 구매더함.exchange })
    expect(countOf('cashbook_entry_exchange_inputs', 판매만.id)).toBe(1)
  })

  it('기록을 지우면 시트 입력도 함께 지워진다', async () => {
    await insertSpendRecord(이전)
    await insertSpendRecord(판매만)

    await deleteSpendRecord(이전.id)
    await deleteSpendRecord(판매만.id)

    expect(countOf('cashbook_entry_transfer_inputs', 이전.id)).toBe(0)
    expect(countOf('cashbook_entry_exchange_inputs', 판매만.id)).toBe(0)
  })

  // 고쳐서 금액의 부호가 바뀌면 같은 기록이 지출과 수입 사이를 옮긴다. id 와 적은 시각은 그대로다.
  it('지출로 적은 환전을 수입으로 고치면 같은 id 로 수입이 된다', async () => {
    await insertSpendRecord(판매만)
    const 수입: IncomeRecord = {
      id: 판매만.id,
      ocid: null,
      accountId: 'maple-1',
      earnedOn: 판매만.spentOn,
      category: 'etc',
      item: '메소마켓 환전 수수료',
      itemKey: null,
      mesoAmount: 22_448_015,
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      quantity: 1,
      itemKind: null,
      hunt: null,
      recordedAt: 판매만.recordedAt,
      exchange: { ...판매만.exchange!, boughtMeso: 500_000_000, buyPointPer100mMeso: 2_000 },
    }

    await updateIncomeRecord(수입)

    expect(await getSpendRecordsBetween('2026-11-20', '2026-11-20')).toEqual([])
    const [read] = await getIncomeRecordsBetween('2026-11-20', '2026-11-20')
    expect(read).toMatchObject({ id: 판매만.id, recordedAt: 판매만.recordedAt, mesoAmount: 22_448_015, exchange: 수입.exchange })
  })
})

// 변환한 표는 key 대신 줄 id 를 적는다. 줄 id 를 비우면 다른 물건의 기록이 되거나 기록이 사라져, 표에 없는 key 는 적지 않는다.
describe('줄 id 로 적고 key 로 되읽는다', () => {
  const 헥사: SpendRecord = {
    id: '9e0f1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b',
    ocid: 'ocid-1',
    spentOn: '2026-11-20',
    category: 'hexa_matrix',
    item: null,
    itemKey: '블리츠 실드 VI/블리츠 버스트',
    formItemKeys: null,
    itemKind: null,
    levelFrom: 1,
    levelTo: 2,
    quantity: null,
    mesoAmount: 0,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: {
      fragmentCount: 10,
      untradableFragmentCount: 10,
      fragmentPrice: null,
      activation: null,
      useStorage: false,
      storageAsSpend: false,
      storageUses: [],
    },
    recordedAt: '2026-11-20T01:00:00.000Z',
  }

  async function saveJob(jobClass: string): Promise<void> {
    await saveCharacterProfile({
      ocid: 'ocid-1', name: 'ocid-1', imageUrl: '', world: '스카니아', worldKey: 'scania', level: 285, jobClass, updatedAt: '2026-10-01T00:00:00.000Z',
    })
  }

  it('표에 없는 품목 · 분류 key 를 적으려 하면 던지고 아무것도 남기지 않는다', async () => {
    await expect(insertSpendRecord({ ...헥사, category: 'buff', itemKey: 'no_such_item', hexa: null })).rejects.toThrow('no_such_item')
    await expect(insertSpendRecord({ ...헥사, category: 'no_such_category' as SpendRecord['category'], hexa: null })).rejects.toThrow()

    expect(all('SELECT count(*) AS n FROM cashbook_entries')).toEqual([{ n: 0 }])
  })

  // 같은 이름의 코어가 직업마다 다른 줄이다. 그 캐릭터 직업의 줄을 적어야 서버에서 그 직업의 코어로 선다.
  it('헥사 코어는 그 캐릭터 직업의 줄을 적고, 직업에서 못 찾으면 이름을 적어 두 경우 모두 코어 이름으로 되읽는다', async () => {
    await saveJob('팔라딘')
    await insertSpendRecord(헥사)
    await saveJob('비숍')
    await insertSpendRecord({ ...헥사, id: '0f1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c' })

    expect(all('SELECT target_type, target_id, item_name FROM cashbook_entry_items ORDER BY rowid')).toEqual([
      {
        target_type: 'hexa_core',
        target_id: itemTargetIdOf('hexa_core', 헥사.itemKey!, { job: '팔라딘' }),
        item_name: null,
      },
      { target_type: null, target_id: null, item_name: 헥사.itemKey },
    ])
    expect((await getSpendRecordsBetween('2026-11-20', '2026-11-20')).map((record) => record.itemKey)).toEqual([
      헥사.itemKey,
      헥사.itemKey,
    ])
  })
})
