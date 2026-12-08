import { SINGLE_DROP_LABELS, dropPriceCardRequest } from '@maple-routine/core/features/boss-profit/drop-price-card'
import { dropShareSeedOf } from '@maple-routine/core/features/boss-profit/rows'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'

import { PriceEntryStep } from '../../../src/components/organisms/PriceEntryStep'
import type { Cards } from '../../card'
import { ADELE, DEMO_DROP_PRICES, DEMO_MVP_GRADE } from '../../demo'

const noop = () => undefined

const NOW = new Date('2026-12-08T12:00:00+09:00')

/** fixture 에서 지금 결정석 가격이 가장 높은 보스 · 난이도와 그 보스의 장비 드롭 */
const BOSS_KEY = 'bardrix'
const ITEM_KEY = 'oath_of_death'

/** 데모 캐릭터의 가격 단계 부탁. 데모 메이플 ID 가 블랙이라 자동 수수료는 블랙 요율 */
function request() {
  const base = dropPriceCardRequest({
    target: {
      ocid: ADELE.ocid,
      bossKey: BOSS_KEY,
      bossName: bossNameOf(BOSS_KEY, BOSS_KEY),
      difficulty: 'extreme',
      periodKey: getCurrentBossProfitPeriod('weekly', NOW).periodKey,
      drop: {
        dropRecordId: null,
        category: 'equipment',
        itemKey: ITEM_KEY,
        itemName: dropItemNameOf(ITEM_KEY, ITEM_KEY),
        quantity: 1,
        priceMeso: DEMO_DROP_PRICES[ITEM_KEY],
      },
      defaultShare: dropShareSeedOf(1, {}),
    },
    characterName: ADELE.name,
    edit: undefined,
    gradeContext: null,
    labels: SINGLE_DROP_LABELS,
    onExclude: noop,
    onConfirm: noop,
  })
  return base.fees === undefined ? base : { ...base, fees: { ...base.fees, autoFee: { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) } } }
}

export const cards = {
  PriceEntryStep: {
    height: 560,
    render: () => (
      <div className="flex h-[514px] w-[436px] flex-col">
        <PriceEntryStep request={request()} />
      </div>
    ),
  },
} satisfies Cards
