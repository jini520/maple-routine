/**
 * 튜토리얼이 가리키는 상자의 브라우저 판. 앱은 상자를 등록해 재고, 브라우저 판은 이름을 속성으로 달아 튜토리얼 층이 찾는다. 앱에서 목록의 한
 * 줄만 가리키는 상자도 줄마다 이름을 단다. 층이 첫 줄을 고른다
 */
import type { TutorialAnchor as AnchorName } from '@maple-routine/core/features/tutorial/steps'

import { View, type ViewProps } from './native'

/** @example <TutorialAnchor name="boss-manage-save">{button}</TutorialAnchor> */
export function TutorialAnchor({ name, ...props }: ViewProps & { readonly name: AnchorName }): React.JSX.Element {
  return <View data-tutorial={name} {...props} />
}
