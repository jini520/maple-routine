/**
 * 켜고 끄는 스위치 atom 의 브라우저 판. 앱이 안드로이드에서 직접 그리는 트랙과 손잡이를 그린다. iOS 의 시스템 스위치는 웹 구현이 없다
 */
import type { SwitchProps } from '../../../src/components/atoms/Switch/Switch'
import { Pressable, View } from '../../native'

/** 크기 두 벌의 치수. `travel` 은 `트랙 폭 − 손잡이 − 2` 다 */
const SWITCH_SIZE = {
  sm: { track: 'h-4 w-7', knob: 'h-3 w-3', travel: 14 },
  md: { track: 'h-6 w-11', knob: 'h-5 w-5', travel: 22 },
} as const

export function Switch(props: SwitchProps): React.JSX.Element {
  const size = SWITCH_SIZE[props.size ?? 'md']
  return (
    <Pressable
      role="switch"
      aria-checked={props.on}
      aria-label={props.label}
      onPress={props.onToggle}
      className={`shrink-0 flex-row items-center ${props.className ?? ''}`}
    >
      {props.children}
      <View
        testID="switch-track"
        className={`${size.track} shrink-0 flex-row items-center rounded-full ${props.on ? 'bg-primary' : 'bg-surface-2'}`}
      >
        <View testID="switch-knob" className={`${size.knob} rounded-full bg-surface`} style={{ transform: [{ translateX: props.on ? size.travel : 2 }] }} />
      </View>
    </Pressable>
  )
}
