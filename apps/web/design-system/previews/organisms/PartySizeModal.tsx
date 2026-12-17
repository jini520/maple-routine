import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { activeDifficultiesNow, bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'

import { PartySizeModal } from '../../../src/components/organisms/PartySizeModal'
import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'

const noop = () => undefined

const NOW = new Date('2026-12-08T12:00:00+09:00')

/** fixture 에서 지금 결정석 가격이 가장 높은 보스 · 난이도 */
const BOSS_KEY = 'bardrix'
const DIFFICULTY = 'extreme'

export const cards = {
  PartySizeModal: {
    height: 400,
    render: () => (
      <PartySizeModal
        bossKey={BOSS_KEY}
        bossName={bossNameOf(BOSS_KEY, BOSS_KEY)}
        difficulties={activeDifficultiesNow(BOSS_KEY, NOW)}
        difficulty={DIFFICULTY}
        partySize={1}
        maxPartySize={getMaxPartySize(BOSS_KEY, DIFFICULTY)}
        shares={{ crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }}
        crystalPriceMeso={currentCrystalPriceMeso(BOSS_KEY, DIFFICULTY, 'weekly', NOW)}
        autoFee={{ grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) }}
        onSelectDifficulty={noop}
        onApply={noop}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
