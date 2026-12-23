import { activeDifficultiesNow, bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'

import { FrameScope } from '../../../src/frame/use-frame'
import { BossManageContent } from '../../../src/components/organisms/BossManageModal'
import { BossManageBody } from '../../../src/components/templates/BossManageBody'
import type { Cards } from '../../card'
import { ADELE, DEMO_CHARACTERS } from '../../demo'

const noop = () => undefined

/** fixture 에서 지금 결정석 가격이 높은 주간 보스 넷 */
const WEEKLY: readonly { bossKey: string; difficulty: BossDifficulty }[] = [
  { bossKey: 'bardrix', difficulty: 'extreme' },
  { bossKey: 'limbo', difficulty: 'extreme' },
  { bossKey: 'chosen_seren', difficulty: 'hard' },
  { bossKey: 'guardian_kalos', difficulty: 'extreme' },
]
const SOLO = { partySize: 1, crystal: { myShare: null, sharesTotal: null, splitFeePercent: null, excluded: false } }

const CHARACTERS = DEMO_CHARACTERS.slice(0, 4).map((character) => ({
  ocid: character.ocid,
  name: character.name,
  level: character.level,
  imageUrl: character.imageUrl,
  worldKey: character.worldKey,
  unavailable: false,
}))

function panel() {
  return (
    <BossManageContent
      head={{ name: ADELE.name, level: ADELE.level, imageUrl: ADELE.imageUrl, worldKey: ADELE.worldKey, unavailable: false }}
      showAll={null}
      sections={[
        {
          cycle: 'weekly',
          label: '주간',
          count: `${WEEKLY.length}/12`,
          rows: WEEKLY.map(({ bossKey, difficulty }) => ({
            key: bossKey,
            name: bossNameOf(bossKey, bossKey),
            portraitAssetId: bossPortraitAssetIdOf(bossKey),
            tracked: true,
            dimmed: false,
            difficulty,
            difficulties: activeDifficultiesNow(bossKey),
            party: SOLO,
          })),
        },
      ]}
      onToggle={noop}
      onSelectDifficulty={noop}
      onEditParty={noop}
    />
  )
}

export const cards = {
  // 중간 폭이다. 넓은 폭은 왼쪽 360 카드 목록, 좁은 폭은 한 열 목록과 화면 아래에 붙은 `저장` 이고 화면 캔버스에서 본다.
  BossManageBody: {
    height: 640,
    width: 820,
    render: () => (
      <div data-frame="mid" className="w-[820px] bg-bg p-6">
        <FrameScope value="mid">
          <BossManageBody
            faq={null}
            state={{
              kind: 'ready',
              characters: CHARACTERS,
              selectedOcid: ADELE.ocid,
              onSelect: noop,
              panel: panel(),
              save: { canSave: false, saving: false, onSave: noop },
            }}
          />
        </FrameScope>
      </div>
    ),
  },
} satisfies Cards
