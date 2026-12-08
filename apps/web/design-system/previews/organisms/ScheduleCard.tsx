import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { gameRules } from '@maple-routine/core/lib/game-rules'
import type { BossDifficulty } from '@maple-routine/core/types'
import { ListChecks, SlidersHorizontal } from 'lucide-react'

import { BossRow } from '../../../src/components/molecules/BossRow'
import {
  CardNotice,
  CharacterCardHead,
  CharacterUnavailableNotice,
  GroupHeader,
  ScheduleCard,
} from '../../../src/components/organisms/ScheduleCard'
import type { Cards } from '../../card'
import { ADELE, type DemoCharacter, KANG_EUNHO, SENA } from '../../demo'

const noop = () => undefined

/** 주간 처치 수. 이번 주를 막 시작한 0 이다 */
const WEEKLY_COUNT = `0/${gameRules().weeklyBossSelectionLimit}`

/** fixture 에서 지금 결정석 가격이 높은 주간 보스 둘과 월간 보스 */
const WEEKLY_BOSSES: readonly { bossKey: string; difficulty: BossDifficulty }[] = [
  { bossKey: 'bardrix', difficulty: 'extreme' },
  { bossKey: 'limbo', difficulty: 'extreme' },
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

function bossRow(boss: { bossKey: string; difficulty: BossDifficulty }) {
  return (
    <BossRow
      key={boss.bossKey}
      name={bossNameOf(boss.bossKey, boss.bossKey)}
      difficulty={boss.difficulty}
      portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
      partySize={1}
      status={null}
      onEdit={noop}
    />
  )
}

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
  ScheduleCard: {
    height: 380,
    render: () => (
      <div className="flex items-start gap-3">
        <div className="w-[320px]">
          <ScheduleCard head={head(ADELE)} manageLabel="보스 관리" onManage={noop}>
            <div className="flex flex-col gap-[13px]">
              <section className="flex flex-col gap-1.5">
                <GroupHeader label="주간" count={WEEKLY_COUNT} />
                {WEEKLY_BOSSES.map(bossRow)}
              </section>
              <section className="flex flex-col gap-1.5">
                <GroupHeader label="월간" count={null} />
                {bossRow(MONTHLY_BOSS)}
              </section>
            </div>
          </ScheduleCard>
        </div>
        <div className="w-[320px]">
          <ScheduleCard head={head(KANG_EUNHO)} manageLabel="보스 관리" onManage={noop}>
            <CardNotice icon={ListChecks} title="추적할 보스가 없습니다" description="보스 관리에서 이번에 잡을 보스를 골라주세요" />
          </ScheduleCard>
        </div>
      </div>
    ),
  },
} satisfies Cards
