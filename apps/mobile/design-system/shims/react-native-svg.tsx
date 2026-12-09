/**
 * `react-native-svg` 를 같은 이름의 DOM SVG 요소로 바꾼 것. 앱 디자인 시스템 묶음이 앱의 아이콘 코드를 브라우저에서 그리게 한다.
 * 도형 props 는 DOM 과 이름이 같아서(`strokeWidth` · `fillRule` 등) 그대로 넘기고, RN 에만 있는 `testID` 는 `data-testid` 로, RN 스타일
 * (`transform` 배열 등)은 CSS 로 바꾼다.
 * `lucide-react-native` 는 도형 이름을 대문자로 바꿔 이 모듈에서 찾으므로, lucide 가 쓰는 도형은 모두 둔다
 */
import { createElement, forwardRef, type ReactNode, type SVGProps } from 'react'

import { cssOf } from '../native'

type SvgElementProps = Omit<SVGProps<SVGElement>, 'ref' | 'style'> & { readonly testID?: string; readonly style?: unknown; readonly children?: ReactNode }

function svgElement(tag: string) {
  const Element = forwardRef<SVGElement, SvgElementProps>(function SvgElement({ testID, style, ...props }, ref) {
    const dom: Record<string, unknown> = { ...props, ref }
    if (style !== undefined) dom.style = cssOf(style)
    if (testID !== undefined) dom['data-testid'] = testID
    return createElement(tag, dom)
  })
  Element.displayName = tag
  return Element
}

export const Svg = svgElement('svg')
export const G = svgElement('g')
export const Path = svgElement('path')
export const Circle = svgElement('circle')
export const Ellipse = svgElement('ellipse')
export const Rect = svgElement('rect')
export const Line = svgElement('line')
export const Polyline = svgElement('polyline')
export const Polygon = svgElement('polygon')

export default Svg
