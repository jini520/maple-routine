import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { getBossDropCandidates } from '@maple-routine/core/lib/boss/boss-drops'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { activeBossesInSection, activeDifficultiesNow } from '@maple-routine/core/lib/boss/bosses'
import { dropItemIdOf } from '@maple-routine/core/lib/boss/drop-item-ids'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'

import { DropPriceEntryModal } from '../../../src/components/organisms/DropPriceEntryModal'
import type { Cards } from '../../card'
import { ADELE, DEMO_DROP_PRICES } from '../../demo'

const noop = () => undefined
const NOW = new Date('2026-12-08T12:00:00+09:00')
const PERIOD_KEY = getCurrentBossProfitPeriod('weekly', NOW).periodKey

/** 결정석 가격이 가장 높은 주간 보스 · 난이도 */
const BOSS = activeBossesInSection('weekly', NOW)
  .flatMap((entry) => activeDifficultiesNow(entry.key, NOW).map((difficulty) => ({ entry, difficulty, price: currentCrystalPriceMeso(entry.key, difficulty, entry.cycle, NOW) ?? 0 })))
  .sort((a, b) => b.price - a.price)[0]

/** 그 난이도에서 나오는 드롭 가운데 데모 판매가가 가장 높은 것 */
const ITEM =
  BOSS === undefined
    ? undefined
    : getBossDropCandidates(BOSS.entry.key, PERIOD_KEY, NOW)
        .filter((candidate) => candidate.difficulties.includes(BOSS.difficulty) && DEMO_DROP_PRICES[candidate.key] !== undefined)
        .sort((a, b) => (DEMO_DROP_PRICES[b.key] ?? 0) - (DEMO_DROP_PRICES[a.key] ?? 0))[0]

/** 아델이 그 보스에서 얻고 아직 값을 매기지 않은 드롭 */
const DROP: BossDropRecord = {
  dropRecordId: 'demo-drop',
  ocid: ADELE.ocid,
  bossKey: BOSS?.entry.key ?? '',
  boss: BOSS?.entry.name ?? '',
  difficulty: BOSS?.difficulty ?? '',
  periodKey: PERIOD_KEY,
  dropIndex: 0,
  itemId: (ITEM === undefined ? null : dropItemIdOf({ itemKey: ITEM.key, ringLevel: null, boxOriginKey: null })) ?? '',
  category: ITEM?.category ?? 'equipment',
  itemKey: ITEM?.key ?? null,
  itemName: ITEM?.name ?? '',
  boxOriginKey: null,
  boxOrigin: null,
  ringLevel: null,
  quantity: 1,
  recordedAt: NOW.toISOString(),
  pricedAt: null,
  world: ADELE.world,
  worldKey: ADELE.worldKey,
  priceState: null,
  priceMeso: null,
  priceSplitMode: null,
  pricePartySize: null,
  priceShare: null,
  priceMyShare: null,
  saleFeePercent: null,
  splitFeePercent: null,
  saleFeeAuto: false,
  splitFeeAuto: false,
}

export const cards = {
  DropPriceEntryModal: {
    height: 700,
    render: () => <DropPriceEntryModal drop={DROP} characterName={ADELE.name} onClose={noop} />,
  },
} satisfies Cards
