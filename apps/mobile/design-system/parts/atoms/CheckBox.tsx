/**
 * 체크박스 atom 의 브라우저 판. 꺼진 상자는 고른 테마의 글자색 14% 로 채우고, 그림 카드 위(`onMedia`)에서는 그림 위 글자색으로 채운다
 */
import type { ComponentProps } from 'react'

import { withAlpha } from '@maple-routine/core/lib/color'

import type { CheckBox as AppCheckBox } from '../../../src/components/atoms/CheckBox/CheckBox'
import { View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { CheckIcon } from './Icon'

const SIZES = {
  sm: { box: 'h-[14px] w-[14px] rounded-[5px]', check: 'h-2.5 w-2.5' },
  md: { box: 'h-[18px] w-[18px] rounded-md', check: 'h-3 w-3' },
} as const

export function CheckBox(props: ComponentProps<typeof AppCheckBox>): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const size = SIZES[props.size ?? 'md']
  const ink = props.onMedia === true ? definition.mediaInk : definition.text
  return (
    <View
      testID="checkbox-box"
      className={`${size.box} items-center justify-center${props.checked ? ' bg-primary' : ''}`}
      style={props.checked ? undefined : { backgroundColor: withAlpha(ink, 0.14) }}
    >
      {props.checked && <CheckIcon className={`${size.check} text-on-primary`} strokeWidth={2.5} aria-hidden />}
    </View>
  )
}
