/**
 * `−` · 숫자 · `+` 고르개 molecule 의 브라우저 판. 크기 표와 버튼 그림자는 앱의 표를 읽고, 그림자는 앱처럼 고른 테마의 그림자 색으로
 * `boxShadowOf` 를 부른다
 */
import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { Stepper as AppStepper } from '../../../src/components/molecules/Stepper/Stepper'
import { STEPPER_BUTTON_SHADOW, STEPPER_SIZES } from '../../../src/components/molecules/Stepper/stepper-sizes'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { MinusIcon, PlusIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

export function Stepper(props: Parameters<typeof AppStepper>[0]): React.JSX.Element {
  const size = STEPPER_SIZES[props.size ?? 'md']
  const { definition } = useThemeAppearance()
  const min = props.min ?? 1
  const canDecrease = props.value > min
  const canIncrease = props.max === undefined || props.value < props.max
  const shadow = boxShadowOf(definition.shadowColor, STEPPER_BUTTON_SHADOW)
  const buttonClass = `${size.button} items-center justify-center rounded-full bg-control-thumb`

  const pressableValue = props.onPressValue !== undefined
  const value = (
    <Text
      testID={pressableValue ? undefined : props.testID}
      className={`text-center ${size.value} ${props.value < min ? 'text-text-disabled' : 'text-text'}`}
      style={TABULAR_NUMS}
    >
      {props.value.toLocaleString()}
    </Text>
  )

  return (
    <View className="shrink-0 flex-row">
      <View testID="stepper-track" className="flex-row items-center rounded-full bg-control-track p-0.5">
        <Pressable
          role="button"
          aria-label={`${props.label} 감소`}
          disabled={!canDecrease}
          onPress={() => props.onChange(props.value - 1)}
          style={{ boxShadow: shadow, opacity: canDecrease ? undefined : 0.4 }}
          className={buttonClass}
        >
          <MinusIcon className={`${size.icon} text-text-muted`} strokeWidth={2.5} aria-hidden />
        </Pressable>

        {pressableValue ? (
          <Pressable testID={props.testID} role="button" aria-label={props.label} onPress={props.onPressValue}>
            {value}
          </Pressable>
        ) : (
          value
        )}

        <Pressable
          role="button"
          aria-label={`${props.label} 증가`}
          disabled={!canIncrease}
          onPress={() => props.onChange(props.value + 1)}
          style={{ boxShadow: shadow, opacity: canIncrease ? undefined : 0.4 }}
          className={buttonClass}
        >
          <PlusIcon className={`${size.icon} text-text-muted`} strokeWidth={2.5} aria-hidden />
        </Pressable>
      </View>
    </View>
  )
}
