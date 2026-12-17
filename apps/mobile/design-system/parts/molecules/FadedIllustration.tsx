/**
 * 일러스트 카드의 두 부품 molecule 의 브라우저 판. 그림은 카드 왼쪽에서 보이고 오른쪽으로 갈수록 카드 표면색에 덮인다. 크롭 배치는 앱과 같은
 * `lib/image-crop-layout` 으로 풀고, 덮는 배치는 앱의 `expo-image` 대신 `object-fit` · `object-position` 으로 그린다
 */
import type { CSSProperties } from 'react'

import { withAlpha } from '@maple-routine/core/lib/color'

import type { FadedIllustrationProps, IllustratedCardProps } from '../../../src/components/molecules/FadedIllustration/FadedIllustration'
import { VEIL_ALPHAS, VEIL_FILTER as VEIL_FILTER_STEPS, VEIL_LOCATIONS, VEIL_OPACITY } from '../../../src/components/molecules/FadedIllustration/veil'
import { buildMediaScopeVariables } from '../../../src/theme/theme-vars'
import { CroppedImage } from '../../image'
import { useThemeAppearance } from '../../theme'
import { Card } from '../atoms/Card'

/** 앱의 RN `filter` 배열을 CSS `filter` 글로 옮긴 것 */
const VEIL_FILTER = VEIL_FILTER_STEPS.flatMap((step) => Object.entries(step).map(([name, amount]) => `${name}(${amount})`)).join(' ')

const FILL: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' }

export function FadedIllustration(props: FadedIllustrationProps): React.JSX.Element | null {
  const { definition } = useThemeAppearance()
  if (props.source === null) return null

  const locations = VEIL_LOCATIONS[props.variant ?? 'card']
  const veil = props.veilColor ?? definition.mediaSurface
  const stops = VEIL_ALPHAS.map((alpha, index) => `${withAlpha(veil, alpha)} ${locations[index] * 100}%`)

  return (
    <>
      <div data-testid="faded-illustration" aria-hidden style={{ ...FILL, opacity: props.opacity ?? VEIL_OPACITY, filter: VEIL_FILTER }}>
        <CroppedImage source={props.source} crop={props.crop} testID="faded-illustration-image" />
      </div>
      {props.veil === false ? null : (
        <div data-testid="faded-illustration-veil" aria-hidden style={{ ...FILL, backgroundImage: `linear-gradient(to right, ${stops.join(', ')})` }} />
      )}
    </>
  )
}

/** 일러스트가 깔릴 카드. 카드 atom 에 `media-scope` 변수를 얹어 안쪽 색 기준을 바꾼다 */
export function IllustratedCard(props: IllustratedCardProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <Card testID={props.testID} className={props.className} style={buildMediaScopeVariables(definition)}>
      {props.children}
    </Card>
  )
}
