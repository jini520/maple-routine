/**
 * 눌러서 고르는 값의 배지 브라우저 판. 셋째 테마 면이다
 */
import type { ReactNode } from 'react'

import { Badge } from '../../parts/atoms/Badge'

export function ValueBadge(props: { children: ReactNode }): React.JSX.Element {
  return <Badge variant="third">{props.children}</Badge>
}
