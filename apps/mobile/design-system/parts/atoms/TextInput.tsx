/**
 * 입력 칸 atom 의 브라우저 판. 플랫폼 상자를 지운 칸에 값을 심고, 자리표시자는 앱처럼 고른 테마의 `textDisabled` 로 칠한다
 */
import type { CSSProperties } from 'react'

import type { TextInputProps } from '../../../src/components/atoms/TextInput/TextInput'
import { cssOf, joinClass } from '../../native'
import { useThemeAppearance } from '../../theme'

export function TextInput({
  value,
  defaultValue,
  placeholder,
  placeholderTextColor,
  multiline,
  editable,
  className,
  style,
  testID,
  ...aria
}: TextInputProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const props = {
    className: joinClass('rn-text rn-input', className),
    style: { ...cssOf(style), '--rn-placeholder': String(placeholderTextColor ?? definition.textDisabled) } as CSSProperties,
    defaultValue: value ?? defaultValue,
    placeholder,
    readOnly: editable === false,
    'data-testid': testID,
    'aria-label': aria['aria-label'],
  }
  return multiline === true ? <textarea {...props} /> : <input {...props} />
}
