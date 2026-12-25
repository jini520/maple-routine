/**
 * 튜토리얼을 보여 줄 사람인지 가르는 기록 읽기. 캐릭터를 가리지 않고 기기에 있는 기록을 모두 본다.
 */
import { huntCores } from '../lib/cashbook/hunting-grounds'
import { bossDifficultyOfId } from '../lib/boss/bosses'
import { entryKeyOf, shareOf, visiblePeriodsSql } from './boss-periods'
import { categorySql, sqlText } from './cashbook-entries'
import { getBossProfitDb } from './sqlite/db'

interface BossSplitRow {
  ocid: string
  bossKey: string
  difficulty: string
  /** 2인 이상이거나 비율 · `제외` 인가 */
  isParty: boolean
}

export interface BossPartyEvidence {
  /** 보스 관리에서 정한 줄. 1인으로 정한 줄도 있다 */
  settings: readonly BossSplitRow[]
  /** 분배를 적은 기간마다 한 줄. 처치 전에 그 기간만 고친 줄도 있다 */
  entries: readonly (BossSplitRow & { periodKey: string; isCleared: boolean })[]
}

function isPartySplit(row: Record<string, unknown>): boolean {
  const share = shareOf(row)
  return share !== null && (share.partySize > 1 || share.crystalMyShare !== null || share.crystalExcluded === true)
}

/**
 * 보스 파티 설정 전부와 최근 보스 기록.
 *
 * @param startWeekKey 이 주(목요일 `YYYY-MM-DD`)부터 읽는다. 월간 보스는 그 목요일이 든 달부터다
 */
export async function readBossPartyEvidence(startWeekKey: string): Promise<BossPartyEvidence> {
  const db = await getBossProfitDb()
  const period = visiblePeriodsSql(startWeekKey)
  const [settings, entries] = await Promise.all([
    db.query('SELECT * FROM boss_split_settings'),
    db.query(`SELECT * FROM boss_profit_entries WHERE split_type IS NOT NULL${period.sql}`, period.values),
  ])
  return {
    settings: (settings.values ?? []).flatMap((row) => {
      const owner = bossDifficultyOfId(row.boss_difficulty_id as string)
      if (owner === null) return []
      return [{ ocid: row.ocid as string, bossKey: owner.bossKey, difficulty: owner.difficulty, isParty: isPartySplit(row) }]
    }),
    entries: (entries.values ?? []).flatMap((row) => {
      const key = entryKeyOf(row)
      if (key === null) return []
      return [
        {
          ocid: row.ocid as string,
          bossKey: key.bossKey,
          difficulty: key.difficulty,
          periodKey: key.periodKey,
          isParty: isPartySplit(row),
          isCleared: row.clear_recorded_by !== null,
        },
      ]
    }),
  }
}

export interface HuntLootEvidence {
  hasHunt: boolean
  /** 가격을 비워 보관한 조각이나 코어가 있는 사냥 기록이 있나 */
  hasStored: boolean
  /** 조각이나 코어를 판 기록이 있나 */
  hasSold: boolean
}

export async function readHuntLootEvidence(): Promise<HuntLootEvidence> {
  const db = await getBossProfitDb()
  const hunting = categorySql('income', 'hunting')
  const coreIds = huntCores().map((core) => sqlText(core.itemId))
  const { values } = await db.query(`
    SELECT
      EXISTS (SELECT 1 FROM cashbook_entries e WHERE ${hunting}) AS has_hunt,
      EXISTS (SELECT 1 FROM cashbook_entries e JOIN cashbook_entry_hunt_inputs h ON h.entry_id = e.id
               WHERE ${hunting} AND h.fragment_price_meso IS NULL AND h.fragment_quantity > 0)
        OR EXISTS (SELECT 1 FROM cashbook_entries e JOIN cashbook_entry_hunt_cores c ON c.entry_id = e.id
                    WHERE ${hunting} AND c.price_meso IS NULL) AS has_stored,
      EXISTS (SELECT 1 FROM cashbook_entries e WHERE ${categorySql('income', 'sol_erda_fragment')})
        OR EXISTS (SELECT 1 FROM cashbook_entries e JOIN cashbook_entry_items i ON i.entry_id = e.id
                    WHERE ${categorySql('income', 'hunt_loot_sale')} AND i.target_type = 'item'
                      AND i.target_id IN (${coreIds.join(', ')})) AS has_sold`)
  const row = values?.[0]
  return { hasHunt: row?.has_hunt === 1, hasStored: row?.has_stored === 1, hasSold: row?.has_sold === 1 }
}
