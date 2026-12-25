import { rowKey } from '@maple-routine/core/features/boss-profit/character-groups'
import {
  DEMO_BOSS_KEY,
  DEMO_UNCLEARED_KEY,
  demoBossManage,
  demoBossProfit,
} from '@maple-routine/core/features/tutorial/demo/bosses'
import { ADELE, KANG_EUNHO } from '@maple-routine/core/features/tutorial/demo/characters'
import { demoSaleRecord } from '@maple-routine/core/features/tutorial/demo/loot'
import { DEMO_PARTY_BOSS } from '@maple-routine/core/features/tutorial/demo/party'
import { bossManage, type DemoScene } from '@maple-routine/core/features/tutorial/demo/scenes'

import type { DemoStageValue } from '../../../lib/demo-stage'

/** 그 장면의 목록에서 튜토리얼이 가리킬 줄의 열쇠 */
export function demoTargetsOf(scene: DemoScene, now: Date): DemoStageValue['targets'] {
  switch (scene.screen) {
    case 'boss-profit': {
      const { groups, row } = demoBossProfit(scene, now)
      const uncleared = groups.find(({ ocid }) => ocid === KANG_EUNHO.ocid)?.bossRows.find(({ bossKey }) => bossKey === DEMO_UNCLEARED_KEY)
      return {
        'boss-profit-card': KANG_EUNHO.ocid,
        'boss-profit-row': rowKey(row),
        'boss-profit-change': rowKey(row),
        'boss-profit-uncleared': uncleared && rowKey(uncleared),
      }
    }
    case 'boss-manage':
      return {
        'boss-manage-row': DEMO_BOSS_KEY,
        'boss-manage-party': DEMO_BOSS_KEY,
        'boss-manage-difficulty': DEMO_BOSS_KEY,
        'boss-manage-difficulty-other': demoBossManage(bossManage(), now).otherDifficulty,
      }
    case 'calculator':
      return { 'calculator-character': ADELE.ocid }
    case 'appointments':
      return { 'party-boss-tile': DEMO_PARTY_BOSS.bossKey }
    case 'cashbook':
      return { 'cashbook-sale-row': demoSaleRecord(now, true).id }
    default:
      return {}
  }
}
