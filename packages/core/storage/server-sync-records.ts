/**
 * 올리기가 기기의 기록을 읽고 고치는 자리. 대기 줄이 가리키는 원본을 읽고, 서버가 돌려준 id 로 기기 줄을 바꾸고, 거절된 기록을 지운다.
 *
 * 원본은 SQLite 기록이면 표의 줄(칸 이름 그대로), Preferences 기록이면 저장된 항목이다. 서버 칸으로 바꾸는 일은 기능
 * (`features/server-sync/push-records.ts`)이 한다.
 *
 * @see docs/foundation/server-sync.md `올리기`
 */
import { getBarOrder, subPageOrderSyncRecordIds } from './bar-order'
import { getCharacterProfiles } from './character-profiles'
import { accountSharedProgressKey, manualTrackedContentKey, representativeCharacterKey, STORAGE_KEYS, trackedCharactersKey, worldSharedProgressKey } from './keys'
import { getMapleIdNames } from './maple-id-names'
import { preferences, type PreferencesPort, type SqliteDbConnection } from './ports'
import { getQuickLinks } from './quick-links'
import { writePreferenceRecords } from './save-session'
import {
  isServerSyncQueued,
  partsOfPreferenceRecordId,
  pausingServerSync,
  preferenceRecordIdOf,
  withServerSyncPaused,
  type ServerSyncTable,
} from './server-sync-queue'
import { readStoredSharedProgress } from './shared-progress-cache'
import { getBossProfitDb } from './sqlite/db'
import { outsideTransaction } from './sqlite/transaction'

/** 대기 줄의 원본. 없으면 `null` 이고 올리기가 지우기를 보낸다. */
export type ServerSyncSource = Record<string, unknown>

/** 서버 표 이름 → 기기 SQLite 표. 여기 없는 표는 Preferences 에 있다. */
export const DEVICE_TABLES: Partial<Record<ServerSyncTable, string>> = {
  characterWorldLeaps: 'character_world_leaps',
  inventoryItems: 'inventory_items',
  cashbookEntries: 'cashbook_entries',
  bossProfitEntries: 'boss_profit_entries',
  bossDrops: 'boss_drops',
  bossSplitSettings: 'boss_split_settings',
  enhancementTotals: 'enhancement_totals',
  enhancementSettledDays: 'enhancement_history_checks',
  rememberedLevels: 'remembered_levels',
  mvpGradeHistory: 'mvp_grade_history',
}

/** 그 표의 id 를 가리키는 칸. id 를 바꾸면 함께 바꾼다. */
export const REFERENCES: Partial<Record<ServerSyncTable, readonly { table: string; column: string }[]>> = {
  bossProfitEntries: [{ table: 'boss_drops', column: 'profit_entry_id' }],
  inventoryItems: [{ table: 'cashbook_entry_items', column: 'inventory_item_id' }],
  cashbookEntries: [
    { table: 'cashbook_entry_items', column: 'entry_id' },
    { table: 'cashbook_entry_hunt_inputs', column: 'entry_id' },
    { table: 'cashbook_entry_transfer_inputs', column: 'entry_id' },
    { table: 'cashbook_entry_exchange_inputs', column: 'entry_id' },
    { table: 'cashbook_entry_fragment_uses', column: 'entry_id' },
    { table: 'cashbook_entry_hunt_cores', column: 'entry_id' },
  ],
}

/**
 * 서버 `account_settings` 의 칸 이름 → 그 값이 든 Preferences 키와 값을 읽는 함수. 기기에서는 설정 키와 하단바 순서에 있다. 읽는
 * 함수는 읽을 Preferences 를 받는다. 손으로 적는 저장은 모아 둔 값을 읽는다.
 */
