import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import type { BossDifficulty } from '@maple-routine/core/types'
import { DIFFICULTY_BADGE_COLORS } from '@maple-routine/tokens/difficulty-badge'

/** 여백. 테두리 안쪽까지 잰 값이라 테두리 폭을 빼서 쓴다. 빼지 않으면 테두리가 굵은 익스트림만 커진다 */
const SIZES = {
  md: { padX: 8, padY: 2, text: 'text-xs' },
  sm: { padX: 5, padY: 1, text: 'text-chip-sm' },
  xs: { padX: 6, padY: 2, text: 'text-chip-xs tracking-[.03em]' },
} as const

/**
 * 보스 난이도 배지. 앱의 `Badge` 와 같은 색(`packages/tokens/difficulty-badge.ts`)이다. `md` 는 난이도 고르기 팝오버의 칩, `sm` 은 줄 안의
 * 이름 위, `xs` 는 보스 고리 아래에 건다.
 *
 * @example <DifficultyBadge difficulty="hard" size="sm" />
 */
export function DifficultyBadge({ difficulty, size }: { readonly difficulty: BossDifficulty; readonly size: keyof typeof SIZES }) {
  const colors = DIFFICULTY_BADGE_COLORS[difficulty]
  const box = SIZES[size]
  const inset = colors.borderWidth
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full font-bold whitespace-nowrap ${box.text}`}
      style={{
        padding: `${Math.max(0, box.padY - inset)}px ${box.padX - inset}px`,
        backgroundImage: `linear-gradient(${colors.gradient[0]}, ${colors.gradient[1]})`,
        border: `${inset}px solid ${colors.border}`,
        color: colors.ink,
        textShadow: colors.shadow === null ? undefined : `0 1px 1px ${colors.shadow}`,
      }}
    >
      {DIFFICULTY_NAME[difficulty]}
    </span>
  )
}
