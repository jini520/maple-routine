/**
 * 난이도 고리를 두른 보스 초상 organism 의 브라우저 판. 고리는 앱의 `react-native-svg` 그라디언트 자리에 DOM SVG 그라디언트로 그리고, 치수는
 * 앱의 `boss-ring-box` 를 읽는다
 */
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'

import type { BadgeDifficulty } from '../../../src/components/atoms/Badge/Badge'
import { difficultyBadgeStyle } from '../../../src/components/atoms/Badge/variants'
import type {
  BossRing as AppBossRing,
  BossRingPortrait as AppBossRingPortrait,
} from '../../../src/components/organisms/BossRingPortrait/BossRingPortrait'
import {
  BADGE_OVERLAP,
  BADGE_SPILL,
  PORTRAIT_INSET,
  RING_BORDER_WIDTH,
  RING_FILL_WIDTH,
  RING_OFFSET,
  bossRingBox,
} from '../../../src/components/organisms/BossRingPortrait/boss-ring-box'
import { View } from '../../native'
import { Badge } from '../atoms/Badge'
import { BossPortrait } from '../molecules/BossPortrait'

/**
 * 난이도 고리를 두른 보스 초상. 난이도가 없으면 같은 자리에 초상만 그린다
 * @example <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf('bardrix')} label="발드릭스" difficulty="hard" portraitSize={40} />
 */
export function BossRingPortrait(props: Parameters<typeof AppBossRingPortrait>[0]): React.JSX.Element {
  const { portraitSize, difficulty } = props
  const box = bossRingBox(portraitSize)
  return (
    <View testID={props.testID ?? 'boss-ring'} style={box}>
      <View testID="boss-ring-portrait" style={{ position: 'absolute', left: PORTRAIT_INSET, top: PORTRAIT_INSET }}>
        <BossPortrait portraitAssetId={props.portraitAssetId} label={props.label} size={portraitSize} />
      </View>
      {difficulty !== null && (
        <>
          <BossRing difficulty={difficulty} portraitSize={portraitSize} />
          <View
            testID="boss-ring-badge"
            style={{ position: 'absolute', left: -BADGE_SPILL, right: -BADGE_SPILL, top: PORTRAIT_INSET + portraitSize - BADGE_OVERLAP }}
            className="items-center"
          >
            <Badge variant={difficulty as BadgeDifficulty} size="xs" maxScale={props.badgeMaxScale}>
              {DIFFICULTY_NAME[difficulty] ?? difficulty}
            </Badge>
          </View>
        </>
      )}
    </View>
  )
}

/** 테두리와 칠 두 겹의 난이도 고리만. 보스 고르기의 고른 타일이 따로 쓴다 */
export function BossRing(props: Parameters<typeof AppBossRing>[0]): React.JSX.Element {
  const size = bossRingBox(props.portraitSize).width
  const center = size / 2
  const radius = props.portraitSize / 2 + RING_OFFSET
  const { gradient, border } = difficultyBadgeStyle(props.difficulty as BadgeDifficulty)
  // 그라데이션 id 를 난이도로 짓는다. 같은 id 를 다른 고리와 나눠 써도 칠이 같아서 어긋날 일이 없다
  const fillId = `ring-fill-${props.difficulty}`
  return (
    <svg data-testid="boss-ring-stroke" width={size} height={size} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}>
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={gradient[0]} />
          <stop offset="1" stopColor={gradient[1]} />
        </linearGradient>
      </defs>
      <circle
        data-testid="boss-ring-border"
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={border.borderColor as string}
        strokeWidth={RING_BORDER_WIDTH}
      />
      <circle cx={center} cy={center} r={radius} fill="none" stroke={`url(#${fillId})`} strokeWidth={RING_FILL_WIDTH} />
    </svg>
  )
}
