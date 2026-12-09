import { ListChecks } from 'lucide-react'

import { MasonryGrid } from '../../../src/components/organisms/MasonryGrid'
import { CardNotice, CharacterCardHead, ScheduleCard } from '../../../src/components/organisms/ScheduleCard'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'

const noop = () => undefined

export const cards = {
  MasonryGrid: {
    height: 420,
    width: 1232,
    render: () => (
      <MasonryGrid
        items={DEMO_CHARACTERS.map((character) => ({
          key: character.ocid,
          span: 1,
          estimate: 161,
          render: () => (
            <ScheduleCard
              head={
                <CharacterCardHead
                  name={character.name}
                  level={character.level}
                  imageUrl={character.imageUrl}
                  worldKey={character.worldKey}
                  unavailable={false}
                />
              }
              manageLabel="보스 관리"
              onManage={noop}
            >
              <CardNotice icon={ListChecks} title="추적할 보스가 없습니다" description="보스 관리에서 이번에 잡을 보스를 골라주세요" />
            </ScheduleCard>
          ),
        }))}
      />
    ),
  },
} satisfies Cards
