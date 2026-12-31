/**
 * 그림을 어둡게 덮고 가운데에 놓는 흰 체크. today 의 끝낸 퀘스트 · 보스와 보스 고르기의 고른 타일이 쓴다.
 *
 * 부모를 꽉 채운다. 둥근 그림이면 부모가 모서리를 자른다.
 */
import { View } from 'react-native'

import { CheckIcon } from '../Icon'
import { DONE_SHADE } from './done-shade'

/** @example <DoneShade testID="schedule-done-check" checkClassName="h-[17px] w-[17px]" /> */
export function DoneShade(props: { testID?: string; checkClassName: string }): React.JSX.Element {
  return (
    <View testID={props.testID} style={{ backgroundColor: DONE_SHADE }} className="absolute inset-0 items-center justify-center">
      <CheckIcon className={`${props.checkClassName} text-white`} strokeWidth={3.5} aria-hidden />
    </View>
  )
}
