/**
 * 고가 드롭 카드 · 보스 행의 오로라 금속빛 organism 의 브라우저 판. 앱과 같은 두 띠(은색 금속 · 오로라 색)를 CSS 의 반복 그라디언트로 겹친다
 *
 * 움직임은 옮기지 않고 두 띠가 경로 가운데에 선 장면을 그린다. 그때 세기가 가장 차분하다(Figma 와 같다). 그래서 앱이 받는 움직임 값
 * (`motion`)은 읽지 않는다
 */
import type { CSSProperties } from 'react'

import { HOLO_METAL } from '@maple-routine/tokens/aurora'

import type { HologramSheen as AppHologramSheen } from '../../../src/components/organisms/HologramSheen/HologramSheen'
import {
  AURORA_LOOP,
  AURORA_OFFSETS,
  METAL_ROTATE_DEG,
  METAL_STOPS,
  OPACITY_FLAT,
  VARIANTS,
} from '../../../src/components/organisms/HologramSheen/holo-bands'
import { View } from '../../native'
import { useThemeAppearance } from '../../theme'

/** 앱은 가로 그라디언트를 돌리고, CSS 는 0° 가 위쪽이라 오른쪽(90°)에서 같은 만큼 돈 방향이다 */
const METAL_ANGLE_DEG = 90 + METAL_ROTATE_DEG

function repeating(angleDeg: number, colors: readonly string[], offsets: readonly number[]): string {
  return `repeating-linear-gradient(${angleDeg}deg, ${colors.map((color, index) => `${color} ${offsets[index]}px`).join(', ')})`
}

/** 오로라 띠는 아래에서 위로 반복한다. 앱의 그라디언트가 아래 끝에서 시작한다 */
const AURORA_IMAGE = repeating(0, AURORA_LOOP, AURORA_OFFSETS)

type HologramSheenProps = Parameters<typeof AppHologramSheen>[0]

/** 앱의 props 를 받는 홀로그램. 움직임 값(`motion`)은 읽지 않아 빼도 된다 */
export function HologramSheen(props: Omit<HologramSheenProps, 'motion'> & Partial<Pick<HologramSheenProps, 'motion'>>): React.JSX.Element {
  const variant = VARIANTS[props.variant]
  const isDark = useThemeAppearance().definition.mode === 'dark'
  const fill: CSSProperties = { position: 'absolute', inset: 0 }

  return (
    <View
      testID={props.testID ?? 'hologram-sheen'}
      pointerEvents="none"
      // `color-dodge` 는 카드 바탕색을 키워 붉은 바탕 테마에서 붉어진다. 검정에 가까운 카드 위의 `screen` 은 효과 층의 색을 따른다. 앱과 같다
      style={{ ...fill, overflow: 'hidden', borderRadius: variant.radius, mixBlendMode: isDark ? 'screen' : 'multiply' }}
    >
      <View style={{ ...fill, opacity: variant.strength * OPACITY_FLAT }}>
        <View style={{ ...fill, isolation: 'isolate' }}>
          <View testID="hologram-metal" style={{ ...fill, backgroundImage: repeating(METAL_ANGLE_DEG, HOLO_METAL[isDark ? 'dark' : 'light'], METAL_STOPS) }} />
          {/* 금속 띠의 밝기 위에 오로라의 색조와 채도를 그대로 얹는다 */}
          <View testID="hologram-aurora" style={{ ...fill, backgroundImage: AURORA_IMAGE, mixBlendMode: 'color' }} />
        </View>
      </View>
    </View>
  )
}
