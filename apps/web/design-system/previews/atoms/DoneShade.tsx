import { DoneShade } from '../../../src/components/atoms/DoneShade'
import { BossIcon } from '../../../src/components/molecules/BossIcon'
import type { Cards } from '../../card'

const BOSS_KEY = 'bardrix'

/** 보스 추가의 고른 타일(48)과 today 의 끝낸 보스(38)에 놓는 크기 */
const SIZES = [
  { size: 48, checkSize: 22 },
  { size: 38, checkSize: 17 },
] as const

export const cards = {
  DoneShade: {
    height: 90,
    render: () => (
      <div className="flex items-center gap-4">
        {SIZES.map(({ size, checkSize }) => (
          <span key={size} className="relative block overflow-hidden rounded-full">
            <BossIcon bossKey={BOSS_KEY} size={size} shape="circle" />
            <DoneShade checkSize={checkSize} />
          </span>
        ))}
      </div>
    ),
  },
} satisfies Cards