const SETTINGS: Record<string, { key: string; read: (prefs: PreferencesPort) => Promise<unknown> }> = {
  trackingType: {
    key: STORAGE_KEYS.trackingType,
    read: async (prefs) => {
      const value = await prefs.get(STORAGE_KEYS.trackingType)
      return value === 'auto' || value === 'manual' ? value : null
    },
  },
  quickLinkRowCount: {
    key: STORAGE_KEYS.quickLinks,
    read: async (prefs) => ((await getQuickLinks(prefs)) as { rows?: unknown } | null)?.rows ?? null,
  },
  quickLinkKeys: {
    key: STORAGE_KEYS.quickLinks,
    read: async (prefs) => ((await getQuickLinks(prefs)) as { ids?: unknown } | null)?.ids ?? null,
  },
  barGroupKeys: {
    key: STORAGE_KEYS.barOrder,
    read: async (prefs) => ((await getBarOrder(prefs)) as { groups?: unknown } | null)?.groups ?? null,
  },
  statsCumulativeStartDate: {
    key: STORAGE_KEYS.statsCumulativeStartDate,
    read: async (prefs) => prefs.get(STORAGE_KEYS.statsCumulativeStartDate),
  },
  dataStartDate: {
    key: STORAGE_KEYS.dataStartDate,
    read: async (prefs) => prefs.get(STORAGE_KEYS.dataStartDate),
  },
  isMvpWeeklyCheckOff: {
    key: STORAGE_KEYS.isMvpWeeklyCheckOff,
    read: async (prefs) => (await prefs.get(STORAGE_KEYS.isMvpWeeklyCheckOff)) === 'true',
  },
  mvpLastCheckedWeekCode: {
    key: STORAGE_KEYS.mvpLastCheckedWeekCode,
    read: async (prefs) => prefs.get(STORAGE_KEYS.mvpLastCheckedWeekCode),
  },
  isMvpBulkApplyAsked: {
    key: STORAGE_KEYS.isMvpBulkApplyAsked,
    read: async (prefs) => (await prefs.get(STORAGE_KEYS.isMvpBulkApplyAsked)) === 'true',
  },
}

/**
 * 이 기기의 키에 값이 적힌 설정 칸. 처음 동기화가 이 칸만 넣는다. 고른 적이 없는 칸을 기본값으로 올리면 다른 기기가 고른 값을 덮는다.
 * 참 · 거짓 칸은 거짓이면 키를 지우는 저장이라 참인 칸만 남는다.
 */
export async function storedSettingColumns(): Promise<string[]> {
  const columns: string[] = []
  for (const [column, setting] of Object.entries(SETTINGS)) {
    if ((await preferences.get(setting.key)) !== null && (await setting.read(preferences)) !== null) columns.push(column)
  }
  return columns
}

/**
 * 맞추는 설정을 기본값으로 돌린다. 다른 사람으로 로그인할 때 앞 사람의 값을 비운다. 키를 지워 대기 표에 넣지 않는다. 대기 중인 칸이 든
 * 키는 둔다. 새 사람이 저장하고 아직 못 올린 값이다. 하단바 순서의 키에는 하위 페이지 차례도 든다.
 */
export async function resetServerSyncSettings(): Promise<void> {
  const recordIdsByKey = new Map<string, string[]>()
  for (const [column, setting] of Object.entries(SETTINGS)) {
    recordIdsByKey.set(setting.key, [...(recordIdsByKey.get(setting.key) ?? []), preferenceRecordIdOf('accountSettings', [column])])
  }
  recordIdsByKey.get(STORAGE_KEYS.barOrder)?.push(...(await subPageOrderSyncRecordIds()))
  for (const [key, recordIds] of recordIdsByKey) {
    let queued = false
    for (const recordId of recordIds) queued ||= await isServerSyncQueued(recordId)
    if (!queued) await preferences.remove(key)
  }
}

