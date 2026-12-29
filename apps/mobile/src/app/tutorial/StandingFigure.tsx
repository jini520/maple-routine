import { View } from 'react-native'

import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import type { TutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'

import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../today/widgets/RepresentativeFigure'

/** 화면에 그리는 캐릭터의 배율 */
export const FIGURE_SCALE = 1.7

/** 발끝을 `left` · `top` 에 두고 가만히 선 대표 캐릭터 */
export function StandingFigure(props: { figure: TutorialFigure; left: number; top: number; flip: boolean }): React.JSX.Element {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: props.left - FIGURE_WIDTH / 2,
        top: props.top - FIGURE_HEIGHT,
        transformOrigin: 'bottom',
        transform: [{ scaleX: props.flip ? -FIGURE_SCALE : FIGURE_SCALE }, { scaleY: FIGURE_SCALE }],
      }}
    >
      <RepresentativeFigure
        name={props.figure.name}
        imageUrl={props.figure.imageUrl}
        motion={DEFAULT_FIGURE_MOTION}
        unavailable={false}
        active={false}
        ready={false}
        testIdPrefix="tutorial-figure"
      />
    </View>
  )
}
