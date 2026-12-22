// 순수 규칙(`capacitor-sqlite-open.test.ts`)이 지키는 것은 "어느 파일을 여는가" 이고, 이 파일이
// 지키는 것은 **어댑터가 포트 계약을 지키는가** 다. 특히 `query` 의 반환 모양. op-sqlite 는 `rows`
// 로 주고 `db.ts`·`storage/boss-*.ts` 는 `values` 를 읽으므로, 안 감싸면 타입 에러 없이 모든 조회가
// 빈 결과가 되고 화면에는 기록이 사라진 것으로 보인다.
//
// 그래서 목으로 흉내 내는 것은 SQLite 의 동작이 아니라 **op-sqlite 가 우리에게 주는 모양**뿐이다
// (`open` 이 받는 옵션, `execute` 가 돌려주는 `{ rows }`). 상상한 DB 엔진을 검증하지 않도록
// 실제 계약 검사는 아래 **db.ts 와 맞물리는가** 가 core `storage/sqlite` 의 진짜 코드로 한다.
//
// jest 기본 플랫폼은 ios 다(`jest-expo`). data.md 가 유일하게 미검증으로 남긴 쪽, 즉 틀리면
// 데이터가 안 보이는 쪽이 검사된다. android 경로 선택은 순수 테스트가 덮는다.

// `mock` 접두사는 필수다. `jest.mock` 팩토리가 위로 끌어올려지므로 babel 이 그 접두사가 붙은
// 것만 바깥 변수 참조로 허용한다. 팩토리가 **호출되는** 시점에만 읽히도록 전부 화살표 함수 안에서
// 참조한다(팩토리 반환값에 직접 쓰면 TDZ 다).
interface MockDb {
  options: Record<string, unknown>
  statements: { statement: string; values?: unknown[] }[]
  closed: boolean
}

const mockOpened: MockDb[] = []
let mockRowsFor: (statement: string) => Record<string, unknown>[] = () => []

jest.mock('@op-engineering/op-sqlite', () => ({
  __esModule: true,
  ANDROID_DATABASE_PATH: '/data/user/0/com.mapleroutine.app/databases/',
  IOS_DOCUMENT_PATH: '/var/mobile/Containers/Data/Application/ABC/Documents',
  open: (options: Record<string, unknown>) => {
    const db: MockDb = { options, statements: [], closed: false }
    mockOpened.push(db)
    return {
      execute: async (statement: string, values?: unknown[]) => {
        db.statements.push({ statement, values })
        return { rows: mockRowsFor(statement), rowsAffected: 0 }
      },
      closeAsync: async () => {
        db.closed = true
      },
    }
  },
}))

import { IOS_DOCUMENT_PATH } from '@op-engineering/op-sqlite'
import { closeBossProfitDb, getBossProfitDb, tableNamesOf } from '@maple-routine/core/storage/sqlite/db'
import { LEGACY_TABLE_NAMES } from '@maple-routine/core/storage/sqlite/legacy-tables'
import { __resetStoragePortsForTest, setSqlitePort } from '@maple-routine/core/storage/ports'

import { rnSqlitePort } from '../rn-sqlite'

beforeEach(() => {
  mockOpened.length = 0
  mockRowsFor = () => []
})

afterEach(async () => {
  await rnSqlitePort.closeConnection('boss_profit')
})

describe('rnSqlitePort', () => {
  // 이 옵션이 곧 "Capacitor 가 남기고 간 파일을 연다" 이다.
  it('Capacitor 가 쓰던 파일을 연다 (iOS)', async () => {
    const db = await rnSqlitePort.createConnection('boss_profit', 'no-encryption', 1)
    await db.open()

    expect(mockOpened).toHaveLength(1)
    expect(mockOpened[0].options).toEqual({
      name: 'boss_profitSQLite.db',
      location: IOS_DOCUMENT_PATH,
    })
  })

  it('열려 있는 동안만 isConnection 이 참이다', async () => {
    expect(await rnSqlitePort.isConnection('boss_profit')).toBe(false)

    const db = await rnSqlitePort.createConnection('boss_profit', 'no-encryption', 1)
    await db.open()
    expect(await rnSqlitePort.isConnection('boss_profit')).toBe(true)

    await rnSqlitePort.closeConnection('boss_profit')
    expect(await rnSqlitePort.isConnection('boss_profit')).toBe(false)
    expect(mockOpened[0].closed).toBe(true)
  })

  it('조회 결과를 values 로 감싼다', async () => {
    mockRowsFor = () => [{ ocid: 'abc123', payout_meso: 1_500_000 }]
    const db = await rnSqlitePort.createConnection('boss_profit', 'no-encryption', 1)
    await db.open()

    expect(await db.query('SELECT * FROM boss_profit_records WHERE ocid = ?', ['abc123'])).toEqual(
      { values: [{ ocid: 'abc123', payout_meso: 1_500_000 }] },
    )
  })

  it('결과가 없으면 빈 values 다 (없는 것이지 조회가 안 된 것이 아니다)', async () => {
    const db = await rnSqlitePort.createConnection('boss_profit', 'no-encryption', 1)
    await db.open()

    expect(await db.query('SELECT * FROM boss_profit_records')).toEqual({ values: [] })
  })

  it('바인딩 값을 그대로 넘긴다', async () => {
    const db = await rnSqlitePort.createConnection('boss_profit', 'no-encryption', 1)
    await db.open()

    // NULL 은 '미입력'이고 0 과 다르다. 바인딩에서 뭉개지면 거짓 기록이 된다.
    await db.run('INSERT INTO boss_drop_records VALUES (?, ?, ?)', ['abc123', null, 0])

    expect(mockOpened[0].statements.at(-1)?.values).toEqual(['abc123', null, 0])
  })
})

