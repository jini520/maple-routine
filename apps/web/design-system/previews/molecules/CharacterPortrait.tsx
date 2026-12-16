import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'

import { CharacterPortrait } from '../../../src/components/molecules/CharacterPortrait'
import type { Cards } from '../../card'
import { ADELE, JINGYEOK_CANNON, KANG_EUNHO, SENA } from '../../demo'

const weekly = (cleared: number) => ({ cleared, total: WEEKLY_BOSS_CLEAR_LIMIT, label: '주간' })

export const cards = {
  CharacterPortrait: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-5">
        <CharacterPortrait imageUrl={ADELE.imageUrl} name={ADELE.name} unavailable={false} clears={weekly(7)} />
        <CharacterPortrait imageUrl={KANG_EUNHO.imageUrl} name={KANG_EUNHO.name} unavailable={false} clears={weekly(12)} />
        <CharacterPortrait imageUrl={SENA.imageUrl} name={SENA.name} unavailable clears={weekly(0)} />
        {/* 계산기 캐릭터 카드. 처치 대신 고른 보스 수를 채운다 */}
        <CharacterPortrait
          imageUrl={JINGYEOK_CANNON.imageUrl}
          name={JINGYEOK_CANNON.name}
          unavailable={false}
          clears={weekly(3)}
          ringLabel={`고른 주간 보스 3 / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
        />
      </div>
    ),
  },
} satisfies Cards
