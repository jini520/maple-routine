/**
 * 옅은 원 안에 아이콘 하나를 둔 배지 atom 의 브라우저 판. 지름은 네 단계이고 아이콘은 지름의 절반이다
 */
import type { IconBadgeProps } from '../../../src/components/atoms/IconBadge/IconBadge'
import { View } from '../../native'
import { MapleLeaf } from './Icon'
import { Spinner } from './Spinner'

/** 바탕과 아이콘 색. `muted` 는 꺼진 타일의 회색 */
const TONE = {
  primary: { bg: 'bg-primary-tint', ink: 'text-primary-ink' },
  secondary: { bg: 'bg-secondary-tint', ink: 'text-secondary-ink' },
  third: { bg: 'bg-third-tint', ink: 'text-third-ink' },
  error: { bg: 'bg-error-tint', ink: 'text-error-ink' },
  muted: { bg: 'bg-surface-2', ink: 'text-text-disabled' },
} as const

const SIZE = {
  32: { box: 'h-8 w-8', icon: 'h-4 w-4' },
  40: { box: 'h-10 w-10', icon: 'h-5 w-5' },
  48: { box: 'h-12 w-12', icon: 'h-6 w-6' },
  64: { box: 'h-16 w-16', icon: 'h-8 w-8' },
} as const

export function IconBadge(props: IconBadgeProps): React.JSX.Element {
  const tone = TONE[props.tone ?? 'primary']
  const size = SIZE[props.size]
  const Icon = props.icon
  return (
    <View
      testID={props.testID}
      className={`${size.box} items-center justify-center rounded-full ${tone.bg}${props.className === undefined ? '' : ` ${props.className}`}`}
    >
      {props.busy === true ? (
        <Spinner size={props.size / 2} />
      ) : Icon === 'leaf' ? (
        <MapleLeaf size={props.size / 2} className={tone.ink} aria-hidden />
      ) : (
        Icon !== undefined && <Icon className={`${size.icon} ${tone.ink}`} strokeWidth={1.75} aria-hidden />
      )}
    </View>
  )
}
