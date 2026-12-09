/**
 * 글자 atom 의 브라우저 판. 앱처럼 Pretendard 로 그리고, 앱 설정의 글자 크기 배수는 곱하지 않는다. 줄 수를 주면 그 줄에서 자른다
 */
import type { CSSProperties } from 'react'

import type { TextProps } from '../../../src/components/atoms/Text/Text'
import { cssOf, joinClass } from '../../native'

export function Text({ className, style, numberOfLines, testID, role, children, ...aria }: TextProps): React.JSX.Element {
  const clamp: CSSProperties | undefined =
    numberOfLines === undefined || numberOfLines < 1
      ? undefined
      : { display: '-webkit-box', WebkitLineClamp: numberOfLines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
  return (
    <span
      className={joinClass('rn-text', className)}
      style={{ ...cssOf(style), ...clamp }}
      data-testid={testID}
      role={role}
      aria-hidden={aria['aria-hidden']}
      aria-label={aria['aria-label']}
    >
      {children}
    </span>
  )
}
