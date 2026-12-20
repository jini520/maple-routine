/**
 * 솔 에르다 조각과 어센틱코어의 장부를 가계부 기록에서 읽고, 장부를 바꾸는 저장을 검사하는 자리.
 *
 * 장부는 저장하지 않고 기록에서 센다. 가격 빈 사냥 기록이 조각을 들이고, `솔 에르다 조각` 정산과 헥사 기록이 보관에서
 * 가져간 개수(`cashbook_entry_fragment_uses` 의 `hunt` 줄)가 조각을 낸다. 코어는 가격 빈 사냥 기록의 코어 줄이 들이고 사냥 전리품
 * 판매가 낸다. 개수를 따로 저장하면 기록을 고칠 때마다 그 값도 맞춰야 한다.
 */
import { fragmentShortfall, type FragmentMove, type FragmentShortDay } from '../lib/cashbook/fragment-ledger'
import { huntCores } from '../lib/cashbook/hunting-grounds'
import { categorySql, sqlText } from './cashbook-entries'
import { inventoryShortagesOf, InventoryShortageError, readInventoryRemaining } from './inventory'
import type { SqliteDbConnection } from './ports'

/** 장부 한 줄을 낸 기록의 종류. */
export type FragmentMoveKind = 'hunt' | 'settle' | 'hexa'

/** 장부 한 줄과 그 줄을 낸 기록. */
export interface StoredFragmentMove extends FragmentMove {
  entryId: string
  ocid: string
  kind: FragmentMoveKind
}

/** 캐릭터 하나의 모자란 날. */
export interface FragmentShortage {
  ocid: string
  days: FragmentShortDay[]
}

/** 저장으로 조각 장부가 모자라게 되어 쓴 것을 되돌렸다는 뜻. */
export class FragmentShortageError extends Error {
  readonly shortages: readonly FragmentShortage[]

  constructor(shortages: readonly FragmentShortage[]) {
    super(`솔 에르다 조각이 모자랍니다: ${shortages.map((each) => each.ocid).join(', ')}`)
    this.name = 'FragmentShortageError'
    this.shortages = shortages
  }
}

/** 코어 장부 한 줄과 그 줄을 낸 기록. 보관은 캐릭터 · 코어마다 따로다. */
export interface StoredCoreMove extends FragmentMove {
  entryId: string
  ocid: string
  itemId: string
  kind: 'hunt' | 'sale'
}

/** 캐릭터 하나의 한 코어가 모자란 날. */
export interface CoreShortage extends FragmentShortage {
  itemId: string
}

/** 저장으로 코어 장부가 모자라게 되어 쓴 것을 되돌렸다는 뜻. */
export class CoreShortageError extends Error {
  readonly shortages: readonly CoreShortage[]

  constructor(shortages: readonly CoreShortage[]) {
    super(`어센틱코어가 모자랍니다: ${shortages.map((each) => `${each.ocid} ${each.itemId}`).join(', ')}`)
    this.name = 'CoreShortageError'
    this.shortages = shortages
  }
}

/** 장부의 줄. 분류 줄 id 는 게임 데이터에 있어 읽을 때마다 만든다. */
function movesSql(): string {
  return `
  SELECT e.id AS entry_id, 'hunt' AS kind, e.ocid AS ocid, e.date AS date, h.fragment_quantity AS delta, e.recorded_at AS recorded_at
    FROM cashbook_entries e JOIN cashbook_entry_hunt_inputs h ON h.entry_id = e.id
   WHERE ${categorySql('income', 'hunting')} AND h.fragment_price_meso IS NULL
     AND e.ocid IS NOT NULL AND h.fragment_quantity > 0
  UNION ALL
  SELECT e.id, 'settle', e.ocid, e.date, -i.quantity, e.recorded_at
    FROM cashbook_entries e JOIN cashbook_entry_items i ON i.entry_id = e.id
   WHERE ${categorySql('income', 'sol_erda_fragment')} AND e.ocid IS NOT NULL AND i.quantity > 0
  UNION ALL
  SELECT e.id, 'hexa', u.ocid, e.date, -u.fragment_quantity, e.recorded_at
    FROM cashbook_entries e JOIN cashbook_entry_fragment_uses u ON u.entry_id = e.id
   WHERE u.fragment_source = 'hunt' AND u.fragment_quantity > 0`
}

/**
 * 조각 장부. 날짜 차례이고, 같은 날이면 먼저 적은 기록이 앞이다.
 *
 * @param ocid 이 캐릭터의 장부만. 비우면 모든 캐릭터
 */
export async function readFragmentMoves(db: SqliteDbConnection, ocid?: string): Promise<StoredFragmentMove[]> {
  const where = ocid === undefined ? '' : 'WHERE ocid = ?'
  const { values } = await db.query(
    `SELECT * FROM (${movesSql()}) ${where} ORDER BY date, recorded_at, entry_id`,
    ocid === undefined ? [] : [ocid],
  )
  return (values ?? []).map((row: Record<string, unknown>) => ({
    entryId: row.entry_id as string,
    kind: row.kind as FragmentMoveKind,
    ocid: row.ocid as string,
    date: row.date as string,
    delta: Number(row.delta),
  }))
}

