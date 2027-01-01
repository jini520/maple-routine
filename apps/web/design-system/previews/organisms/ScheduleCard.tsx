import { bossPortraitTileArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { gameRules } from '@maple-routine/core/lib/game-rules'
import type { BossDifficulty } from '@maple-routine/core/types'
import { ListChecks, SlidersHorizontal } from 'lucide-react'

import { DifficultyBadge } from '../../../src/components/atoms/DifficultyBadge'
import { ScheduleTile, TileNameLine } from '../../../src/components/molecules/ScheduleTile'
import {
  CardNotice,
  CharacterCardHead,
  CharacterUnavailableNotice,
  GroupHeader,
  ScheduleCard,
  ScheduleCards,
  TileGroup,
  TileGroups,
} from '../../../src/components/organisms/ScheduleCard'
import type { Cards } from '../../card'
import { ADELE, type DemoCharacter, KANG_EUNHO, SENA } from '../../demo'

const noop = () => undefined

/** 주간 처치 수. 이번 주를 막 시작한 0 이다 */
const WEEKLY_COUNT = `0/${gameRules().weeklyBossSelectionLimit}`

/** fixture 에서 지금 결정석 가격이 높은 주간 보스 셋과 월간 보스 */
const WEEKLY_BOSSES: readonly { bossKey: string; difficulty: BossDifficulty }[] = [
  { bossKey: 'bardrix', difficulty: 'extreme' },
  { bossKey: 'limbo', difficulty: 'extreme' },
  { bossKey: 'chosen_seren', difficulty: 'hard' },
]
const MONTHLY_BOSS: { bossKey: string; difficulty: BossDifficulty } = { bossKey: 'black_mage', difficulty: 'extreme' }

function head(character: DemoCharacter, unavailable = false) {
  return (
    <CharacterCardHead
      name={character.name}
      level={character.level}
      imageUrl={character.imageUrl}
      worldKey={character.worldKey}
      unavailable={unavailable}
    />
  )
}

function bossTile(boss: { bossKey: string; difficulty: BossDifficulty }) {
  const name = bossNameOf(boss.bossKey, boss.bossKey)
  return (
    <ScheduleTile
      key={boss.bossKey}
      art={bossPortraitTileArt(bossPortraitAssetIdOf(boss.bossKey))}
      complete={false}
      meta={null}
      action={{ label: name, onPress: noop }}
    >
      <TileNameLine lead={<DifficultyBadge difficulty={boss.difficulty} size="xs" />}>{name}</TileNameLine>
    </ScheduleTile>
  )
}

function bossGroups() {
  return (
    <TileGroups stacked>
      <TileGroup label="월간" count={null} tiles={[bossTile(MONTHLY_BOSS)]} />
      <TileGroup label="주간" count={WEEKLY_COUNT} tiles={WEEKLY_BOSSES.map(bossTile)} />
    </TileGroups>
  )
}

/** 판 목록의 두 판. 하나는 `bossGroups` 의 묶음, 하나는 안내다 */
const SCHEDULE_CARDS: readonly { key: string; character: DemoCharacter; groups: readonly number[] }[] = [
  { key: ADELE.name, character: ADELE, groups: [1, WEEKLY_BOSSES.length] },
  { key: KANG_EUNHO.name, character: KANG_EUNHO, groups: [] },
]

export const cards = {
  GroupHeader: {
    height: 90,
    render: () => (
      <div className="flex w-[320px] flex-col gap-3">
        <GroupHeader label="주간" count={WEEKLY_COUNT} />
        <GroupHeader label="월간" count={null} />
      </div>
    ),
  },
  CardNotice: {
    height: 200,
    render: () => (
      <div className="flex w-[320px] flex-col gap-3">
        <CardNotice icon={ListChecks} title="추적할 보스가 없습니다" description="보스 관리에서 이번에 잡을 보스를 골라주세요" />
        <CardNotice icon={SlidersHorizontal} title="이 조건에 해당하는 보스가 없습니다" description="솔로·파티 필터를 해제하면 전체 보스를 볼 수 있습니다" />
      </div>
    ),
  },
  CharacterUnavailableNotice: {
    height: 130,
    render: () => (
      <div className="w-[320px]">
        <CharacterUnavailableNotice />
      </div>
    ),
  },
  CharacterCardHead: {
    height: 100,
    render: () => (
      <div className="flex items-center gap-6">
        {head(ADELE)}
        {head(KANG_EUNHO)}
        {head(SENA, true)}
      </div>
    ),
  },
  TileGroups: {
    height: 240,
    render: () => <div className="w-[640px]">{bossGroups()}</div>,
  },
  TileGroup: {
    height: 220,
    render: () => <TileGroup label="주간" count={WEEKLY_COUNT} tiles={WEEKLY_BOSSES.map(bossTile)} />,
  },
  ScheduleCards: {
    height: 330,
    width: 1232,
    render: () => (
      <div className="w-[1200px]">
        <ScheduleCards cards={SCHEDULE_CARDS} groupsOf={(card) => card.groups} stacked>
          {(card) => (
            <ScheduleCard head={head(card.character)} manageLabel="보스 관리" onManage={noop}>
              {card.groups.length > 0 ? (
                bossGroups()
              ) : (
                <CardNotice icon={ListChecks} title="추적할 보스가 없습니다" description="보스 관리에서 이번에 잡을 보스를 골라주세요" />
              )}
            </ScheduleCard>
          )}
        </ScheduleCards>
      </div>
    ),
  },
  ScheduleCard: {
    height: 330,
    width: 624,
    render: () => (
      <div className="w-[592px]">
        <ScheduleCard head={head(ADELE)} manageLabel="보스 관리" onManage={noop}>
          {bossGroups()}
        </ScheduleCard>
      </div>
    ),
  },
} satisfies Cards
