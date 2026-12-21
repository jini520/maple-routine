/**
 * 값을 옮기는 이관. `PRAGMA user_version` 에 마지막으로 돈 버전을 적고, 아직 안 돈 버전만 차례로
 * 한 번씩 돌린다.
 *
 * 부팅마다 도는 멱등 `UPDATE` 로 두지 않는 것은 차례 때문이다. 뒤 버전이 앞 버전의 결과를 읽는다
 * (버전 2 는 버전 1 이 옮긴 이름으로 key 를 찾는다). 드롭 기록은 key 를 채운 뒤에야 획득 판정을 돌린다. 그리고 key 를 못 찾아 비워 둔 행을 부팅마다 다시
 * 찾지 않는다.
 *
 * 칸을 더하는 일은 여기가 아니라 `db.ts` 의 CREATE 문과 `ensureColumn` 이다. 이 모듈은 칸이 다 선
 * 뒤에 돈다.
 */
import { difficultyKeyOfName } from '../../constants/domain/boss-difficulty'
import { findPriceEntry } from '../../lib/boss/boss-crystal-prices'
import {
  MIN_SCHEDULER_DATE,
  getMinQueryableDate,
  getPeriodDateKeys,
} from '../../lib/boss/boss-profit-period'
import { bossKeyOfApiName } from '../../lib/boss/bosses'
import {
  incomeCategoryKeyOfName,
  spendCategoryKeyOfName,
  itemKindKeyOfName,
} from '../../lib/cashbook/categories'
import { findHuntingGroundByName } from '../../lib/cashbook/hunting-grounds'
import { legacySpendKeysOf } from '../../lib/cashbook/spend-catalog'
import { dropItemKeyOfName } from '../../lib/drop/drop-items'
import { sightedOwnerOf, type OwnerSighting } from '../../lib/enhancement/sighted-owner'
import { equipmentItemKeyOfApiName } from '../../lib/equipment/equipment-items'
import { worldKeyOfApiName } from '../../lib/world/worlds'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '../../types/scheduler'
import { incomeEntryOf, spendEntryOf } from '../cashbook-entry-shape'
import type { HuntingIncomeDetail, IncomeRecord } from '../income'
import type { SqliteDbConnection } from '../ports'
import { getServerSyncCursors, setServerSyncCursors } from '../server-sync-cursors'
import type { SpendRecord } from '../spend'
import { BOSS_DROP_RECORDS_BODY, BOSS_KEYED_TABLES } from './boss-tables'
import { UNCONVERTED_CASHBOOK_ENTRY_FRAGMENT_USES_BODY } from './cashbook-tables'
import { UNCONVERTED_ENHANCEMENT_TOTALS_BODY } from './enhancement-tables'
import { insertUnconvertedEntry } from './legacy-cashbook-entries'
import { LEGACY_TABLE_NAMES } from './legacy-tables'
import {
  CHARACTER_ACCOUNTS_BODY,
  CHARACTER_PROFILES_BODY,
  ENHANCEMENT_HISTORY_CHECKS_BODY,
  UNCONVERTED_CHARACTER_WORLD_LEAPS_BODY,
  UNCONVERTED_MVP_GRADE_HISTORY_BODY,
} from './record-key-tables'
import { NEW_UUID_SQL } from './uuid'

/** 이 앱의 마지막 DB 버전. 새 기기는 곧바로 이 값이 된다. */
export const DB_VERSION = 25

/**
 * 분류와 항목 이름을 바꾸며 옛 기록을 옮기던 문장들. 버전 1 이 한 번 돌린다.
 *
 * - 분류 `상점·편의` 가 `이벤트·BM` 이 됐다.
 * - 보약 버프 둘이 `버프` 에서 `이벤트·BM` 으로 옮겨갔다.
 * - 농장 둘이 `… 입장권`, 퀵 패스 셋이 `… 퀵패스` 를 뗀 이름이 됐고, `미호로이드 교환권` 이
 *   `미호로이드` 가 됐다.
 * - 메이린의 보스 이름이 API 표기 `시즌 보스 메이린` 이 됐다.
 *
 * 옮기지 않으면 옛 기록이 카탈로그에서 사라진 이름을 들고 남아, 버전 2 가 key 를 못 찾는다.
 */
const LEGACY_NAME_MIGRATIONS = [
  `UPDATE spend_records SET category = '이벤트·BM' WHERE category = '상점·편의'`,
  `UPDATE spend_records SET category = '이벤트·BM'
    WHERE category = '버프' AND item IN ('보약 버프 추가 구매', '보약 버프 초기화')`,
  `UPDATE spend_records SET item = REPLACE(item, ' 입장권', '')
    WHERE category = '이벤트·BM' AND item IN ('메카베리 농장 입장권', '블루베리 농장 입장권')`,
  `UPDATE spend_records SET item = REPLACE(item, ' 퀵패스', '')
    WHERE category = '컨텐츠' AND item IN ('에픽던전 퀵패스', '일간 퀘스트 퀵패스', '주간 퀘스트 퀵패스')`,
  `UPDATE spend_records SET item = '미호로이드' WHERE category = '이벤트·BM' AND item = '미호로이드 교환권'`,
  `UPDATE boss_party_settings SET boss = '시즌 보스 메이린' WHERE boss = '메이린'`,
  `UPDATE boss_profit_records SET boss = '시즌 보스 메이린' WHERE boss = '메이린'`,
] as const

type Row = Record<string, unknown>

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

/**
 * 가계부 기록에 key 를 채운다. 이름으로 표를 찾고, 못 찾으면 key 를 비운 채 행을 남긴다.
 *
 * 에픽던전 리워드의 옛 모양 둘(이어 붙인 이름 · 이름과 형태를 따로 든 행)은 형태별 항목 key 로 푼다.
 */
async function fillCashbookKeys(db: SqliteDbConnection): Promise<void> {
  const spend = await db.query('SELECT id, category, item, form, item_kind FROM spend_records')
  for (const row of (spend.values ?? []) as Row[]) {
    const category = spendCategoryKeyOfName(String(row.category))
    const { itemKey, formItemKeys } =
      category === null
        ? { itemKey: null, formItemKeys: null }
        : legacySpendKeysOf(category, textOrNull(row.item), textOrNull(row.form))
    const itemKind = textOrNull(row.item_kind)
    await db.run(
      'UPDATE spend_records SET category_key = ?, item_key = ?, form_item_keys = ?, item_kind_key = ? WHERE id = ?',
      [
        category,
        itemKey,
        formItemKeys === null ? null : JSON.stringify(formItemKeys),
        itemKind === null ? null : itemKindKeyOfName(itemKind),
        row.id,
      ],
    )
  }

  const income = await db.query('SELECT id, category, item FROM income_records')
  for (const row of (income.values ?? []) as Row[]) {
    const category = incomeCategoryKeyOfName(String(row.category))
    const item = textOrNull(row.item)
    // 사냥 분류의 이름만 사냥터다. 계산기 전에 친 자유 글자는 못 찾아 비워 둔다.
    const ground = category === 'hunting' && item !== null ? findHuntingGroundByName(item) : null
    await db.run('UPDATE income_records SET category_key = ?, item_key = ? WHERE id = ?', [
      category,
      ground?.ground.key ?? null,
      row.id,
    ])
  }
}

/**
 * 보스 드롭 기록에 아이템 key 와 상자 key 를 채운다. 못 찾은 이름은 key 를 비운 채 행을 남긴다.
 *
 * 이름은 NFC 로 맞춘다. 드롭 이름을 비교하던 코드가 NFC 로 비교해 왔다.
 */
