/**
 * 기간 이동 줄 molecule 의 브라우저 판. control-track 캡슐 위에 surface 원 화살표가 얹히고 기간 이름과 날짜가 가운데에 한 줄로 선다. 태블릿은 폭이 정해져 있다
 */
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PeriodStepper as AppPeriodStepper, PeriodStepperArrow } from '../../../src/components/molecules/PeriodStepper/PeriodStepper'
import { stepperWidthStyle } from '../../../src/components/molecules/PeriodStepper/stepper-width'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

function Arrow(props: { arrow: PeriodStepperArrow; icon: typeof ChevronLeftIcon }): React.JSX.Element {
  const Icon = props.icon
  const disabled = props.arrow.disabled === true
  return (
    <Pressable
      role="button"
      aria-label={props.arrow.label}
      disabled={disabled}
      onPress={props.arrow.onPress}
      className={`h-8 w-8 items-center justify-center rounded-full bg-surface${disabled ? ' opacity-30' : ''}`}
    >
      <Icon className="h-4 w-4 text-text" strokeWidth={2} aria-hidden />
    </Pressable>
  )
}

export function PeriodStepper(props: Parameters<typeof AppPeriodStepper>[0]): React.JSX.Element {
  const layout = useDesignLayout()
  return (
    <View
      testID={props.testID}
      className="my-3 flex-row items-center gap-1 rounded-full bg-control-track p-1"
      style={stepperWidthStyle(layout)}
    >
      {props.jumpBack !== undefined && <Arrow arrow={props.jumpBack} icon={ChevronsLeftIcon} />}
      <Arrow arrow={props.prev} icon={ChevronLeftIcon} />
      <View className="min-w-0 flex-1 flex-row items-baseline justify-center">
        {props.year != null && (
          <Text testID={props.yearTestID} className="mr-1 text-11 text-text-muted" style={TABULAR_NUMS}>
            {props.year}
          </Text>
        )}
        <Text testID={props.labelTestID} numberOfLines={1} className="shrink-0 text-sm font-bold text-text">
          {props.primary}
        </Text>
        {props.secondary !== props.primary && (
          <Text testID={props.rangeTestID} numberOfLines={1} className="ml-1.5 shrink text-11 text-text-muted" style={TABULAR_NUMS}>
            {props.secondary}
          </Text>
        )}
      </View>
      <Arrow arrow={props.next} icon={ChevronRightIcon} />
      {props.jumpForward !== undefined && <Arrow arrow={props.jumpForward} icon={ChevronsRightIcon} />}
    </View>
  )
}
