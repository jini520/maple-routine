/**
 * 로그인 화면의 로그인 뒤 받기를 마칠 때까지 띄우는 진행 모달의 브라우저 판.
 *
 * 앱은 로그인 뒤 받기 스토어의 상태를 읽는다. 브라우저 판은 그 값을 장면 값으로 받는다
 */
import { signInPullRowsOf, type SignInPullState } from '@maple-routine/core/features/server-sync/sign-in-pull-progress'

import { View } from '../../native'
import { CloudDownloadIcon } from '../../parts/atoms/Icon'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { Modal } from '../../parts/organisms/Modal'
import { LockStepRow } from '../LockStepRow'

/** 로그인 뒤 받기 장면 하나의 값. 앱의 로그인 뒤 받기 스토어가 드는 것이다 */
export interface SignInPullLockScene {
  /** 모달의 단계. `idle` 이면 그리지 않고, `login` 은 첫 줄을 확인하는 중, `failed` 는 받다가 멈춘 상태 */
  readonly phase: SignInPullState['phase']
  /** 첫 줄의 로그인. `nexon` 이면 넥슨 로그인 확인, `key` 면 API 키 확인 */
  readonly method: SignInPullState['method']
}

function noop(): void {}

function Progress(props: { state: SignInPullLockScene }): React.JSX.Element {
  return (
    <View className="gap-4">
      <ModalHeader icon={CloudDownloadIcon} tone="primary" title="기록을 받고 있어요" description="다 받으면 앱이 열려요" />

      <View className="gap-1.5">
        {signInPullRowsOf(props.state).map((row, index) => (
          <LockStepRow
            key={row.label}
            testID={`sign-in-pull-step-${index}`}
            label={row.label}
            state={row.status}
            right={row.status === 'wait' ? '대기' : undefined}
          />
        ))}
      </View>
    </View>
  )
}

export function SignInPullLock(props: { readonly scene: SignInPullLockScene }): React.JSX.Element | null {
  const state = props.scene
  if (state.phase === 'idle') return null
  const failed = state.phase === 'failed'

  return (
    <Modal onClose={noop} testId="sign-in-pull-lock" align="center">
      <Modal.Card close={failed ? { onPress: noop } : undefined}>
        {failed ? (
          <ErrorState
            title="기록을 받지 못했습니다"
            description="네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 앱을 열고 뒤에서 이어 받습니다."
            action={{ label: '다시 시도', onClick: noop }}
          />
        ) : (
          <Progress state={state} />
        )}
      </Modal.Card>
    </Modal>
  )
}
