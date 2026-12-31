/**
 * 그림을 어둡게 덮고 가운데에 흰 체크를 놓는 atom 의 브라우저 판. 덮는 색은 앱의 `done-shade` 를 읽는다
 */
import type { DoneShade as AppDoneShade } from '../../../src/components/atoms/DoneShade/DoneShade'
import { DONE_SHADE } from '../../../src/components/atoms/DoneShade/done-shade'
import { View } from '../../native'
import { CheckIcon } from './Icon'

/** @example <DoneShade testID="schedule-done-check" checkClassName="h-[17px] w-[17px]" /> */
export function DoneShade(props: Parameters<typeof AppDoneShade>[0]): React.JSX.Element {
  return (
    <View testID={props.testID} style={{ backgroundColor: DONE_SHADE }} className="absolute inset-0 items-center justify-center">
      <CheckIcon className={`${props.checkClassName} text-white`} strokeWidth={3.5} aria-hidden />
    </View>
  )
}
