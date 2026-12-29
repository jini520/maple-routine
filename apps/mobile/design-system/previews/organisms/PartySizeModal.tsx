import type { ReactNode } from 'react'

import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { activeDifficultiesNow, bossCycleOf, bossNameOf, bossPortraitAssetIdOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'
import type { BossDifficulty } from '@maple-routine/core/types'

import type { PartyModalShares } from '../../../src/components/organisms/PartySizeModal/PartySizeModal'
import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'
import { PartySizeModal } from '../../parts/organisms/PartySizeModal'

const noop = (): void => undefined

/** 웹 디자인 시스템 카드와 같은 날. 결정석 가격이 이 날의 가격이다 */
const NOW = new Date('2026-12-08T12:00:00+09:00')

/** Figma 의 파티 인원 모달과 같은 보스 · 난이도 · 인원 */
const BOSS_KEY = 'black_mage'
const DIFFICULTY: BossDifficulty = 'hard'
const PARTY_SIZE = 6

/** 데모 메이플 ID 의 등급(블랙)과 그 경매장 수수료 */
const AUTO_FEE = { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) }

const EVEN: PartyModalShares = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }
/** 비율로 갈아탈 때 놓이는 `2 / 3` 과 등급을 따르는 송금 수수료 */
const RATIO: PartyModalShares = { crystalMyShare: 2, crystalSharesTotal: 3, splitFeePercent: null, splitFeeAuto: true }
const EXCLUDED: PartyModalShares = { ...EVEN, crystalExcluded: true }

/** 모달 층이 덮는 장면 상자. 앱의 화면 한 장 자리 */
function Scene(props: { label: string; height: number; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-xl" style={{ width: 360, height: props.height }}>
        {props.children}
      </div>
    </div>
  )
}

/** 그 기간의 결정석 가격. 주기를 모르는 보스면 가격도 모른다 */
const CYCLE = bossCycleOf(BOSS_KEY)
const CRYSTAL_PRICE = CYCLE === null ? null : currentCrystalPriceMeso(BOSS_KEY, DIFFICULTY, CYCLE, NOW)

/** 검은 마법사 하드의 모달. 장면마다 분배 방식과 인원만 다르다 */
function BlackMageModal(props: { shares: PartyModalShares; partySize: number; applying?: boolean }): React.JSX.Element {
  return (
    <PartySizeModal
      bossName={bossNameOf(BOSS_KEY, BOSS_KEY)}
      portraitAssetId={bossPortraitAssetIdOf(BOSS_KEY)}
      difficulties={activeDifficultiesNow(BOSS_KEY, NOW)}
      difficulty={DIFFICULTY}
      partySize={props.partySize}
      maxPartySize={getMaxPartySize(BOSS_KEY, DIFFICULTY)}
      shares={props.shares}
      crystalPriceMeso={CRYSTAL_PRICE}
      autoFee={AUTO_FEE}
      onSelectDifficulty={noop}
      onApply={noop}
      onClose={noop}
      initialApplying={props.applying}
    />
  )
}

/** 분배 방식 세 조각의 장면 */
export const cards: Cards = {
  PartySizeModal: {
    height: 760,
    width: 776,
    render: () => (
      <div className="grid grid-cols-2 items-start gap-6">
        <Scene label="기본" height={320}>
          <BlackMageModal shares={EVEN} partySize={PARTY_SIZE} />
        </Scene>
        <Scene label="비율 · 수수료 자동" height={340}>
          <BlackMageModal shares={RATIO} partySize={2} />
        </Scene>
        <Scene label="제외" height={260}>
          <BlackMageModal shares={EXCLUDED} partySize={1} />
        </Scene>
        <Scene label="적용의 저장을 기다림" height={320}>
          <BlackMageModal shares={EVEN} partySize={PARTY_SIZE} applying />
        </Scene>
      </div>
    ),
  },
}