async function fillDropKeys(db: SqliteDbConnection): Promise<void> {
  const { values } = await db.query(
    'SELECT ocid, boss, difficulty, period_key, drop_index, item_name, box_origin FROM boss_drop_records',
  )
  for (const row of (values ?? []) as Row[]) {
    const boxOrigin = textOrNull(row.box_origin)
    await db.run(
      `UPDATE boss_drop_records SET item_key = ?, box_origin_key = ?
        WHERE ocid = ? AND boss = ? AND difficulty = ? AND period_key = ? AND drop_index = ?`,
      [
        dropItemKeyOfName(String(row.item_name)),
        boxOrigin === null ? null : dropItemKeyOfName(boxOrigin),
        row.ocid,
        row.boss,
        row.difficulty,
        row.period_key,
        row.drop_index,
      ],
    )
  }
}

/** 한글 난이도(옛 행)나 난이도 key(새 표)에서 key. 둘 다 아니면 `null` 이다. */
function difficultyKeyOf(value: string): BossDifficulty | null {
  if ((BOSS_DIFFICULTIES as readonly string[]).includes(value)) return value as BossDifficulty
  return difficultyKeyOfName(value)
}

/**
 * 보스 기록 표 셋의 기본키를 보스 key 로 다시 만든다. 새 표 → 행 옮기기 → DROP → RENAME.
 *
 * 옮길 때 `boss`(이름)로 보스 key 를 찾고 한글 난이도를 key 로 바꾼다. 이름은 API 이름과 같은 규칙(NFC ·
 * 공백 제거)으로 맞춘다. 옛 행에는 데이터 표기(`검은마법사`)와 API 원문(`검은 마법사`)이 섞여 있다.
 *
 * **보스를 못 찾는 행은 옮기지 않는다.** 기본키를 못 채우고, 표에 없는 보스는 기록하지 않는다는 결정과 같다.
 * 가격을 모르는 보스는 자동 기록이 건너뛰었고 드롭 표에 없는 보스는 드롭 후보가 없어, 남는 것은 그런 보스에
 * 적은 파티 설정 정도다.
 *
 * 새 설치는 CREATE 가 이미 새 모양으로 만들어 행이 없다. 같은 길을 타도 옮길 것이 없어 결과가 같다.
 */
async function rekeyBossTables(db: SqliteDbConnection): Promise<void> {
  for (const table of BOSS_KEYED_TABLES) {
    const rebuild = `${table.name}_rebuild`
    const { values: rows } = await db.query(`SELECT * FROM ${table.name}`)
    await db.execute(`CREATE TABLE ${rebuild} ${table.body}`)
    // 옮길 칸은 새 표가 가진 칸이다. 옛 표에 없는 칸(`boss_key`)은 여기서 채운다.
    const { values: columnRows } = await db.query(`PRAGMA table_info(${rebuild})`)
    const columns = ((columnRows ?? []) as Row[]).map((column) => String(column.name))
    // 이름 이관(버전 1)을 거쳤어도 두 이름이 한 key 로 모일 수 있다. 부딪히면 먼저 옮긴 행을 남기고 이관이
    // 던지지 않게 한다. 던지면 부팅마다 DB 열기가 실패한다.
    // **`drop_record_id` 는 이 버전에 아직 비어 있다.** 그 칸은 버전 12 가 채우는데, 표 본문을
    // 공유하므로 여기서도 `NOT NULL` 기본키로 선다. 비운 채 넣으면 `INSERT OR IGNORE` 가 행을
    // 통째로 버린다(실제로 그래서 드롭 기록 전부가 사라졌다). 그 자리에서 만들어 넣는다.
    const placeholders = columns.map((column) =>
      column === 'drop_record_id' ? `COALESCE(?, ${NEW_UUID_SQL})` : '?',
    )
    const insert = `INSERT OR IGNORE INTO ${rebuild} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`
    for (const row of (rows ?? []) as Row[]) {
      const bossKey = textOrNull(row.boss_key) ?? bossKeyOfApiName(String(row.boss))
      const difficulty = difficultyKeyOf(String(row.difficulty))
      if (bossKey === null || difficulty === null) continue
      await db.run(
        insert,
        columns.map((column) =>
          column === 'boss_key' ? bossKey : column === 'difficulty' ? difficulty : (row[column] ?? null),
        ),
      )
    }
    await db.execute(`DROP TABLE ${table.name}`)
    await db.execute(`ALTER TABLE ${rebuild} RENAME TO ${table.name}`)
  }
}

/**
 * 강화 기록에 장비 key 를 채운다. API 이름(`target_item`)으로 장비 표를 찾는다.
 *
 * **못 찾는 행은 key 만 비우고 남긴다.** 표에 없는 장비에 쓴 큐브 · 잠재도 실제 지출이라서다.
 */
async function fillEnhancementItemKeys(db: SqliteDbConnection): Promise<void> {
  // 새 기기에는 옛 원본 표가 없다.
  if ((await columnsOf(db, 'enhancement_history')).size === 0) return
  const { values } = await db.query('SELECT DISTINCT target_item FROM enhancement_history')
  for (const row of (values ?? []) as Row[]) {
    const targetItem = String(row.target_item)
    const itemKey = equipmentItemKeyOfApiName(targetItem)
    if (itemKey === null) continue
    await db.run('UPDATE enhancement_history SET item_key = ? WHERE target_item = ?', [itemKey, targetItem])
  }
}

/** 수익 기록과 캐릭터 프로필에 월드 key 를 채운다. 월드 이름(`world`)으로 월드 표를 찾는다. */
async function fillWorldKeys(db: SqliteDbConnection): Promise<void> {
  for (const table of ['boss_profit_records', 'character_profiles']) {
    const { values } = await db.query(`SELECT DISTINCT world FROM ${table} WHERE world IS NOT NULL`)
    for (const row of (values ?? []) as Row[]) {
      const world = String(row.world)
      const worldKey = worldKeyOfApiName(world)
      if (worldKey === null) continue
      await db.run(`UPDATE ${table} SET world_key = ? WHERE world = ?`, [worldKey, world])
    }
  }
}

/**
 * 09-17 패치 값으로 굳은 그 주의 기록을 옛 가격으로 되돌린다. 버전 7 이 한 번 돌린다.
 *
 * 패치는 09-17 오전 10시에 적용되는데 주간 리셋은 그 날 00:00 이다. 그 열 시간에 잡은 보스는 옛
 * 가격 결정석을 주는데, 시각을 안 보던 판정이 새 가격으로 굳혔다. 동기화는 이미 적힌 행을 다시
 * 쓰지 않으므로(`alreadyRecorded`) 판정을 고치는 것만으로는 이 값이 안 움직인다.
 */
const PATCH_0917_INSTANT_UTC = '2026-09-17T01:00:00.000Z'
/** 그 주가 열린 뒤 패치 전인 아무 때. 가격표에서 옛 줄을 고르게 한다. */
const BEFORE_PATCH_0917 = new Date('2026-09-17T00:30:00+09:00')

async function rewind0917PrePatchPrices(db: SqliteDbConnection): Promise<void> {
  const WHERE_PRE_PATCH = `cycle = 'weekly' AND period_key = '2026-09-17' AND recorded_at < ?`
  const { values } = await db.query(
    `SELECT DISTINCT boss_key, difficulty, party_size FROM boss_profit_records WHERE ${WHERE_PRE_PATCH}`,
    [PATCH_0917_INSTANT_UTC],
  )
  for (const row of (values ?? []) as Row[]) {
    const bossKey = textOrNull(row.boss_key)
    if (bossKey === null) continue
    const difficulty = String(row.difficulty)
    const price = findPriceEntry(bossKey, difficulty as BossDifficulty, '2026-09-17', BEFORE_PATCH_0917)?.priceMeso
    if (price === null || price === undefined) continue
    const partySize = Number(row.party_size)
    const divisor = Number.isFinite(partySize) && partySize > 0 ? partySize : 1
    await db.run(
      `UPDATE boss_profit_records SET price_meso = ?, payout_meso = ?
        WHERE ${WHERE_PRE_PATCH} AND boss_key = ? AND difficulty = ? AND party_size = ?`,
      [price, Math.floor(price / divisor), PATCH_0917_INSTANT_UTC, bossKey, difficulty, partySize],
    )
  }
}