// `db.ts` 는 이 어댑터가 들어오며 한 글자도 안 고쳤다.
// 그래서 어댑터가 계약을 지키는지는 목이 아니라 **그 진짜 코드를 돌려** 확인한다. 특히
// `ensureColumn` 은 `PRAGMA table_info` 결과를 `values` 로 읽으므로, 감싸는 모양이 어긋나면
// "컬럼이 없다"로 읽혀 매 부팅마다 ALTER 를 시도한다.
describe('db.ts 와 맞물리는가', () => {
  beforeEach(() => {
    setSqlitePort(rnSqlitePort)
  })

  afterEach(async () => {
    await closeBossProfitDb()
    __resetStoragePortsForTest()
  })

  it('옛 스키마 DB 에는 빠진 컬럼을 더한다', async () => {
    // 옛 기기에는 강화 원본 표가 아직 남아 있다.
    mockRowsFor = (statement) =>
      statement.startsWith('PRAGMA table_info')
        ? [{ name: 'ocid' }]
        : statement.includes('FROM sqlite_master')
          ? [{ present: 1 }]
          : []

    await getBossProfitDb()

    const executed = mockOpened[0].statements.map((entry) => entry.statement.trim())
    expect(executed.filter((statement) => /^ALTER TABLE \S+ ADD COLUMN/.test(statement))).toEqual([
      'ALTER TABLE boss_profit_records ADD COLUMN world TEXT',
      'ALTER TABLE boss_profit_records ADD COLUMN defeated_on TEXT',
      // 월드도 이름 대신 월드 key 를 든다.
      'ALTER TABLE boss_profit_records ADD COLUMN world_key TEXT',
      // 사용자가 직접 적은 완료를 가르는 칸.
      'ALTER TABLE boss_profit_records ADD COLUMN source TEXT',
      'ALTER TABLE boss_drop_records ADD COLUMN price_state TEXT',
      'ALTER TABLE boss_drop_records ADD COLUMN price_meso INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN price_share INTEGER',
      // 드롭 기록도 이름 대신 아이템 key 를 든다.
      'ALTER TABLE boss_drop_records ADD COLUMN item_key TEXT',
      'ALTER TABLE boss_drop_records ADD COLUMN box_origin_key TEXT',
      'ALTER TABLE spend_records ADD COLUMN form TEXT',
      // `아이템 구매`의 종류. `form` 이 겪은 그 사정이다.
      'ALTER TABLE spend_records ADD COLUMN item_kind TEXT',
      // 수입 테이블도 수수료 칸 없이 만들어진 기기가 있다.
      'ALTER TABLE income_records ADD COLUMN sale_fee_percent INTEGER',
      'ALTER TABLE income_records ADD COLUMN sale_fee_meso INTEGER',
      // 수입에도 통화가 있다. 지출과 **같은 칸 이름**이다.
      'ALTER TABLE income_records ADD COLUMN point_amount INTEGER',
      'ALTER TABLE income_records ADD COLUMN point_per_100m_meso INTEGER',
      'ALTER TABLE income_records ADD COLUMN cash_amount INTEGER',
      'ALTER TABLE income_records ADD COLUMN quantity INTEGER',
      // 사냥 계산 입력 일곱(+).
      'ALTER TABLE income_records ADD COLUMN hunt_character_level INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_missed_mobs INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_boosts TEXT',
      'ALTER TABLE income_records ADD COLUMN hunt_sojae INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_fragments INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_fragment_price INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_meso_rate INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_typed_meso INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_fragments_deferred INTEGER',
      'ALTER TABLE income_records ADD COLUMN hunt_union_tier INTEGER',
      'ALTER TABLE spend_records ADD COLUMN category_key TEXT',
      'ALTER TABLE spend_records ADD COLUMN item_key TEXT',
      'ALTER TABLE spend_records ADD COLUMN form_item_keys TEXT',
      'ALTER TABLE spend_records ADD COLUMN item_kind_key TEXT',
      'ALTER TABLE spend_records ADD COLUMN level_from INTEGER',
      'ALTER TABLE spend_records ADD COLUMN level_to INTEGER',
      'ALTER TABLE income_records ADD COLUMN category_key TEXT',
      'ALTER TABLE income_records ADD COLUMN item_key TEXT',
      'ALTER TABLE income_records ADD COLUMN sale_fee_auto INTEGER',
      'ALTER TABLE income_records ADD COLUMN item_kind_key TEXT',
      'ALTER TABLE boss_party_settings ADD COLUMN crystal_my_share INTEGER',
      'ALTER TABLE boss_party_settings ADD COLUMN crystal_shares_total INTEGER',
      'ALTER TABLE boss_party_settings ADD COLUMN split_fee_percent INTEGER',
      'ALTER TABLE boss_profit_records ADD COLUMN crystal_my_share INTEGER',
      'ALTER TABLE boss_profit_records ADD COLUMN crystal_shares_total INTEGER',
      'ALTER TABLE boss_profit_records ADD COLUMN split_fee_percent INTEGER',
      'ALTER TABLE boss_party_settings ADD COLUMN split_fee_auto INTEGER',
      'ALTER TABLE boss_profit_records ADD COLUMN split_fee_auto INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN price_my_share INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN price_split_mode TEXT',
      'ALTER TABLE boss_drop_records ADD COLUMN price_party_size INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN sale_fee_percent INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN split_fee_percent INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN sale_fee_auto INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN split_fee_auto INTEGER',
      'ALTER TABLE boss_drop_records ADD COLUMN world TEXT',
      'ALTER TABLE boss_drop_records ADD COLUMN world_key TEXT',
      'ALTER TABLE boss_drop_records ADD COLUMN drop_record_id TEXT',
      // 지금 표의 칸은 옛 표를 준비한 뒤에 더한다.
      'ALTER TABLE character_profiles ADD COLUMN job_class TEXT',
      'ALTER TABLE cashbook_entry_items ADD COLUMN fragment_count INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN untradable_fragment_count INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN fragment_price_meso INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN hexa_activation INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN hexa_use_storage INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN hexa_storage_as_spend INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN meso_market_fee_percent INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN inventory_item_id TEXT REFERENCES inventory_items(id)',
      'ALTER TABLE inventory_items ADD COLUMN ring_level INTEGER',
      'ALTER TABLE cashbook_entry_items ADD COLUMN ring_level INTEGER',
      // 계정 단위 기록이 어느 넥슨 계정의 것인지와 캐릭터 기록의 그때 월드. 기기 변환 전 가계부 표에만 더한다.
      'ALTER TABLE cashbook_entries ADD COLUMN nexon_account_id TEXT',
      'ALTER TABLE cashbook_entries ADD COLUMN account_id TEXT',
      'ALTER TABLE cashbook_entries ADD COLUMN world_key TEXT',
      'ALTER TABLE character_profiles ADD COLUMN world_key TEXT',
      "ALTER TABLE enhancement_history ADD COLUMN target_item TEXT NOT NULL DEFAULT ''",
      'ALTER TABLE enhancement_history ADD COLUMN item_level INTEGER',
      // 강화 기록도 장비 이름 대신 장비 key 를 든다.
      'ALTER TABLE enhancement_history ADD COLUMN item_key TEXT',
      // 스타포스 첫 성 · 끝 성.
      'ALTER TABLE enhancement_totals ADD COLUMN from_star INTEGER',
      'ALTER TABLE enhancement_totals ADD COLUMN to_star INTEGER',
      'ALTER TABLE enhancement_totals ADD COLUMN superior_cost_meso INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE character_accounts ADD COLUMN world_key TEXT',
      // 리프 자동 판정이 읽는 만든 날.
      'ALTER TABLE character_profiles ADD COLUMN created_date TEXT',
      // 분배 방식 `제외` 와 한도를 넘긴 처치.
      'ALTER TABLE boss_parties ADD COLUMN crystal_excluded INTEGER',
      'ALTER TABLE boss_party_periods ADD COLUMN crystal_excluded INTEGER',
      'ALTER TABLE boss_party_periods ADD COLUMN over_crystal_limit INTEGER',
      // 아이템 구매 · 판매의 메모. 버전 17 이 지운 칸이라 `ensureColumn` 이 아니라 버전 22 가 더한다.
      'ALTER TABLE cashbook_entries ADD COLUMN memo TEXT',
      // 핸즈 사냥의 시간. 기기 변환을 마친 DB 라 버전 25 가 더한다.
      'ALTER TABLE cashbook_entry_hunt_inputs ADD COLUMN hands_hours INTEGER',
    ])
  })

  // 판별력: `query` 가 `{ rows }` 를 그대로 돌려주면 `values` 가 undefined 라 여기서도 ALTER 가 나간다.
  it('컬럼이 이미 있으면 더하지 않는다', async () => {
    mockRowsFor = (statement) =>
      statement.startsWith('PRAGMA table_info')
        ? [
            { name: 'world' },
            { name: 'defeated_on' },
            { name: 'job_class' },
            { name: 'target_item' },
            { name: 'item_level' },
            { name: 'price_state' },
            { name: 'price_meso' },
            { name: 'price_share' },
            { name: 'form' },
            { name: 'item_kind' },
            { name: 'sale_fee_percent' },
            { name: 'sale_fee_meso' },
            { name: 'point_amount' },
            { name: 'point_per_100m_meso' },
            { name: 'cash_amount' },
        { name: 'quantity' },
            { name: 'hunt_character_level' },
            { name: 'hunt_missed_mobs' },
            { name: 'hunt_boosts' },
            { name: 'hunt_sojae' },
            { name: 'hunt_fragments' },
            { name: 'hunt_fragment_price' },
            { name: 'category_key' },
            { name: 'item_key' },
            { name: 'form_item_keys' },
            { name: 'item_kind_key' },
            { name: 'level_from' },
            { name: 'level_to' },
            { name: 'box_origin_key' },
            { name: 'hunt_meso_rate' },
            { name: 'hunt_typed_meso' },
            { name: 'hunt_fragments_deferred' },
            { name: 'hunt_union_tier' },
            { name: 'world_key' },
            { name: 'source' },
            { name: 'crystal_my_share' },
            { name: 'crystal_shares_total' },
            { name: 'split_fee_percent' },
            { name: 'price_my_share' },
            { name: 'price_split_mode' },
            { name: 'price_party_size' },
            { name: 'sale_fee_auto' },
            { name: 'split_fee_auto' },
            { name: 'world' },
            { name: 'drop_record_id' },
            { name: 'nexon_account_id' },
            { name: 'account_id' },
            { name: 'fragment_count' },
            { name: 'untradable_fragment_count' },
            { name: 'fragment_price_meso' },
            { name: 'hexa_activation' },
            { name: 'hexa_use_storage' },
            { name: 'hexa_storage_as_spend' },
            { name: 'meso_market_fee_percent' },
            { name: 'inventory_item_id' },
            { name: 'ring_level' },
            { name: 'from_star' },
            { name: 'to_star' },
            { name: 'superior_cost_meso' },
            { name: 'created_date' },
            { name: 'crystal_excluded' },
            { name: 'over_crystal_limit' },
            { name: 'memo' },
          ]
        : []

    await getBossProfitDb()

    const executed = mockOpened[0].statements.map((entry) => entry.statement.trim())
    expect(executed.filter((statement) => /^ALTER TABLE \S+ ADD COLUMN/.test(statement))).toEqual([])
    // 테이블 생성과 메이린 키 이관은 그대로 돈다. 개수를 박지 않는다. db.ts 가 테이블을 더할
    // 때마다 이 숫자가 조용히 스탈해진다.
    // 버전 이관이 다시 만드는 표(`_rebuild`)는 세지 않는다. 그 수는 이관 단계가 정한다.
    // `user_version` 을 흉내 내지 않아 옛 표를 지우기 전 DB 로 열린다. 그래서 옛 표도 만든다.
    expect(executed.filter((statement) => /^CREATE TABLE IF NOT EXISTS/.test(statement))).toHaveLength(
      tableNamesOf(false).length + LEGACY_TABLE_NAMES.length,
    )
    /**
     * 여기도 개수를 안 박는다. 대신 성질을 본다. 데이터 이관은 전부 `WHERE` 를 갖고, 그것이 이미
     * 옮겨진 뒤에는 걸리는 행이 없다는 근거다.
     */
    const updates = executed.filter((statement) => statement.startsWith('UPDATE'))
    expect(updates.length).toBeGreaterThan(0)
    for (const statement of updates) {
      expect(statement).toContain('WHERE')
    }
  })
})
