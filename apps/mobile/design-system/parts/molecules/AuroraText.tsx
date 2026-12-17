/**
 * 오로라 그라디언트 글자 molecule 의 브라우저 판. 앱은 글자를 마스크로 써서 그라디언트를 자르고, 브라우저는 글자 atom 과 같은 `rn-text`
 * 상자의 바탕을 `background-clip: text` 로 글자 모양만 남긴다
 */
import type { CSSProperties, ComponentProps } from 'react'

import { AURORA_TEXT } from '@maple-routine/tokens/aurora'

import type { AuroraText as AppAuroraText } from '../../../src/components/molecules/AuroraText/AuroraText'
import { cssOf, joinClass } from '../../native'
import { useThemeAppearance } from '../../theme'

/** 그라디언트를 글자 모양으로 자르는 칠. 글자색을 비워야 바탕이 보인다 */
function auroraPaint(colors: readonly string[]): CSSProperties {
  return {
    backgroundImage: `linear-gradient(to right, ${colors.join(', ')})`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
  }
}

export function AuroraText(props: ComponentProps<typeof AppAuroraText>): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <span
      className={joinClass('rn-text', props.className)}
      style={{ ...cssOf(props.style), ...auroraPaint(AURORA_TEXT[definition.mode]) }}
      data-testid={props.testID}
    >
      {props.children}
    </span>
  )
}