/**
 * 가격표에서 서로 바뀐 채 나간 두 새 가격. 이 값으로 굳은 기록만 고친다. 버전 8 이 한 번 돌린다.
 *
 * 틀린 값은 그 보스 · 난이도의 어느 가격 줄에도 없던 값이라, 가격만 봐도 틀린 표가 굳힌 행이 가려진다.
 * 옛 가격이 든 행은 안 건드린다.
 */
const SWAPPED_0917_PRICES = [
  { bossKey: 'kaling', difficulty: 'normal', wrongPriceMeso: 576_000_000 },
  { bossKey: 'radiant_malefic_star', difficulty: 'normal', wrongPriceMeso: 593_000_000 },
] as const

/** 패치가 적용된 뒤인 아무 때. 가격표에서 새 줄을 고르게 한다. */
const AFTER_PATCH_0917 = new Date('2026-09-17T10:30:00+09:00')

async function fixSwapped0917Prices(db: SqliteDbConnection): Promise<void> {
  const WHERE_WRONG = `boss_key = ? AND difficulty = ? AND price_meso = ?`
  for (const { bossKey, difficulty, wrongPriceMeso } of SWAPPED_0917_PRICES) {
    const price = findPriceEntry(bossKey, difficulty, '2026-09-17', AFTER_PATCH_0917)?.priceMeso
    if (price === null || price === undefined) continue
    const { values } = await db.query(
      `SELECT DISTINCT party_size FROM boss_profit_records WHERE ${WHERE_WRONG}`,
      [bossKey, difficulty, wrongPriceMeso],
    )
    for (const row of (values ?? []) as Row[]) {
      const partySize = Number(row.party_size)
      const divisor = Number.isFinite(partySize) && partySize > 0 ? partySize : 1
      await db.run(
        `UPDATE boss_profit_records SET price_meso = ?, payout_meso = ? WHERE ${WHERE_WRONG} AND party_size = ?`,
        [price, Math.floor(price / divisor), bossKey, difficulty, wrongPriceMeso, partySize],
      )
    }
  }
}

/**
 * 사냥 기록의 조각 가격 0 을 안 적은 가격(`NULL`)으로 옮긴다. 버전 9 가 한 번 돌린다.
 *
 * 가격 칸이 빈 사냥 기록의 조각이 보관에 드는데, 그전까지 칸이 0 과 빈 칸을 못 갈라 빈 칸도 0 으로
 * 저장됐다. 이 버전 뒤에 적힌 0 은 0 메소에 판 기록이라 다시 옮기지 않는다.
 */
async function clearZeroHuntFragmentPrices(db: SqliteDbConnection): Promise<void> {
  await db.execute(
    `UPDATE income_records SET hunt_fragment_price = NULL WHERE category_key = 'hunting' AND hunt_fragment_price = 0`,
  )
}

/**
 * 아이템 비율 칸 넷을 지운다. 비율은 결정석에만 두기로 했다(사용자 지정 2026-09-23).
 *
 * 아이템은 건마다 값이 달라 한 벌로 못 정한다. 드롭 한 건의 몫은 `boss_drop_records` 가 그대로 든다.
 * 칸이 없는 기기도 있어 있는 것만 지운다.
 */
async function dropDropShareColumns(db: SqliteDbConnection): Promise<void> {
  for (const table of ['boss_party_settings', 'boss_profit_records']) {
    const { values } = await db.query(`PRAGMA table_info(${table})`)
    const columns = new Set(((values ?? []) as Row[]).map((column) => String(column.name)))
    for (const column of ['drop_my_share', 'drop_shares_total']) {
      if (columns.has(column)) await db.execute(`ALTER TABLE ${table} DROP COLUMN ${column}`)
    }
  }
}

/** 날짜를 적는 월간 기록의 마지막 달. 9월은 아직 캐는 중이라 안 건드린다(사용자 지정 2026-09-30) */
const LAST_FILLED_MONTHLY_PERIOD = '2026-08'

/**
 * 다시 못 캐는 날짜 없는 보스 기록에 기간 첫날을 적는다. 버전 11 이 한 번 돌린다.
 *
 * 날짜 없는 기록은 가계부 · 통계가 안 읽어 결정석과 판매액이 통째로 빠졌다. 주간은 조회 창보다 앞선 주만
 * 그 주 목요일로 적는다. 창에 걸친 주는 날짜 캐기가 동기화마다 다시 보므로, 대신 날짜를 적으면 진짜 날을
 * 찾을 길이 막힌다. 창 하한은 날짜 캐기(`resolvablePeriods`)와 같다.
 */
async function fillUnreachableDefeatDates(db: SqliteDbConnection, now: Date): Promise<void> {
  const rollingFloor = getMinQueryableDate(now)
  const floorDateKey = rollingFloor > MIN_SCHEDULER_DATE ? rollingFloor : MIN_SCHEDULER_DATE

  const { values } = await db.query(
    `SELECT DISTINCT period_key FROM boss_profit_records WHERE cycle = 'weekly' AND defeated_on IS NULL`,
  )
  for (const row of (values ?? []) as Row[]) {
    const periodKey = String(row.period_key)
    const days = getPeriodDateKeys('weekly', periodKey)
    if (days[days.length - 1] >= floorDateKey) continue
    await db.run(
      `UPDATE boss_profit_records SET defeated_on = ? WHERE cycle = 'weekly' AND period_key = ? AND defeated_on IS NULL`,
      [periodKey, periodKey],
    )
  }

  await db.run(
    `UPDATE boss_profit_records SET defeated_on = period_key || '-01'
      WHERE cycle = 'monthly' AND defeated_on IS NULL AND period_key <= ?`,
    [LAST_FILLED_MONTHLY_PERIOD],
  )
}

/**
 * 드롭 기록의 기본키를 `drop_record_id` 로 옮기고 기존 행에 값을 채운다.
 *
 * **SQLite 는 `ALTER TABLE` 로 기본키를 못 바꾼다.** 표를 다시 쓰는 것이 이 길뿐이고, 선례는
 * 버전 4(`rekeyBossTables`)다.
 *
 * 값을 채우는 것이 먼저다. 안 채우면 `NOT NULL` 기본키에 빈 값이 들어가 재작성이 던진다. 그리고
 * 그룹을 다시 저장할 때 빈 값과 새 값이 섞인다.
 *
 * **기존 행의 월드는 안 채운다.** 지금 캐시의 월드로 채우면 리프한 캐릭터의 리프 전 드롭에 리프
 * 후 월드가 영구히 박힌다. 버전 5(`fillWorldKeys`)가 수익 기록에 그것을 했을 때는 실사용자가
 * 없다는 근거가 있었고 지금은 사라졌다. 기존 기록은 서버로 안 보내므로 비어도 된다.
 */
async function rekeyDropRecordsByUuid(db: SqliteDbConnection): Promise<void> {
  await db.execute(`UPDATE boss_drop_records SET drop_record_id = ${NEW_UUID_SQL} WHERE drop_record_id IS NULL`)

  const rebuild = 'boss_drop_records_rebuild'
  const { values: rows } = await db.query('SELECT * FROM boss_drop_records')
  await db.execute(`CREATE TABLE ${rebuild} ${BOSS_DROP_RECORDS_BODY}`)
  const { values: columnRows } = await db.query(`PRAGMA table_info(${rebuild})`)
  const columns = ((columnRows ?? []) as Row[]).map((column) => String(column.name))
  // 같은 uuid 가 둘 있을 일은 없지만, 부딪히면 던지지 말고 먼저 옮긴 행을 남긴다. 던지면
  // 부팅마다 DB 열기가 실패한다.
  const insert = `INSERT OR IGNORE INTO ${rebuild} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`
  for (const row of (rows ?? []) as Row[]) {
    await db.run(insert, columns.map((column) => row[column] ?? null))
  }
  await db.execute('DROP TABLE boss_drop_records')
  await db.execute(`ALTER TABLE ${rebuild} RENAME TO boss_drop_records`)
}

