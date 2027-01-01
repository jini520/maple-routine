/**
 * 체크박스 atom 의 브라우저 판. 꺼진 상자는 고른 테마의 글자색 14% 로 채우고, 그림 카드 위(`onMedia`)에서는 그림 위 글자색으로 채운다
 */
import type { ComponentProps } from 'react'

import { withAlpha } from '@maple-routine/core/lib/color'

import type { CheckBox as AppCheckBox } from '../../../src/components/atoms/CheckBox/CheckBox'
import { View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { CheckIcon } from './Icon'

export function CheckBox(props: ComponentProps<typeof AppCheckBox>): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const ink = props.onMedia === true ? definition.mediaInk : definition.text
  return (
    <View
      testID="checkbox-box"
      className={`h-[18px] w-[18px] items-center justify-center rounded-md${props.checked ? ' bg-primary' : ''}`}
      style={props.checked ? undefined : { backgroundColor: withAlpha(ink, 0.14) }}
    >
      {props.checked && <CheckIcon className="h-3 w-3 text-on-primary" strokeWidth={2.5} aria-hidden />}
    </View>
  )
}