/** 저장 앞뒤 장부를 캐릭터마다 견줘 모자라게 된 캐릭터와 날. */
export function shortagesOf(
  before: readonly StoredFragmentMove[],
  after: readonly StoredFragmentMove[],
): FragmentShortage[] {
  const ocids = [...new Set([...before, ...after].map((move) => move.ocid))]
  return ocids.flatMap((ocid) => {
    const days = fragmentShortfall(
      before.filter((move) => move.ocid === ocid),
      after.filter((move) => move.ocid === ocid),
    )
    return days.length === 0 ? [] : [{ ocid, days }]
  })
}

/**
 * 코어 장부의 줄. 판매는 품목이 지역의 코어를 가리키는 사냥 전리품 판매다. 같은 분류의 소비 · 이벤트 아이템은 보관을 세지 않는다.
 */
function coreMovesSql(): string {
  const coreIds = huntCores().map((core) => sqlText(core.itemId))
  return `
  SELECT e.id AS entry_id, 'hunt' AS kind, e.ocid AS ocid, c.item_id AS item_id, e.date AS date, c.quantity AS delta,
         e.recorded_at AS recorded_at
    FROM cashbook_entries e JOIN cashbook_entry_hunt_cores c ON c.entry_id = e.id
   WHERE ${categorySql('income', 'hunting')} AND c.price_meso IS NULL AND e.ocid IS NOT NULL
  UNION ALL
  SELECT e.id, 'sale', e.ocid, i.target_id, e.date, -i.quantity, e.recorded_at
    FROM cashbook_entries e JOIN cashbook_entry_items i ON i.entry_id = e.id
   WHERE ${categorySql('income', 'hunt_loot_sale')} AND e.ocid IS NOT NULL AND i.quantity > 0
     AND i.target_type = 'item' AND i.target_id IN (${coreIds.join(', ')})`
}

/**
 * 코어 장부. 날짜 차례이고, 같은 날이면 먼저 적은 기록이 앞이다.
 *
 * @param ocid 이 캐릭터의 장부만. 비우면 모든 캐릭터
 */
export async function readCoreMoves(db: SqliteDbConnection, ocid?: string): Promise<StoredCoreMove[]> {
  const where = ocid === undefined ? '' : 'WHERE ocid = ?'
  const { values } = await db.query(
    `SELECT * FROM (${coreMovesSql()}) ${where} ORDER BY date, recorded_at, entry_id`,
    ocid === undefined ? [] : [ocid],
  )
  return (values ?? []).map((row: Record<string, unknown>) => ({
    entryId: row.entry_id as string,
    kind: row.kind as StoredCoreMove['kind'],
    ocid: row.ocid as string,
    itemId: row.item_id as string,
    date: row.date as string,
    delta: Number(row.delta),
  }))
}

/** 저장 앞뒤 장부를 캐릭터 · 코어마다 견줘 모자라게 된 코어와 날. */
function coreShortagesOf(before: readonly StoredCoreMove[], after: readonly StoredCoreMove[]): CoreShortage[] {
  const itemIds = [...new Set([...before, ...after].map((move) => move.itemId))]
  const ocids = [...new Set([...before, ...after].map((move) => move.ocid))]
  return itemIds.flatMap((itemId) =>
    ocids.flatMap((ocid) => {
      const mine = (move: StoredCoreMove): boolean => move.itemId === itemId && move.ocid === ocid
      const days = fragmentShortfall(before.filter(mine), after.filter(mine))
      return days.length === 0 ? [] : [{ ocid, itemId, days }]
    }),
  )
}

/**
 * 조각 · 코어 장부를 바꿀 수 있는 쓰기를 검사와 함께 한다. 쓴 뒤 장부가 모자라게 되었으면 던진다. 조각과 코어가 함께 모자라면 조각의
 * 실패(`FragmentShortageError`)이고, 코어만 모자라면 `CoreShortageError` 다. 부르는 쪽이 트랜잭션으로
 * 감싸므로 던지면 쓴 것이 모두 되돌아간다. 인벤토리에 넣은 아이템과 기타 조각의 남은 개수도 같이 본다
 * (`InventoryShortageError`). 판매 · 헥사 강화가 그 개수를 가져가기 때문이다.
 *
 * @param move 쓴 뒤 검사 전에 부르는 일. 사냥 기록을 고쳐 모자라게 된 장부에서 헥사 강화를 다른 보관으로 옮긴다. 받는 것은
 *   쓰기 전 장부
 * @returns `move` 가 돌려준 값
 */
export async function writeCheckingFragments<T = undefined>(
  db: SqliteDbConnection,
  write: () => Promise<void>,
  move?: (before: readonly StoredFragmentMove[]) => Promise<T>,
): Promise<T | undefined> {
  const before = await readFragmentMoves(db)
  const coresBefore = await readCoreMoves(db)
  const inventoryBefore = await readInventoryRemaining(db)
  await write()
  const result = move === undefined ? undefined : await move(before)
  const shortages = shortagesOf(before, await readFragmentMoves(db))
  if (shortages.length > 0) throw new FragmentShortageError(shortages)
  const coreShortages = coreShortagesOf(coresBefore, await readCoreMoves(db))
  if (coreShortages.length > 0) throw new CoreShortageError(coreShortages)
  const inventoryShortages = inventoryShortagesOf(inventoryBefore, await readInventoryRemaining(db))
  if (inventoryShortages.length > 0) throw new InventoryShortageError(inventoryShortages)
  return result
}