/**
 * 기간 재조회 표식 표를 지운다. 조회 원장이 그 답을 들어 읽는 코드가 없다. 새 기기에는 처음부터 없다.
 */
async function dropBossProfitPeriodChecks(db: SqliteDbConnection): Promise<void> {
  await db.execute('DROP TABLE IF EXISTS boss_profit_period_checks')
}

/** 옛 결정석 비율 두 칸을 새 분배 방식 칸으로. 비율이 비면 균등이다. */
const splitModeOf = (myShare: string) => `CASE WHEN ${myShare} IS NULL THEN 'even' ELSE 'ratio' END`

/**
 * 보스 기록 표 넷을 새 표 셋으로 옮긴다. 옛 표는 지우지 않는다(v1.0.14 에서 지운다).
 *
 * - 조합 행은 설정 · 처치 · 그 기간 값 · 드롭에 나온 조합 전부다. 분배 칸은 설정에서만 온다.
 * - 기간 행은 처치가 있으면 처치의 값으로 'cleared' 이고, 같은 기간의 그 기간 값은 버린다. 처치가 없으면
 *   그 기간 값으로 'open' 이고, 그것도 없으면(드롭만 있음) 분배 칸이 빈 'open' 이다.
 * - 월드가 없는 드롭은 같은 기간 처치의 월드를 쓴다. 처치할 때 적은 값이고 같은 ocid 의 같은 기간이라
 *   같은 월드다.
 * - 드롭 상태: 1메소 이상 'entered' 는 'completed', 'excluded' · 옛 'skipped' 는 'skipped', 나머지는
 *   'pending' 이다. 'completed' 가 아니면 분배 · 수수료 칸을 버린다. 백필이 채운 값이라 뜻이 없다. 균등이어도 내 비율이
 *   있으면 남긴다. 2026-10-19 전의 균등 기록은 그 칸으로 금액을 세서, 비우면 지난 금액이 바뀐다.
 *   `priced_at` 은 따로 남은 값이 없어 `recorded_at` 이다.
 * - `item_key` 가 없는 드롭은 옮기지 않는다.
 */
async function moveBossTablesToParties(db: SqliteDbConnection): Promise<void> {
  await db.execute(`
    INSERT INTO boss_parties
      (id, ocid, boss_key, difficulty, split_mode, party_size, my_share, shares_total, split_fee_percent, split_fee_auto, created_at, updated_at)
    SELECT ${NEW_UUID_SQL}, c.ocid, c.boss_key, c.difficulty,
           CASE WHEN s.ocid IS NULL THEN NULL ELSE ${splitModeOf('s.crystal_my_share')} END,
           s.party_size, s.crystal_my_share, s.crystal_shares_total, s.split_fee_percent, s.split_fee_auto,
           coalesce(s.updated_at, c.first_at), coalesce(s.updated_at, c.first_at)
      FROM (SELECT ocid, boss_key, difficulty, min(at) AS first_at FROM (
              SELECT ocid, boss_key, difficulty, updated_at AS at FROM boss_party_settings
              UNION ALL SELECT ocid, boss_key, difficulty, recorded_at FROM boss_profit_records
              UNION ALL SELECT ocid, boss_key, difficulty, updated_at FROM boss_party_period_overrides
              UNION ALL SELECT ocid, boss_key, difficulty, recorded_at FROM boss_drop_records
                         WHERE item_key IS NOT NULL AND item_key <> '')
            GROUP BY ocid, boss_key, difficulty) c
      LEFT JOIN boss_party_settings s
        ON s.ocid = c.ocid AND s.boss_key = c.boss_key AND s.difficulty = c.difficulty`)

  await db.execute(`
    INSERT INTO boss_party_periods
      (id, party_id, period_key, cycle, world_key, clear_status, price_meso, payout_meso, defeated_date, source,
       split_mode, party_size, my_share, shares_total, split_fee_percent, split_fee_auto, created_at, updated_at)
    SELECT ${NEW_UUID_SQL}, pa.id, k.period_key,
           coalesce(p.cycle, CASE WHEN length(k.period_key) = 7 THEN 'monthly' ELSE 'weekly' END),
           coalesce(p.world_key, (SELECT max(d.world_key) FROM boss_drop_records d
                                   WHERE d.ocid = k.ocid AND d.boss_key = k.boss_key AND d.difficulty = k.difficulty
                                     AND d.period_key = k.period_key)),
           CASE WHEN p.ocid IS NOT NULL THEN 'cleared' ELSE 'open' END,
           p.price_meso, p.payout_meso, p.defeated_on,
           CASE WHEN p.ocid IS NOT NULL THEN coalesce(p.source, 'auto') END,
           CASE WHEN p.ocid IS NOT NULL THEN ${splitModeOf('p.crystal_my_share')}
                WHEN o.ocid IS NOT NULL THEN ${splitModeOf('o.crystal_my_share')} END,
           CASE WHEN p.ocid IS NOT NULL THEN p.party_size ELSE o.party_size END,
           CASE WHEN p.ocid IS NOT NULL THEN p.crystal_my_share ELSE o.crystal_my_share END,
           CASE WHEN p.ocid IS NOT NULL THEN p.crystal_shares_total ELSE o.crystal_shares_total END,
           CASE WHEN p.ocid IS NOT NULL THEN p.split_fee_percent ELSE o.split_fee_percent END,
           CASE WHEN p.ocid IS NOT NULL THEN p.split_fee_auto ELSE o.split_fee_auto END,
           coalesce(p.recorded_at, o.updated_at, k.first_at), coalesce(p.recorded_at, o.updated_at, k.first_at)
      FROM (SELECT ocid, boss_key, difficulty, period_key, min(at) AS first_at FROM (
              SELECT ocid, boss_key, difficulty, period_key, recorded_at AS at FROM boss_profit_records
              UNION ALL SELECT ocid, boss_key, difficulty, period_key, updated_at FROM boss_party_period_overrides
              UNION ALL SELECT ocid, boss_key, difficulty, period_key, recorded_at FROM boss_drop_records
                         WHERE item_key IS NOT NULL AND item_key <> '')
            GROUP BY ocid, boss_key, difficulty, period_key) k
      JOIN boss_parties pa ON pa.ocid = k.ocid AND pa.boss_key = k.boss_key AND pa.difficulty = k.difficulty
      LEFT JOIN boss_profit_records p
        ON p.ocid = k.ocid AND p.boss_key = k.boss_key AND p.difficulty = k.difficulty AND p.period_key = k.period_key
      LEFT JOIN boss_party_period_overrides o
        ON o.ocid = k.ocid AND o.boss_key = k.boss_key AND o.difficulty = k.difficulty AND o.period_key = k.period_key`)

  const priced = `(d.price_state = 'entered' AND d.price_meso > 0)`
  const mode = `coalesce(d.price_split_mode, 'even')`
  await db.execute(`
    INSERT INTO boss_drops
      (id, period_id, sort_order, category, item_key, box_origin_key, ring_level, record_status, price_meso, priced_at,
       sale_fee_percent, sale_fee_auto, split_mode, party_size, my_share, shares_total, split_fee_percent, split_fee_auto,
       created_at, updated_at)
    SELECT d.drop_record_id, pe.id, d.drop_index, d.category, d.item_key, d.box_origin_key, d.ring_level,
           CASE WHEN ${priced} THEN 'completed'
                WHEN d.price_state IN ('excluded', 'skipped') THEN 'skipped'
                ELSE 'pending' END,
           CASE WHEN ${priced} THEN d.price_meso END,
           CASE WHEN ${priced} THEN d.recorded_at END,
           CASE WHEN ${priced} THEN d.sale_fee_percent END,
           CASE WHEN ${priced} THEN d.sale_fee_auto END,
           CASE WHEN ${priced} THEN ${mode} END,
           CASE WHEN ${priced} THEN coalesce(d.price_party_size, d.price_share, 1) END,
           CASE WHEN ${priced} THEN d.price_my_share END,
           CASE WHEN ${priced} AND ${mode} = 'ratio' THEN d.price_share END,
           CASE WHEN ${priced} THEN d.split_fee_percent END,
           CASE WHEN ${priced} THEN d.split_fee_auto END,
           d.recorded_at, d.recorded_at
      FROM boss_drop_records d
      JOIN boss_parties pa ON pa.ocid = d.ocid AND pa.boss_key = d.boss_key AND pa.difficulty = d.difficulty
      JOIN boss_party_periods pe ON pe.party_id = pa.id AND pe.period_key = d.period_key
     WHERE d.item_key IS NOT NULL AND d.item_key <> ''`)
}

