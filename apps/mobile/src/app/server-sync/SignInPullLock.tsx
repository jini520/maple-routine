/**
 * 로그인 화면의 로그인 뒤 받기를 마칠 때까지 띄우는 진행 모달. 첫 줄은 로그인 확인이고, 그 뒤로 받는 기록을 묶음 넷으로 보인다.
 *
 * RN `Modal` 로 띄운다. API 키 로그인은 키 입력 시트 위에서 받기 시작해, 셸에 깐 스크림으로는 시트 아래에 깔린다. 바깥 탭과
 * 뒤로가기로 닫히지 않는다. 받다가 멈추면 같은 카드가 실패 패널로 바뀌고 그때만 X 가 선다.
 */
import { View } from 'react-native'

import { CloudDownloadIcon, ProgressBar, Text } from '../../components/atoms'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { LockStepRow } from '../LockStepRow'
import {
  closeSignInPull,
  retrySignInPull,
  signInPullCountOf,
  signInPullPercentOf,
  signInPullRowsOf,
  useSignInPullStore,
  type SignInPullState,
} from '@maple-routine/core/features/server-sync/sign-in-pull-progress'

function Progress(props: { state: SignInPullState }): React.JSX.Element {
  const rows = signInPullRowsOf(props.state)
  const count = signInPullCountOf(props.state)
  const percent = signInPullPercentOf(props.state)

  return (
    <View className="gap-4">
      <ModalHeader icon={CloudDownloadIcon} tone="primary" title="기록을 받고 있어요" description="다 받으면 앱이 열려요" />

      <View className="gap-1.5">
        {rows.map((row, index) => (
          <LockStepRow
            key={row.label}
            testID={`sign-in-pull-step-${index}`}
            label={row.label}
            state={row.status}
            right={row.detail ?? undefined}
          />
        ))}
      </View>

      <View className="gap-1.5">
        <ProgressBar percent={percent} aria={{ now: percent, max: 100 }} animated />
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-text" style={TABULAR_NUMS}>
            {count === null ? '' : `${count.received.toLocaleString()} / ${count.total.toLocaleString()}건`}
          </Text>
          <Text className="text-xs font-semibold text-primary-ink" style={TABULAR_NUMS}>
            {`${percent}%`}
          </Text>
        </View>
      </View>
    </View>
  )
}

export function SignInPullLock(): React.JSX.Element | null {
  const state = useSignInPullStore()
  if (state.phase === 'idle') return null
  const failed = state.phase === 'failed'

  return (
    <Modal onClose={() => {}} testId="sign-in-pull-lock" align="center">
      {/* 닫으면 받은 데까지로 앱을 연다. 물러나는 길이라 카드 오른쪽 위 X 다. */}
      <Modal.Card close={failed ? { onPress: closeSignInPull } : undefined}>
        {failed ? (
          <ErrorState
            title="기록을 받지 못했습니다"
            description="네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 앱을 열고 뒤에서 이어 받습니다."
            action={{ label: '다시 시도', onClick: retrySignInPull }}
          />
        ) : (
          <Progress state={state} />
        )}
      </Modal.Card>
    </Modal>
  )
}
