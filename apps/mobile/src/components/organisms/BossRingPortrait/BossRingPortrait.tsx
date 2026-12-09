/**
 * 난이도 고리를 두른 보스 초상. 초상에 난이도 배지의 테두리색 · 칠과 같은 고리를 두르고 아래쪽에 난이도 배지를 걸친다.
 *
 * 파티 스케줄의 캐릭터 칸과 통계의 보스별 수입 타일이 같이 쓴다. 따로 그리면 한쪽만 고쳐 고리 모양이 갈린다.
 * 난이도를 합친 보스는 고리와 배지 없이 같은 크기의 자리 같은 곳에 초상만 그린다. 자리를 줄이면 보기를 바꿀 때 높이가 바뀐다.
 */
import { View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg'

import { Badge, difficultyBadgeStyle } from '../../atoms'
import type { BadgeDifficulty } from '../../atoms/Badge/Badge'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import type { BossDifficulty } from '@maple-routine/core/types'
import { BossPortrait } from '../../molecules/BossPortrait/BossPortrait'
import { BADGE_SPILL, PORTRAIT_INSET, bossRingBox } from './boss-ring-box'

/** 초상 가장자리에서 고리 중심선까지 */
const RING_OFFSET = 3.75
const RING_BORDER_WIDTH = 3.5
const RING_FILL_WIDTH = 2
/** 배지가 초상 아래쪽에 걸치는 높이 */
const BADGE_OVERLAP = 5

/**
 * 난이도 고리를 두른 보스 초상. 난이도가 없으면 같은 자리에 초상만 그린다.
 *
 * @example
 * <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={bossShortNameOf(boss.bossKey, boss.bossKey)} difficulty={boss.difficulty as BossDifficulty} portraitSize={portraitSize} badgeMaxScale={badgeMaxScale} />
 */
export function BossRingPortrait(props: {
  portraitAssetId: string | null
  /** 초상의 접근성 이름 */
  label: string
  /** `null` 이면 난이도를 합친 보스라 고리와 배지가 없다 */
  difficulty: BossDifficulty | null
  portraitSize: number
  /** 난이도 배지 글자 배수의 상한. 넘으면 옆 고리의 배지와 겹친다 */
  badgeMaxScale?: number
  /** 고리 자리의 testID. 기본 `boss-ring` */
  testID?: string
}): React.JSX.Element {
  const { portraitSize, difficulty } = props
  const box = bossRingBox(portraitSize)
  return (
    <View testID={props.testID ?? 'boss-ring'} style={box}>
      <View testID="boss-ring-portrait" style={{ position: 'absolute', left: PORTRAIT_INSET, top: PORTRAIT_INSET }}>
        <BossPortrait portraitAssetId={props.portraitAssetId} label={props.label} size={portraitSize} />
      </View>
      {difficulty !== null && (
        <>
          <Ring difficulty={difficulty as BadgeDifficulty} portraitSize={portraitSize} />
          <View
            testID="boss-ring-badge"
            style={{
              position: 'absolute',
              left: -BADGE_SPILL,
              right: -BADGE_SPILL,
              top: PORTRAIT_INSET + portraitSize - BADGE_OVERLAP,
            }}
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

/** 테두리와 칠 두 겹의 고리 */
function Ring(props: { difficulty: BadgeDifficulty; portraitSize: number }): React.JSX.Element {
  const size = bossRingBox(props.portraitSize).width
  const center = size / 2
  const radius = props.portraitSize / 2 + RING_OFFSET
  const { gradient, border } = difficultyBadgeStyle(props.difficulty)
  // 그라데이션 id 를 난이도로 짓는다. 같은 id 를 다른 고리와 나눠 써도 칠이 같아서 어긋날 일이 없다.
  const fillId = `ring-fill-${props.difficulty}`
  return (
    <Svg testID="boss-ring-stroke" width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Defs>
        <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gradient[0]} />
          <Stop offset="1" stopColor={gradient[1]} />
        </LinearGradient>
      </Defs>
      <Circle
        testID="boss-ring-border"
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={border.borderColor as string}
        strokeWidth={RING_BORDER_WIDTH}
      />
      <Circle cx={center} cy={center} r={radius} fill="none" stroke={`url(#${fillId})`} strokeWidth={RING_FILL_WIDTH} />
    </Svg>
  )
}