function parsed(raw: string | null): unknown {
  if (raw === null) return null
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** id 가 있는 Preferences 목록에서 그 id 의 항목. */
async function listItemOf(prefs: PreferencesPort, key: string, id: string): Promise<ServerSyncSource | null> {
  const list = parsed(await prefs.get(key))
  return Array.isArray(list) ? (list.find((one): one is Record<string, unknown> => isRecord(one) && one.id === id) ?? null) : null
}

/**
 * @param prefs 읽을 Preferences. 공유 진행은 손으로 적는 저장이 쓰지 않아 늘 기기의 Preferences 에서 읽음
 */
async function preferenceSourceOf(table: ServerSyncTable, recordId: string, prefs: PreferencesPort): Promise<ServerSyncSource | null> {
  if (table === 'parties') return listItemOf(prefs, STORAGE_KEYS.parties, recordId)
  if (table === 'partyAppointments') return listItemOf(prefs, STORAGE_KEYS.partyAppointments, recordId)
  if (table === 'bossProfitCalculatorRecords') return listItemOf(prefs, STORAGE_KEYS.bossProfitCalculatorRecords, recordId)
  const parts = partsOfPreferenceRecordId(table, recordId)
  if (parts === null) return null
  switch (table) {
    case 'manualTrackedItems': {
      const [ocid = '', type, targetId] = parts
      const items = parsed(await prefs.get(manualTrackedContentKey(ocid)))
      const found = Array.isArray(items) && items.some((one) => isRecord(one) && one.type === type && one.targetId === targetId)
      return found ? { ocid, type, targetId } : null
    }
    case 'sharedContentProgress': {
      const [mapleId = '', worldId = '', contentId = ''] = parts
      const key = worldId === '' ? accountSharedProgressKey(mapleId) : worldSharedProgressKey(mapleId, worldId)
      const stored = (await readStoredSharedProgress(key))[contentId]
      return stored === undefined ? null : { mapleId, worldId: worldId === '' ? null : worldId, contentId, ...stored }
    }
    case 'mapleIdNames': {
      const [mapleId = ''] = parts
      const name = (await getMapleIdNames(prefs))[mapleId]
      return name === undefined ? null : { mapleId, name }
    }
    case 'trackedCharacters': {
      const [ocid = ''] = parts
      const list = parsed(await prefs.get(trackedCharactersKey()))
      const sortOrder = Array.isArray(list) ? list.indexOf(ocid) : -1
      if (sortOrder < 0) return null
      return { ocid, sortOrder, isRepresentative: (await prefs.get(representativeCharacterKey())) === ocid }
    }
    case 'representativeCharacterMotions': {
      const [ocid = ''] = parts
      const motions = parsed(await prefs.get(STORAGE_KEYS.figureMotions))
      const motion = isRecord(motions) ? motions[ocid] : undefined
      return isRecord(motion) ? { ocid, ...motion } : null
    }
    case 'accountSettings': {
      const [column = ''] = parts
      const setting = SETTINGS[column]
      return setting === undefined ? null : { column, value: await setting.read(prefs) }
    }
    case 'bottomBarSubPageOrders': {
      const [groupKey = ''] = parts
      const subs = ((await getBarOrder(prefs)) as { subs?: unknown } | null)?.subs
      const pages = isRecord(subs) ? subs[groupKey] : undefined
      return Array.isArray(pages) ? { groupKey, subPageKeys: pages } : null
    }
    default:
      return null
  }
}

/** 가계부 기록과 딸린 줄 여섯. 품목 · 조각 사용 · 코어는 넣은 차례(rowid)다. */
async function cashbookSourceOf(db: SqliteDbConnection, id: string): Promise<ServerSyncSource | null> {
  const head = (await db.query('SELECT * FROM cashbook_entries WHERE id = ?', [id])).values?.[0]
  if (head === undefined) return null
  const children = async (table: string): Promise<Record<string, unknown>[]> =>
    (await db.query(`SELECT * FROM ${table} WHERE entry_id = ? ORDER BY rowid`, [id])).values ?? []
  return {
    ...head,
    items: await children('cashbook_entry_items'),
    hunt_input: (await children('cashbook_entry_hunt_inputs'))[0] ?? null,
    transfer_input: (await children('cashbook_entry_transfer_inputs'))[0] ?? null,
    exchange_input: (await children('cashbook_entry_exchange_inputs'))[0] ?? null,
    fragment_uses: await children('cashbook_entry_fragment_uses'),
    hunt_cores: await children('cashbook_entry_hunt_cores'),
  }
}

/**
 * 대기 줄이 가리키는 원본의 지금 값. 지운 기록과 굳지 않은 날은 `null` 이다.
 *
 * 기록 표는 같은 연결의 앞 트랜잭션이 끝난 뒤에 읽는다. 저장이 지우고 다시 넣는 도중의 값을 읽으면 살아 있는 기록의 지우기가
 * 서버로 간다. 트랜잭션의 일 안에서 부르면 자기 차례를 기다리며 멈춘다.
 *
 * Preferences 기록은 Preferences 기록 쓰기의 줄에서 읽는다. 손으로 적는 저장은 서버가 받은 뒤에 값을 쓴다. 그 전의 값을 읽어 올리면
 * 옛 값이 저장보다 나중에 서버에 닿는다. `writePreferenceRecords` 의 일 안에서 부르면 자기 차례를 기다리며 멈춘다.
 *
 * @param table 대기 줄의 서버 표 이름
 */
export async function readServerSyncSource(table: ServerSyncTable, recordId: string): Promise<ServerSyncSource | null> {
  if (DEVICE_TABLES[table] === undefined) return writePreferenceRecords(() => preferenceSourceOf(table, recordId, preferences))
  const db = await getBossProfitDb()
  return outsideTransaction(db, () => recordSourceOf(db, table, recordId))
}

/** 기록 표의 줄. 가계부 기록은 딸린 줄을 함께 읽는다. */
async function recordSourceOf(db: SqliteDbConnection, table: ServerSyncTable, recordId: string): Promise<ServerSyncSource | null> {
  if (table === 'cashbookEntries') return cashbookSourceOf(db, recordId)
  const settled = table === 'enhancementSettledDays' ? ' AND settled = 1' : ''
  return (await db.query(`SELECT * FROM ${DEVICE_TABLES[table]} WHERE id = ?${settled}`, [recordId])).values?.[0] ?? null
}

/**
 * 손으로 적는 저장이 쓴 기록의 지금 값. 지운 기록은 `null` 이다.
 *
 * 저장이 연 트랜잭션 안에서 읽어 앞 트랜잭션을 기다리지 않는다. 기다리면 자기 트랜잭션이 끝나기를 기다리며 멈춘다. Preferences
 * 기록은 저장이 모아 둔 값을 읽는다.
 *
 * @param db 저장이 연 트랜잭션 안의 연결. 기록 표에 쓰지 않는 저장이면 `null` 이고 기기 DB 의 연결로 읽음
 * @param prefs 저장이 쓰기를 모아 둔 Preferences
 */
export async function readSavedSource(
  db: SqliteDbConnection | null,
  prefs: PreferencesPort,
  table: ServerSyncTable,
  recordId: string,
): Promise<ServerSyncSource | null> {
  if (DEVICE_TABLES[table] === undefined) return preferenceSourceOf(table, recordId, prefs)
  return recordSourceOf(db ?? (await getBossProfitDb()), table, recordId)
}

/** 그 캐릭터를 가장 늦게 본 소속의 메이플 ID. 본 적이 없으면 `null` 이다. */
export async function mapleIdOfOcid(ocid: string): Promise<string | null> {
  const db = await getBossProfitDb()
  const { values } = await db.query(
    'SELECT account_id FROM character_accounts WHERE ocid = ? ORDER BY last_seen_date DESC LIMIT 1',
    [ocid],
  )
  const found = values?.[0]?.account_id
  return typeof found === 'string' ? found : null
}

/**
 * 수익 건의 캐릭터를 가장 늦게 본 소속의 메이플 ID. 드롭의 주인이다. 수익 건이 없거나 그 캐릭터를 본 적이 없으면 `null` 이다.
 */
export async function mapleIdOfProfitEntry(profitEntryId: string): Promise<string | null> {
  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT character_accounts.account_id FROM boss_profit_entries
       JOIN character_accounts ON character_accounts.ocid = boss_profit_entries.ocid
      WHERE boss_profit_entries.id = ? ORDER BY character_accounts.last_seen_date DESC LIMIT 1`,
    [profitEntryId],
  )
  const found = values?.[0]?.account_id
  return typeof found === 'string' ? found : null
}

/** 그 넥슨 계정에서 본 메이플 ID 가운데 글자 차례로 맨 앞의 것. 계정 칸이 빈 옛 줄은 어느 계정인지 몰라 `null` 이다. */
export async function mapleIdOfNexonAccount(nexonAccountId: string): Promise<string | null> {
  if (nexonAccountId === '') return null
  const db = await getBossProfitDb()
  const { values } = await db.query(
    'SELECT account_id FROM character_accounts WHERE nexon_account_id = ? ORDER BY account_id LIMIT 1',
    [nexonAccountId],
  )
  const found = values?.[0]?.account_id
  return typeof found === 'string' ? found : null
}

/** 캐릭터의 이름. 프로필이 없으면 `null` 이다. */
export async function characterNameOf(ocid: string): Promise<string | null> {
  return (await getCharacterProfiles([ocid])).get(ocid)?.name ?? null
}

/**
 * 기기 줄의 id 를 서버가 돌려준 id 로 바꾼다. 그 줄을 가리키는 줄과 대기 줄도 바꾼다. 서버가 이미 아는 값이라 대기 표에 넣지 않는다.
 *
 * 외래키가 켜져 있어 부모의 id 를 먼저 바꾸면 자식이 걸린다. 그래서 트랜잭션이 끝날 때까지 외래키 검사를 미룬다.
 */
export async function replaceServerSyncRecordId(table: ServerSyncTable, fromId: string, toId: string): Promise<void> {
  if (DEVICE_TABLES[table] === undefined) return
  await withServerSyncPaused((db) => replaceRecordId(db, table, fromId, toId))
}

/**
 * 손으로 적는 저장이 자기 트랜잭션 안에서 기기 줄의 id 를 서버가 돌려준 id 로 바꾸는 쓰기. 바꾸는 것은 `replaceServerSyncRecordId` 와 같음
 *
 * @param db 저장이 연 트랜잭션 안의 연결
 */
export async function replaceSavedRecordId(db: SqliteDbConnection, table: ServerSyncTable, fromId: string, toId: string): Promise<void> {
  if (DEVICE_TABLES[table] === undefined) return
  await pausingServerSync(db, () => replaceRecordId(db, table, fromId, toId))
}

async function replaceRecordId(db: SqliteDbConnection, table: ServerSyncTable, fromId: string, toId: string): Promise<void> {
  await db.execute('PRAGMA defer_foreign_keys = ON')
  await db.run(`UPDATE ${DEVICE_TABLES[table]} SET id = ? WHERE id = ?`, [toId, fromId])
  for (const reference of REFERENCES[table] ?? []) {
    await db.run(`UPDATE ${reference.table} SET ${reference.column} = ? WHERE ${reference.column} = ?`, [toId, fromId])
  }
  await db.run(
    `UPDATE server_sync_queue SET record_id = ?
      WHERE record_id = ? AND NOT EXISTS (SELECT 1 FROM server_sync_queue WHERE record_id = ?)`,
    [toId, fromId, toId],
  )
  await db.run('DELETE FROM server_sync_queue WHERE record_id = ?', [fromId])
}

/**
 * Preferences 목록에서 그 id 의 항목을 뺀다. 저장 함수를 거치지 않아 대기 표에 넣지 않는다.
 *
 * Preferences 기록 쓰기의 줄에 선다. 손으로 적는 저장이 답을 기다리는 사이에 빼면, 저장이 기다리기 전에 읽은 목록으로 덮어 뺀 항목이
 * 되살아난다.
 */
function removeListItem(key: string, id: string): Promise<void> {
  return writePreferenceRecords(async () => {
    const list = parsed(await preferences.get(key))
    if (!Array.isArray(list)) return
    const next = list.filter((one) => !(isRecord(one) && one.id === id))
    if (next.length !== list.length) await preferences.set(key, JSON.stringify(next))
  })
}

/**
 * 서버가 거절한 기록을 기기에서 지우고 대기 줄을 뺀다. 서버가 지웠거나 다른 줄이 이미 있는 기록이라 지우기를 대기 표에 넣지 않는다.
 * 딸린 줄과 수익 건의 드롭은 외래키를 따라 함께 지워진다.
 */
export async function deleteServerSyncRecord(table: ServerSyncTable, recordId: string): Promise<void> {
  if (table === 'parties') await removeListItem(STORAGE_KEYS.parties, recordId)
  if (table === 'partyAppointments') await removeListItem(STORAGE_KEYS.partyAppointments, recordId)
  if (table === 'bossProfitCalculatorRecords') await removeListItem(STORAGE_KEYS.bossProfitCalculatorRecords, recordId)
  const deviceTable = DEVICE_TABLES[table]
  await withServerSyncPaused(async (db) => {
    if (deviceTable !== undefined) await db.run(`DELETE FROM ${deviceTable} WHERE id = ?`, [recordId])
    await db.run('DELETE FROM server_sync_queue WHERE record_id = ?', [recordId])
  })
}
