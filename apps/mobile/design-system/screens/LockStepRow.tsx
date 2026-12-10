/**
 * 잠금 화면 진행 패널의 단계 한 줄의 브라우저 판.
 */
import type { LockStepRow as AppLockStepRow, LockStepState } from '../../src/app/LockStepRow'
import { View } from '../native'
import { CheckIcon } from '../parts/atoms/Icon'
import { Spinner } from '../parts/atoms/Spinner'
import { InsetRow } from '../parts/molecules/InsetRow'

export type { LockStepState }

export function LockStepRow(props: Parameters<typeof AppLockStepRow>[0]): React.JSX.Element {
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