function numberOrNull(value: unknown): number | null {
  return (value as number | null | undefined) ?? null
}

/** 옛 지출 행을 지금 기록 모양으로. 그때의 칸 뜻 그대로 읽는다. id 는 새 uuid 다. */
function legacySpendRecordOf(row: Row, id: string): SpendRecord {
  const formItemKeys = textOrNull(row.form_item_keys)
  return {
    id,
    ocid: textOrNull(row.ocid),
    spentOn: row.spent_on as string,
    // 버전 2 가 이름에서 key 를 채웠다. 못 찾은 행은 기타로 옮긴다. 버리면 그 지출이 가계부에서 사라진다.
    category: (textOrNull(row.category_key) ?? 'etc') as SpendRecord['category'],
    item: textOrNull(row.item),
    itemKey: textOrNull(row.item_key),
    formItemKeys: formItemKeys === null ? null : (JSON.parse(formItemKeys) as Record<string, string>),
    itemKind: textOrNull(row.item_kind_key) as SpendRecord['itemKind'],
    levelFrom: numberOrNull(row.level_from),
    levelTo: numberOrNull(row.level_to),
    quantity: numberOrNull(row.quantity),
    mesoAmount: numberOrNull(row.meso_amount),
    tariffMeso: numberOrNull(row.tariff_meso),
    pointAmount: numberOrNull(row.point_amount),
    pointPer100mMeso: numberOrNull(row.point_per_100m_meso),
    // 요율은 버전 20 이 채운다.
    mesoMarketFeePercent: null,
    cashAmount: numberOrNull(row.cash_amount),
    hexa: null,
    recordedAt: row.recorded_at as string,
  }
}

/** 옛 수입 행의 사냥 칸 아홉. 수동은 친 메소가, 계산기는 놓친 마릿수가 가른다. 둘 다 없으면 `null` 이다. */
function legacyHuntOf(row: Row): HuntingIncomeDetail | null {
  const typedMeso = numberOrNull(row.hunt_typed_meso)
  if (typedMeso !== null) {
    return {
      mode: 'manual',
      typedMeso,
      // 옛 표의 수동 행은 소재 칸을 안 썼다. 새 표에서 빈 칸을 읽는 것과 같이 1소재다.
      sojae: numberOrNull(row.hunt_sojae) ?? 1,
      fragments: numberOrNull(row.hunt_fragments) ?? 0,
      fragmentPrice: numberOrNull(row.hunt_fragment_price),
    }
  }
  const missedMobs = numberOrNull(row.hunt_missed_mobs)
  if (missedMobs === null) return null
  const boosts = textOrNull(row.hunt_boosts) ?? ''
  const unionTier = numberOrNull(row.hunt_union_tier)
  return {
    mode: 'calculator',
    characterLevel: numberOrNull(row.hunt_character_level),
    missedMobs,
    boosts: boosts === '' ? [] : boosts.split(','),
    sojae: numberOrNull(row.hunt_sojae) ?? 0,
    fragments: numberOrNull(row.hunt_fragments) ?? 0,
    fragmentPrice: numberOrNull(row.hunt_fragment_price),
    mesoRate: numberOrNull(row.hunt_meso_rate) ?? 0,
    unionTier: unionTier === 1 || unionTier === 2 ? unionTier : 3,
  }
}

function legacyIncomeRecordOf(row: Row, id: string): IncomeRecord {
  return {
    id,
    ocid: textOrNull(row.ocid),
    earnedOn: row.earned_on as string,
    category: (textOrNull(row.category_key) ?? 'etc') as IncomeRecord['category'],
    item: textOrNull(row.item),
    itemKey: textOrNull(row.item_key),
    mesoAmount: numberOrNull(row.meso_amount),
    pointAmount: numberOrNull(row.point_amount),
    pointPer100mMeso: numberOrNull(row.point_per_100m_meso),
    cashAmount: numberOrNull(row.cash_amount),
    quantity: numberOrNull(row.quantity),
    itemKind: textOrNull(row.item_kind_key) as IncomeRecord['itemKind'],
    saleFeePercent: numberOrNull(row.sale_fee_percent) as IncomeRecord['saleFeePercent'],
    saleFeeMeso: numberOrNull(row.sale_fee_meso),
    saleFeeAuto: Number(row.sale_fee_auto) === 1,
    hunt: legacyHuntOf(row),
    recordedAt: row.recorded_at as string,
  }
}

/**
 * 가계부 손입력 두 표를 기록 표 셋으로 옮긴다(버전 15). 옛 표는 옛 코드가 새 DB 를 열어도 열리도록 남긴다.
 *
 * 옛 id(`시각 + 난수`)는 새 uuid 로 바뀐다. 옛 id 를 가리키는 곳이 없다. 저장 함수와 같은 변환(`cashbook-entry-shape`)을
 * 써서 옮긴 기록과 그때 새로 적은 기록이 같은 모양이다. 에픽던전 형태 둘은 품목 둘로 나뉘고 금액은 단계 단가로 나뉜다. 넣는 표는
 * 1.1.0 기기 변환 전의 모양이다.
 */
async function moveCashbookRecordsToEntries(db: SqliteDbConnection): Promise<void> {
  const newId = async (): Promise<string> => {
    const { values } = await db.query(`SELECT ${NEW_UUID_SQL} AS id`)
    return (values?.[0] as { id: string }).id
  }
  const spend = await db.query('SELECT * FROM spend_records ORDER BY spent_on, recorded_at, id')
  for (const row of spend.values ?? []) {
    await insertUnconvertedEntry(db, spendEntryOf(legacySpendRecordOf(row, await newId())))
  }
  const income = await db.query('SELECT * FROM income_records ORDER BY earned_on, recorded_at, id')
  for (const row of income.values ?? []) {
    await insertUnconvertedEntry(db, incomeEntryOf(legacyIncomeRecordOf(row, await newId())))
  }
  await assertCashbookTotalsMoved(db)
}

/**
 * 옮긴 뒤 건수와 합계를 옛 표와 대조한다. 하나라도 다르면 던져 이 버전을 통째로 되돌린다. 손입력은 되살릴 API 가 없어
 * 조용히 덜 옮긴 채로 버전을 올리는 것보다 DB 를 못 여는 편이 낫다. 옛 표와 이관 전 사본은 그대로 남는다.
 */
