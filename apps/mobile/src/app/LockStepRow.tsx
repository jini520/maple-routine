/**
 * 잠금 화면 진행 패널의 단계 한 줄. 게임 데이터 잠금 화면과 처음 동기화 잠금 화면이 함께 쓴다. 두 패널이 같은 자리에서 바뀌므로 줄의
 * 모양이 같아야 한다.
 */
import { View } from 'react-native'

import { CheckIcon, Spinner } from '../components/atoms'
import { InsetRow } from '../components/molecules/InsetRow/InsetRow'

export type LockStepState = 'done' | 'run' | 'wait'

export function LockStepRow(props: { testID: string; label: string; state: LockStepState; right?: string }): React.JSX.Element {
  return (
    <InsetRow
      testID={`${props.testID}-${props.state}`}
      leading={
        props.state === 'done' ? (
          <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-primary">
            <CheckIcon className="h-3 w-3 text-on-primary" strokeWidth={2.5} aria-hidden />
          </View>
        ) : props.state === 'run' ? (
          <Spinner size={18} />
        ) : (
          <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
        )
      }
      label={props.label}
      value={props.right}
      valueClassName={
        props.state === 'run'
          ? 'text-xs font-semibold text-text'
          : props.state === 'done'
            ? 'text-xs text-text-muted'
            : 'text-xs text-text-disabled'
      }
    />
  )
}
