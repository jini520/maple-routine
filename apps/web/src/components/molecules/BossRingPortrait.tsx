import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { bossPortraitIconArt } from '@maple-routine/core/lib/assets/asset-lookup'
import type { BossDifficulty } from '@maple-routine/core/types'
import { DIFFICULTY_BADGE_COLORS } from '@maple-routine/tokens/difficulty-badge'
import { useId } from 'react'

import { CropImage } from '../atoms/CropImage'
import { DifficultyBadge } from '../atoms/DifficultyBadge'

/** 초상을 고리 자리 안쪽에 두는 여백. 그 둘레에 테두리와 칠 두 겹을 두른다 */
export const PORTRAIT_INSET = 6
/** 배지가 고리 정사각 아래로 더 나오는 높이 */
const BADGE_DROP = 6
/** 초상 가장자리에서 고리 중심선까지 */
const RING_OFFSET = 3.75
const RING_BORDER_WIDTH = 3.5
const RING_FILL_WIDTH = 2
/** 배지가 초상 아래쪽에 걸치는 높이 */
const BADGE_OVERLAP = 5

/** 고리 자리의 폭. 초상에 고리를 두를 정사각이다 */
export function bossRingWidth(portraitSize: number): number {
  return portraitSize + PORTRAIT_INSET * 2
}

/** 테두리와 칠 두 겹의 난이도 고리만. 초상 바깥으로 `PORTRAIT_INSET` 만큼 나온 정사각이다. 보스 고르기의 고른 타일이 따로 쓴다 */
export function BossRing({ difficulty, portraitSize }: { readonly difficulty: BossDifficulty; readonly portraitSize: number }) {
  const size = bossRingWidth(portraitSize)
  const center = size / 2
  const radius = portraitSize / 2 + RING_OFFSET
  const colors = DIFFICULTY_BADGE_COLORS[difficulty]
  // 고리마다 다른 id 다. 한 페이지에 같은 id 가 여럿이면 문서가 틀리고, 한 고리를 지우면 남은 고리의 칠이 사라질 수 있다.
  const fillId = useId()
  return (
    <svg aria-hidden="true" width={size} height={size} className="block">
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.gradient[0]} />
          <stop offset="1" stopColor={colors.gradient[1]} />
        </linearGradient>
      </defs>
      <circle cx={center} cy={center} r={radius} fill="none" stroke={colors.border} strokeWidth={RING_BORDER_WIDTH} />
      <circle cx={center} cy={center} r={radius} fill="none" stroke={`url(#${fillId})`} strokeWidth={RING_FILL_WIDTH} />
    </svg>
  )
}

/**
 * 난이도 고리를 두른 보스 초상. 앱의 `BossRingPortrait` 와 같은 치수다. 초상에 난이도 배지의 테두리색과 칠로 고리를 두르고, 아래쪽에
 * 난이도 배지를 걸친다.
 *
 * @example <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label="스우" difficulty="hard" />
 */
export function BossRingPortrait({
  portraitAssetId,
  label,
  difficulty,
  portraitSize = 40,
}: {
  readonly portraitAssetId: string | null
  readonly label: string
  /** `null` 이면 난이도를 모르는 보스라 같은 자리에 초상만 둔다. 자리를 줄이면 옆 고리와 줄이 어긋난다 */
  readonly difficulty: BossDifficulty | null
  readonly portraitSize?: number
}) {
  const size = bossRingWidth(portraitSize)
  return (
    <span
      role="img"
      aria-label={difficulty === null ? label : `${DIFFICULTY_NAME[difficulty]} ${label}`}
      className="relative block shrink-0"
      style={{ width: size, height: size + BADGE_DROP }}
    >
      <span className="absolute" style={{ left: PORTRAIT_INSET, top: PORTRAIT_INSET }}>
        <CropImage
          {...bossPortraitIconArt(portraitAssetId)}
          size={portraitSize}
          className="rounded-full bg-field"
        />
      </span>
      {difficulty === null ? null : (
        <>
          <span className="absolute top-0 left-0">
            <BossRing difficulty={difficulty} portraitSize={portraitSize} />
          </span>
          <span aria-hidden="true" className="absolute -inset-x-1 flex justify-center" style={{ top: PORTRAIT_INSET + portraitSize - BADGE_OVERLAP }}>
            <DifficultyBadge difficulty={difficulty} size="xs" />
          </span>
        </>
      )}
    </span>
  )
}