async function assertCashbookTotalsMoved(db: SqliteDbConnection): Promise<void> {
  const one = async (sql: string): Promise<Row> => ((await db.query(sql)).values?.[0] ?? {}) as Row
  const items = (type: string, columns: string) =>
    one(`SELECT ${columns} FROM cashbook_entry_items i JOIN cashbook_entries e ON e.id = i.entry_id WHERE e.entry_type = '${type}'`)
  const [oldSpend, newSpendHeads, newSpend, oldIncome, newIncomeHeads, newIncome, oldFragments, newFragments] = [
    await one(`SELECT count(*) AS n, total(meso_amount) AS meso, total(point_amount) AS point, total(cash_amount) AS cash,
                      total(tariff_meso) AS tariff FROM spend_records`),
    await one(`SELECT count(*) AS n FROM cashbook_entries WHERE entry_type = 'spend'`),
    await items('spend', 'total(i.amount_meso) AS meso, total(i.amount_point) AS point, total(i.amount_cash) AS cash, total(i.tariff_meso) AS tariff'),
    await one(`SELECT count(*) AS n, total(meso_amount) AS meso, total(point_amount) AS point, total(cash_amount) AS cash,
                      total(sale_fee_meso) AS fee FROM income_records`),
    await one(`SELECT count(*) AS n FROM cashbook_entries WHERE entry_type = 'income'`),
    await items('income', 'total(i.amount_meso) AS meso, total(i.amount_point) AS point, total(i.amount_cash) AS cash, total(i.sale_fee_meso) AS fee'),
    await one(`SELECT total(hunt_fragments) AS fragments FROM income_records WHERE hunt_typed_meso IS NOT NULL OR hunt_missed_mobs IS NOT NULL`),
    await one('SELECT total(fragments) AS fragments FROM cashbook_entry_hunt_inputs'),
  ]
  const pairs: Array<[string, unknown, unknown]> = [
    ['지출 건수', oldSpend.n, newSpendHeads.n],
    ['수입 건수', oldIncome.n, newIncomeHeads.n],
    ...(['meso', 'point', 'cash', 'tariff'] as const).map((key): [string, unknown, unknown] => [`지출 ${key}`, oldSpend[key], newSpend[key]]),
    ...(['meso', 'point', 'cash', 'fee'] as const).map((key): [string, unknown, unknown] => [`수입 ${key}`, oldIncome[key], newIncome[key]]),
    ['사냥 조각', oldFragments.fragments, newFragments.fragments],
  ]
  // 빈 표의 합은 0 이다. 칸이 없거나 값이 안 오면 0 으로 읽는다.
  const wrong = pairs.filter(([, before, after]) => (Number(before) || 0) !== (Number(after) || 0))
  if (wrong.length > 0) {
    throw new Error(`버전 15 이관이 옛 표와 다르다: ${wrong.map(([name, before, after]) => `${name} ${before} → ${after}`).join(', ')}`)
  }
}

/**
 * 버전 15 앞에 떠 둔 사본 파일의 경로. 같은 폴더에 DB 파일 이름 뒤 `-before-v15` 를 붙인다.
 *
 * @param dbFile `PRAGMA database_list` 의 DB 파일 경로
 */
export function cashbookBackupPathOf(dbFile: string): string {
  return `${dbFile.replace(/\.db$/, '')}-before-v15.db`
}

/**
 * 손입력을 옮기는 버전 15 앞에 DB 파일을 통째로 떠 둔다. 같은 폴더의 `…-before-v15.db` 다.
 *
 * 이미 있으면 덮지 않는다. 한 번 실패하고 다시 여는 기기에서 사본이 첫 사본 그대로여야 하기 때문이다. 다른 이유로 못 뜨면
 * 던져서 옮기지 않는다. 사본 없이 옮기지 않는다. 트랜잭션 안에서는 `VACUUM` 이 안 돌아 버전 루프 밖에서 부른다.
 */
async function backupBeforeCashbookMove(db: SqliteDbConnection, current: number): Promise<void> {
  if (current < 1 || current >= 15) return
  const { values } = await db.query('PRAGMA database_list')
  const file = textOrNull((values ?? []).find((row) => row.name === 'main')?.file)
  if (file === null || file === '') return
  const target = cashbookBackupPathOf(file)
  try {
    await db.execute(`VACUUM INTO '${target.replace(/'/g, "''")}'`)
  } catch (error: unknown) {
    if (!String(error).includes('already exists')) throw error
  }
}

/**
 * 다섯 표를 옮길 때 새 칸마다 옛 표에서 읽을 식. 옛 기본키는 `UNIQUE` 가 되고 `id` 는 새 표의 기본값이 채운다.
 *
 * 계정 칸의 빈 글자는 버전 16 전에 메인 계정으로 받은 행이라는 표시다. 계정 id 는 Preferences 에 있어 이관에서 못 읽는다.
 */
const RECORD_KEY_TABLES: ReadonlyArray<{ table: string; body: string; columns: Record<string, string> }> = [
  {
    table: 'character_profiles',
    body: CHARACTER_PROFILES_BODY,
    columns: {
      ocid: 'ocid', name: 'name', image_url: 'image_url', world: 'world', world_key: 'world_key', level: 'level',
      job_class: 'job_class', updated_at: 'updated_at',
    },
  },
  {
    table: 'character_world_leaps',
    body: UNCONVERTED_CHARACTER_WORLD_LEAPS_BODY,
    columns: { from_ocid: 'from_ocid', to_ocid: 'to_ocid', linked_at: 'linked_at' },
  },
  {
    table: 'enhancement_history_checks',
    body: ENHANCEMENT_HISTORY_CHECKS_BODY,
    columns: {
      nexon_account_id: "''", enhancement_type: 'kind', history_date: 'date_key', next_cursor: 'next_cursor',
      settled: 'settled', checked_at: 'checked_at',
    },
  },
  {
    table: 'mvp_grade_history',
    body: UNCONVERTED_MVP_GRADE_HISTORY_BODY,
    columns: { account_id: 'account_id', from_date: 'start_date', grade: 'grade', updated_at: 'updated_at' },
  },
  {
    table: 'character_accounts',
    body: CHARACTER_ACCOUNTS_BODY,
    columns: {
      ocid: 'ocid', name: 'name', account_id: 'account_id', nexon_account_id: "''", first_seen_date: 'first_seen_on',
      last_seen_date: 'last_seen_on',
    },
  },
]

/** 버전 16 이 이름만 바꾸는 칸. `[표, 옛 이름, 새 이름]` */
const RENAMED_COLUMNS: ReadonlyArray<readonly [string, string, string]> = [
  ['boss_party_periods', 'status', 'clear_status'],
  ['boss_party_periods', 'defeated_on', 'defeated_date'],
  ['boss_drops', 'drop_index', 'sort_order'],
  ['cashbook_entry_hunt_inputs', 'fragment_price', 'fragment_price_meso'],
  ['server_sync_queue', 'kind', 'record_type'],
]

async function columnsOf(db: SqliteDbConnection, table: string): Promise<Set<string>> {
  const { values } = await db.query(`PRAGMA table_info(${table})`)
  return new Set((values ?? []).map((row) => String(row.name)))
}

async function countOf(db: SqliteDbConnection, table: string): Promise<number> {
  const { values } = await db.query(`SELECT count(*) AS n FROM ${table}`)
  return Number(values?.[0]?.n ?? 0)
}

/**
 * 기본키가 값의 조합이던 다섯 표를 uuid 기본키로 다시 쓰고, 칸 이름을 서버 규칙에 맞춘다.
 *
 * 이미 `id` 가 있는 표는 지금 DDL 로 만들어진 것이라 건너뛴다. 옮긴 뒤 건수가 다르면 던져 버전 16 을 통째로 되돌린다.
 * MVP 등급과 소속은 사용자가 적었거나 다시 받을 수 없는 값이다.
 */
async function moveRecordKeysToUuid(db: SqliteDbConnection): Promise<void> {
  for (const { table, body, columns } of RECORD_KEY_TABLES) {
    if ((await columnsOf(db, table)).has('id')) continue
    const rebuilt = `${table}_v16`
    await db.execute(`CREATE TABLE ${rebuilt} ${body}`)
    await db.execute(
      `INSERT INTO ${rebuilt} (${Object.keys(columns).join(', ')}) SELECT ${Object.values(columns).join(', ')} FROM ${table}`,
    )
    const before = await countOf(db, table)
    const after = await countOf(db, rebuilt)
    if (before !== after) throw new Error(`버전 16 이관이 ${table} 의 행을 잃었다: ${before} → ${after}`)
    await db.execute(`DROP TABLE ${table}`)
    await db.execute(`ALTER TABLE ${rebuilt} RENAME TO ${table}`)
  }
  for (const [table, previous, next] of RENAMED_COLUMNS) {
    if ((await columnsOf(db, table)).has(previous)) {
      await db.execute(`ALTER TABLE ${table} RENAME COLUMN ${previous} TO ${next}`)
    }
  }
  await db.run(`UPDATE cashbook_entries SET nexon_account_id = '' WHERE ocid IS NULL AND nexon_account_id IS NULL`)
}

