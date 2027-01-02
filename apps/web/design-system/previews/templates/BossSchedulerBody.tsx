import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'

import { BossLoading, BossNoCharacters, BossSchedulerBody, type BossCardView } from '../../../src/components/templates/BossSchedulerBody'
import type { Cards } from '../../card'
import { ADELE, KANG_EUNHO } from '../../demo'

const noop = () => undefined

/** fixture 에서 지금 결정석 가격이 높은 주간 보스 넷과 월간 보스 */
const WEEKLY: readonly { bossKey: string; difficulty: BossDifficulty }[] = [
  { bossKey: 'bardrix', difficulty: 'extreme' },
  { bossKey: 'limbo', difficulty: 'extreme' },
  { bossKey: 'chosen_seren', difficulty: 'hard' },
  { bossKey: 'guardian_kalos', difficulty: 'extreme' },
]
const MONTHLY = { bossKey: 'black_mage', difficulty: 'extreme' as const }

function row(boss: { bossKey: string; difficulty: BossDifficulty }, complete: boolean) {
  return {
    key: boss.bossKey,
    name: bossNameOf(boss.bossKey, boss.bossKey),
    difficulty: boss.difficulty,
    portraitAssetId: bossPortraitAssetIdOf(boss.bossKey),
    partySize: 1,
    status: complete ? ('complete' as const) : null,
    editable: true,
  }
}

function card(character: typeof ADELE, cleared: number): BossCardView {
  return {
    key: character.ocid,
    head: { name: character.name, level: character.level, imageUrl: character.imageUrl, worldKey: character.worldKey, unavailable: false },
    body: {
      kind: 'list',
      sections: [
        { cycle: 'monthly', label: '월간', count: '0/1', season: null, rows: [row(MONTHLY, false)] },
        { cycle: 'weekly', label: '주간', count: `${cleared}/${WEEKLY.length}`, season: null, rows: WEEKLY.map((boss, index) => row(boss, index < cleared)) },
      ],
    },
  }
}

export const cards = {
  BossNoCharacters: {
    height: 120,
    width: 1200,
    render: () => <BossNoCharacters />,
  },
  BossLoading: {
    height: 140,
    width: 1200,
    render: () => <BossLoading />,
  },
  // 넓은 폭이다. 좁은 폭의 레일 · 두 열 타일은 화면 캔버스에서 본다.
  BossSchedulerBody: {
    height: 560,
    width: 1200,
    render: () => (
      <BossSchedulerBody
        faq={null}
        caption=""
        filter="all"
        onSelectFilter={noop}
        state={{ kind: 'cards', cards: [card(ADELE, 2), card(KANG_EUNHO, 0)] }}
        onManage={noop}
        onEditBoss={noop}
      />
    ),
  },
} satisfies Cards
