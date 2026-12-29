import { storedPartySetting } from '@maple-routine/core/features/boss-scheduler/manage-draft'
import { bossManageSections, countsTowardWeeklyLimit, registeredBossDifficulties } from '@maple-routine/core/features/boss-scheduler/manage-list'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import type { MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import { activeBossesInSection, activeDifficultiesNow, WEEKLY_BOSS_CLEAR_LIMIT, type BossEntry } from '@maple-routine/core/lib/boss/bosses'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { BossDifficulty } from '@maple-routine/core/types'

import {
  BossManageContent,
  BossManageWindow,
  UnsavedBossManageNotice,
  type BossManageSectionView,
} from '../../../src/components/organisms/BossManageModal'
import type { Cards } from '../../card'
import { ADELE, demoPartySize } from '../../demo'

const noop = () => undefined
const NOW = new Date('2026-12-08T12:00:00+09:00')

/** 지금 기간 난이도 가운데 결정석 가격이 가장 높은 난이도와 그 가격 */
function priciest(entry: BossEntry): { readonly difficulty: BossDifficulty; readonly price: number } | null {
  return activeDifficultiesNow(entry.key, NOW).reduce<{ difficulty: BossDifficulty; price: number } | null>((best, difficulty) => {
    const price = currentCrystalPriceMeso(entry.key, difficulty, entry.cycle, NOW) ?? 0
    return best === null || price > best.price ? { difficulty, price } : best
  }, null)
}

/** 결정석 가격이 높은 차례의 보스 `count` 개 */
function topBosses(section: 'weekly' | 'monthly', count: number): { readonly entry: BossEntry; readonly difficulty: BossDifficulty }[] {
  return activeBossesInSection(section, NOW)
    .flatMap((entry) => {
      const top = priciest(entry)
      return top === null ? [] : [{ entry, ...top }]
    })
    .sort((a, b) => b.price - a.price)
    .slice(0, count)
    .map(({ entry, difficulty }) => ({ entry, difficulty }))
}

const TOP_WEEKLY = topBosses('weekly', WEEKLY_BOSS_CLEAR_LIMIT)
const TOP_MONTHLY = topBosses('monthly', 1)

function registeredBoss({ entry, difficulty }: { readonly entry: BossEntry; readonly difficulty: BossDifficulty }): MatchedBoss {
  return {
    bossKey: entry.key,
    apiName: entry.name,
    difficulty,
    cycle: entry.cycle,
    isRegistered: true,
    isComplete: false,
    ownComplete: false,
    portraitAssetId: entry.portraitAssetId,
    isSeasonBoss: entry.isSeasonBoss,
  }
}

/** 게임 스케줄러에 결정석 가격이 높은 주간 보스 12개와 월간 보스 하나를 등록한 아델 */
const CHARACTER: BossCharacterView = {
  ocid: ADELE.ocid,
  characterName: ADELE.name,
  worldKey: ADELE.worldKey,
  level: ADELE.level,
  imageUrl: ADELE.imageUrl,
  weeklyBosses: TOP_WEEKLY.map(registeredBoss),
  monthlyBosses: TOP_MONTHLY.map(registeredBoss),
  weeklyBossClearCount: null,
  weeklyBossClearLimitCount: null,
  isStale: false,
  syncedAt: null,
  error: null,
}

const HEAD = { name: ADELE.name, level: ADELE.level, imageUrl: ADELE.imageUrl, worldKey: ADELE.worldKey, unavailable: false }

/** 파티 설정을 저장하지 않은 줄의 솔로 파티 */
const SOLO = storedPartySetting({ items: [], partySizes: {}, partyShares: {} }, '')
const SOLO_PARTY = {
  partySize: SOLO.partySize,
  crystal: {
    myShare: SOLO.shares.crystalMyShare,
    sharesTotal: SOLO.shares.crystalSharesTotal,
    splitFeePercent: SOLO.shares.splitFeePercent,
    excluded: SOLO.shares.crystalExcluded === true,
  },
}

/** 데모 데이터가 파티 인원을 저장한 보스. 지금 주의 상위 주간 보스와 월간 보스다 */
const PARTY_BOSSES = new Set([...TOP_WEEKLY, ...TOP_MONTHLY].map(({ entry }) => entry.key))

function partyOf(bossKey: string): typeof SOLO_PARTY {
  return PARTY_BOSSES.has(bossKey) ? { ...SOLO_PARTY, partySize: demoPartySize(ADELE.ocid, bossKey) } : SOLO_PARTY
}

/** 관리 창의 묶음. 보스 관리 창과 같은 계산이고, 수동 모드는 등록한 주간 보스 12개와 월간 보스를 추적한 상태 */
function sectionsOf(mode: TrackingMode): BossManageSectionView[] {
  const registered = registeredBossDifficulties(CHARACTER)
  const tracked = new Map([...TOP_WEEKLY, ...TOP_MONTHLY].map(({ entry, difficulty }) => [entry.key, difficulty]))
  return bossManageSections(CHARACTER, { mode, showAllBosses: false, now: NOW }).map((section) => ({
    cycle: section.cycle,
    label: section.cycle === 'weekly' ? '주간' : '월간',
    count: mode === 'manual' && section.cycle === 'weekly' ? `${TOP_WEEKLY.length}/${WEEKLY_BOSS_CLEAR_LIMIT}` : null,
    rows: section.entries.map((entry) => {
      const difficulties = activeDifficultiesNow(entry.key, NOW)
      const difficulty = mode === 'manual' ? (tracked.get(entry.key) ?? null) : (registered.get(entry.key) ?? difficulties[0] ?? null)
      const on = mode === 'manual' ? difficulty !== null : undefined
      return {
        key: entry.key,
        name: entry.name,
        portraitAssetId: entry.portraitAssetId,
        tracked: on,
        dimmed: on === false && TOP_WEEKLY.length >= WEEKLY_BOSS_CLEAR_LIMIT && countsTowardWeeklyLimit(entry.key),
        difficulty,
        difficulties,
        party: partyOf(entry.key),
      }
    }),
  }))
}

export const cards = {
  BossManageContent: {
    height: 1120,
    width: 820,
    render: () => (
      // 보스 관리 페이지의 오른쪽 판 안처럼 판 위에 놓는다
      <div className="flex w-[780px] flex-col gap-4 rounded-[24px] bg-panel p-[22px]">
        <BossManageContent head={HEAD} showAll={null} sections={sectionsOf('manual')} onToggle={noop} onSelectDifficulty={noop} onEditParty={noop} />
      </div>
    ),
  },
  BossManageWindow: {
    height: 900,
    width: 800,
    render: () => (
      <BossManageWindow
        head={HEAD}
        showAll={{ on: false, onToggle: noop }}
        sections={sectionsOf('auto')}
        onToggle={noop}
        onSelectDifficulty={noop}
        onEditParty={noop}
        canSave={false}
        saving={false}
        onSave={noop}
        onClose={noop}
      />
    ),
  },
  UnsavedBossManageNotice: {
    height: 320,
    render: () => <UnsavedBossManageNotice saving={false} onSave={noop} onDiscard={noop} onCancel={noop} />,
  },
  BossManageModal: {
    height: 900,
    width: 800,
    render: () => (
      <BossManageWindow
        head={HEAD}
        showAll={null}
        sections={sectionsOf('manual')}
        onToggle={noop}
        onSelectDifficulty={noop}
        onEditParty={noop}
        canSave={false}
        saving={false}
        onSave={noop}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