/** 쓰지 않던 가계부 메모 칸을 지운다. 입력 시트가 모두 null 로 적었고 서버로도 보내지 않는다. */
async function dropCashbookMemo(db: SqliteDbConnection): Promise<void> {
  if ((await columnsOf(db, 'cashbook_entries')).has('memo')) {
    await db.execute('ALTER TABLE cashbook_entries DROP COLUMN memo')
  }
}

/**
 * 가계부 기록 표에 메모 칸이 없으면 더한다. 새 DB 도 버전 17 이 표 정의의 칸을 지우므로 `ensureColumn` 이 아니라 여기서 더한다.
 */
async function addCashbookMemo(db: SqliteDbConnection): Promise<void> {
  if (!(await columnsOf(db, 'cashbook_entries')).has('memo')) {
    await db.execute('ALTER TABLE cashbook_entries ADD COLUMN memo TEXT')
  }
}

/**
 * 캐릭터에 붙은 가계부 기록의 월드 칸을 그 ocid 의 프로필 월드로 채운다. 리프한 캐릭터의 기록을 새 ocid 로 옮기기 전에 채워야
 * 리프 전 월드가 남는다.
 */
async function fillCashbookEntryWorlds(db: SqliteDbConnection): Promise<void> {
  await db.run(
    `UPDATE cashbook_entries
        SET world_key = (SELECT p.world_key FROM character_profiles p WHERE p.ocid = cashbook_entries.ocid)
      WHERE ocid IS NOT NULL AND world_key IS NULL`,
  )
}

/**
 * 수수료율 칸이 생기기 전에 적은 메포 지출 품목에 메소마켓 수수료율 1 을 채운다.
 *
 * 1 은 그때까지의 거래에 붙은 요율이다(사용자 확인). 지금 규칙을 읽어 채우면 규칙이 바뀐 뒤 처음 켠 기기에서 지난 거래에
 * 새 요율이 붙는다.
 */
async function fillMesoMarketFees(db: SqliteDbConnection): Promise<void> {
  await db.run(
    `UPDATE cashbook_entry_items
        SET meso_market_fee_percent = 1
      WHERE amount_point IS NOT NULL
        AND meso_market_fee_percent IS NULL
        AND entry_id IN (SELECT id FROM cashbook_entries WHERE entry_type = 'spend')`,
  )
}

/**
 * 조각 사용 표에 가져온 보관의 경로 칸을 더한다. 인벤토리의 기타 조각은 캐릭터가 아니라 메이플 ID · 월드의 것이라 `ocid` 의
 * `NOT NULL` 을 떼야 하고, SQLite 는 그것을 ALTER 로 못 해서 표를 다시 쓴다. 옛 줄은 모두 사냥 조각이다. 그때는 사냥 보관밖에 없었다.
 */
async function addFragmentUseSources(db: SqliteDbConnection): Promise<void> {
  const table = 'cashbook_entry_fragment_uses'
  if ((await columnsOf(db, table)).has('fragment_source')) return

  const rebuilt = `${table}_v21`
  await db.execute(`CREATE TABLE ${rebuilt} ${UNCONVERTED_CASHBOOK_ENTRY_FRAGMENT_USES_BODY}`)
  // rowid 차례가 헥사 기록의 보관 차례라(readEntries) 그 차례대로 옮긴다.
  await db.execute(
    `INSERT INTO ${rebuilt} (id, entry_id, fragment_source, ocid, fragments)
     SELECT id, entry_id, 'hunt', ocid, fragments FROM ${table} ORDER BY rowid`,
  )
  const before = await countOf(db, table)
  const after = await countOf(db, rebuilt)
  if (before !== after) throw new Error(`버전 21 이관이 ${table} 의 행을 잃었다: ${before} → ${after}`)
  await db.execute(`DROP TABLE ${table}`)
  await db.execute(`ALTER TABLE ${rebuilt} RENAME TO ${table}`)
}

/** 합계 표의 값 칸. 다시 쓴 표로 옮길 때 그대로 나른다. */
const ENHANCEMENT_TOTAL_VALUE_COLUMNS = [
  'enhancement_type',
  'item_key',
  'item_name',
  'attempts',
  'attempt_cost_meso',
  'destroy_defence_cost_meso',
  'from_star',
  'to_star',
  'event_world',
  'updated_at',
] as const

/**
 * 강화 합계 줄에 ocid · 메이플 ID · 월드를 붙이고, 판정 열쇠를 넥슨 계정 id 에서 ocid 로 바꾼다.
 *
 * 이관은 넥슨을 부를 수 없어서 앱이 그 이름으로 본 기간(`character_accounts`)으로만 붙인다. 붙이지 못한 줄은 그 날짜 · 종류의
 * 조회 기록과 함께 지우고 다시 받을 날로 적는다. 수집기가 그 날을 다시 받아 넥슨에서 그날 이름을 찾는다. 같은 캐릭터의 같은 줄이
 * 계정 id 둘로 들어가 있으면 늦게 적힌 줄을 남긴다. 계정 id 를 새로 받아 같은 날을 두 번 받은 줄이다.
 *
 * 조회 기록의 계정 칸을 `NOT NULL` 로 다시 쓰고, 이름으로 이벤트 월드를 가르던 표(`event_world_characters`)를 지운다.
 */
async function attachEnhancementOcids(db: SqliteDbConnection): Promise<void> {
  if (!(await columnsOf(db, 'enhancement_totals')).has('ocid')) await rebuildEnhancementTotals(db)
  await requireCheckAccounts(db)
  await db.execute('DROP TABLE IF EXISTS event_world_characters')
}

async function rebuildEnhancementTotals(db: SqliteDbConnection): Promise<void> {
  const { values: sightingRows } = await db.query(
    'SELECT ocid, name, account_id, nexon_account_id, first_seen_date, last_seen_date FROM character_accounts',
  )
  const sightings: OwnerSighting[] = (sightingRows ?? []).map((row) => ({
    ocid: String(row.ocid),
    name: String(row.name),
    accountId: String(row.account_id),
    nexonAccountId: textOrNull(row.nexon_account_id),
    firstSeenOn: String(row.first_seen_date),
    lastSeenOn: String(row.last_seen_date),
  }))
  const { values: profileRows } = await db.query('SELECT ocid, world_key FROM character_profiles')
  const worldOf = new Map((profileRows ?? []).map((row) => [String(row.ocid), textOrNull(row.world_key)]))

  const rebuilt = 'enhancement_totals_v18'
  await db.execute(`CREATE TABLE ${rebuilt} ${UNCONVERTED_ENHANCEMENT_TOTALS_BODY}`)
  const { values: rows } = await db.query('SELECT * FROM enhancement_totals ORDER BY updated_at, id')
  const refetch = new Map<string, readonly [string, string, string]>()
  for (const row of rows ?? []) {
    const nexonAccountId = String(row.nexon_account_id)
    const historyDate = String(row.history_date)
    const owner = sightedOwnerOf(sightings, String(row.character_name), historyDate, nexonAccountId)
    if (owner === null) {
      const day = [nexonAccountId, String(row.enhancement_type), historyDate] as const
      refetch.set(day.join('|'), day)
      continue
    }
    // 늦게 적힌 줄이 이긴다. 줄을 적힌 차례로 읽어, 같은 열쇠의 앞 줄을 뒤 줄 값으로 덮는다.
    await db.run(
      `INSERT INTO ${rebuilt}
         (id, nexon_account_id, history_date, character_name, ocid, account_id, world_key, enhancement_category, item_group,
          ${ENHANCEMENT_TOTAL_VALUE_COLUMNS.join(', ')})
       VALUES (${Array.from({ length: 9 + ENHANCEMENT_TOTAL_VALUE_COLUMNS.length }, () => '?').join(', ')})
       ON CONFLICT (ocid, history_date, enhancement_category, item_group) DO UPDATE SET
         nexon_account_id = excluded.nexon_account_id,
         character_name = excluded.character_name,
         ${ENHANCEMENT_TOTAL_VALUE_COLUMNS.map((column) => `${column} = excluded.${column}`).join(',\n         ')}`,
      [
        row.id,
        nexonAccountId,
        historyDate,
        row.character_name,
        owner.ocid,
        owner.accountId,
        worldOf.get(owner.ocid) ?? null,
        row.enhancement_category,
        row.item_group,
        ...ENHANCEMENT_TOTAL_VALUE_COLUMNS.map((column) => row[column] ?? null),
      ],
    )
  }
  await db.execute('DROP TABLE enhancement_totals')
  await db.execute(`ALTER TABLE ${rebuilt} RENAME TO enhancement_totals`)

  const now = new Date().toISOString()
  for (const [nexonAccountId, enhancementType, historyDate] of refetch.values()) {
    await db.run(
      'DELETE FROM enhancement_history_checks WHERE nexon_account_id = ? AND enhancement_type = ? AND history_date = ?',
      [nexonAccountId, enhancementType, historyDate],
    )
    await db.run(
      `INSERT OR IGNORE INTO enhancement_refetches (nexon_account_id, enhancement_type, history_date, created_at)
       VALUES (?, ?, ?, ?)`,
      [nexonAccountId, enhancementType, historyDate, now],
    )
  }
}

