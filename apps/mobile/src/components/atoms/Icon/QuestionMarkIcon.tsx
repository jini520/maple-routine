/**
 * 원 없는 물음표. 좌표는 웹과 같은 `@maple-routine/tokens/icon-paths` 의 `QUESTION_MARK_ICON` 이다.
 *
 * 격자가 물음표에 맞춰 12 라 선이 lucide 보다 두 배로 굵게 그려진다. lucide 아이콘과 같은 줄에 세우지 말 것.
 */
import { QUESTION_MARK_ICON } from '@maple-routine/tokens/icon-paths'
import { Path } from 'react-native-svg'

import { SvgFrame, type IconProps, type SvgGrid } from './icon-base'

const GLYPH_GRID: SvgGrid = { viewBox: QUESTION_MARK_ICON.viewBox, ratio: 1 }

/**
 * 물음표 하나.
 *
 * @example
 * // 보스 드롭 시트의 상자 타일 배지
 * <QuestionMarkIcon className="h-2 w-2 text-primary-ink" aria-hidden />
 */
export function QuestionMarkIcon(props: IconProps): React.JSX.Element {
  return (
    <SvgFrame
      testID="question-mark-icon"
      grid={GLYPH_GRID}
      {...props}
      paint={{
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: props.strokeWidth ?? 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      {QUESTION_MARK_ICON.paths.map((d) => (
        <Path key={d} d={d} />
      ))}
    </SvgFrame>
  )
}