/** 조회 기록의 계정 칸을 `NOT NULL` 로 다시 쓴다. 비어 있던 행은 빈 글자로 옮겨 부팅 단계가 메인 계정으로 채운다. */
async function requireCheckAccounts(db: SqliteDbConnection): Promise<void> {
  const { values } = await db.query('PRAGMA table_info(enhancement_history_checks)')
  const column = (values ?? []).find((row) => row.name === 'nexon_account_id')
  if (column === undefined || Number(column.notnull) === 1) return

  const rebuilt = 'enhancement_history_checks_v18'
  await db.execute(`CREATE TABLE ${rebuilt} ${ENHANCEMENT_HISTORY_CHECKS_BODY}`)
  // 빈 칸을 빈 글자로 옮기면 같은 날의 줄이 겹칠 수 있다. 늦게 조회한 줄부터 넣어 그 줄이 남는다.
  await db.execute(
    `INSERT OR IGNORE INTO ${rebuilt} (id, nexon_account_id, enhancement_type, history_date, next_cursor, settled, checked_at)
     SELECT id, COALESCE(nexon_account_id, ''), enhancement_type, history_date, next_cursor, settled, checked_at
       FROM enhancement_history_checks ORDER BY checked_at DESC`,
  )
  await db.execute('DROP TABLE enhancement_history_checks')
  await db.execute(`ALTER TABLE ${rebuilt} RENAME TO enhancement_history_checks`)
}

/** 버전 14 · 15 가 옮긴 뒤로 읽는 코드가 없는 옛 표 여섯을 지운다. 옛 표의 인덱스도 표와 함께 지워진다. */
async function dropLegacyTables(db: SqliteDbConnection): Promise<void> {
  for (const table of LEGACY_TABLE_NAMES) await db.execute(`DROP TABLE IF EXISTS ${table}`)
}

/**
 * 메이플 ID 의 받기 번호를 0 으로 되돌려 서버의 기록을 한 번 처음부터 다시 받게 한다. 코어를 모르던 앱이 받은 기록에는 코어가 빠져 있고
 * 번호는 이미 지나가 다시 오지 않는다. 코어 줄 표가 없는 DB 는 기기 변환 전이라 서버에서 받은 적이 없다.
 */
async function pullRecordsAgain(db: SqliteDbConnection): Promise<void> {
  const { values } = await db.query(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'cashbook_entry_hunt_cores'`)
  if ((values ?? []).length === 0) return
  const cursors = await getServerSyncCursors()
  const hashes = Object.keys(cursors.mapleIds)
  if (hashes.length === 0) return
  await setServerSyncCursors({ ...cursors, mapleIds: Object.fromEntries(hashes.map((hash) => [hash, 0])) })
}

/**
 * 사냥 입력 표에 핸즈 시간 칸을 더하고 서버의 기록을 한 번 처음부터 다시 받게 한다. 핸즈를 모르던 앱이 받은 핸즈 기록에는 시간이 빠져 있고
 * 번호는 이미 지나가 다시 오지 않는다. 코어 줄 표가 없는 DB 는 기기 변환 전이라 변환이 지금 표 정의로 칸까지 만든다.
 */
async function addHuntHandsHours(db: SqliteDbConnection): Promise<void> {
  const { values } = await db.query(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'cashbook_entry_hunt_cores'`)
  if ((values ?? []).length === 0) return
  if (!(await columnsOf(db, 'cashbook_entry_hunt_inputs')).has('hands_hours')) {
    await db.execute('ALTER TABLE cashbook_entry_hunt_inputs ADD COLUMN hands_hours INTEGER')
  }
  await pullRecordsAgain(db)
}

const STEPS: ReadonlyArray<(db: SqliteDbConnection) => Promise<void>> = [
  async (db) => {
    for (const statement of LEGACY_NAME_MIGRATIONS) await db.execute(statement)
  },
  fillCashbookKeys,
  fillDropKeys,
  rekeyBossTables,
  fillEnhancementItemKeys,
  fillWorldKeys,
  rewind0917PrePatchPrices,
  fixSwapped0917Prices,
  clearZeroHuntFragmentPrices,
  dropDropShareColumns,
  (db) => fillUnreachableDefeatDates(db, new Date()),
  rekeyDropRecordsByUuid,
  dropBossProfitPeriodChecks,
  moveBossTablesToParties,
  moveCashbookRecordsToEntries,
  moveRecordKeysToUuid,
  dropCashbookMemo,
  attachEnhancementOcids,
  fillCashbookEntryWorlds,
  fillMesoMarketFees,
  addFragmentUseSources,
  addCashbookMemo,
  dropLegacyTables,
  pullRecordsAgain,
  addHuntHandsHours,
]

/** 옛 표 여섯을 지우는 버전. 이 버전 전 DB 만 옛 표를 만든다. */
export const LEGACY_TABLES_DROPPED_AT = STEPS.indexOf(dropLegacyTables) + 1

/** 테스트가 앞 버전 기기를 만들 때만 거는 이관 상한. `null` 이면 마지막 버전까지 돈다. */
let migrationCeiling: number | null = null

/** @param version 이 버전까지만 이관한다. `null` 이면 상한을 걷는다 */
export function __setMigrationCeilingForTest(version: number | null): void {
  migrationCeiling = version
}

/** 테스트가 이관 상한을 걸었는가. 건 DB 는 앞 버전 이관을 보려는 것이라 기기 변환을 돌지 않는다. */
export function isMigrationCeilingSet(): boolean {
  return migrationCeiling !== null
}

/** DB 에 적힌 마지막 이관 버전. 새 DB 는 0 이다. */
export async function userVersionOf(db: SqliteDbConnection): Promise<number> {
  const { values } = await db.query('PRAGMA user_version')
  const version = Number((values?.[0] as Row | undefined)?.user_version)
  return Number.isInteger(version) ? version : 0
}

/**
 * 아직 안 돈 버전을 차례로 돌린다. 버전 하나가 한 트랜잭션이라, 중간에 던지면 그 버전의 변경과 버전
 * 번호가 함께 되돌아가 다음 부팅에 다시 돈다.
 */
export async function runVersionedMigrations(db: SqliteDbConnection): Promise<void> {
  const current = await userVersionOf(db)
  await backupBeforeCashbookMove(db, current)
  for (let version = current + 1; version <= (migrationCeiling ?? DB_VERSION); version += 1) {
    await db.execute('BEGIN')
    try {
      await STEPS[version - 1]!(db)
      await db.execute(`PRAGMA user_version = ${version}`)
      await db.execute('COMMIT')
    } catch (error: unknown) {
      await db.execute('ROLLBACK')
      throw error
    }
  }
}
