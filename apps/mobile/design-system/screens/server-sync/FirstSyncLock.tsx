/**
 * 처음 동기화를 마칠 때까지 앱을 가리는 잠금 화면의 브라우저 판. 다시 보낼 때까지 남은 초는 장면의 시각으로 센다.
 */
import type { FirstSyncLockState } from '@maple-routine/core/features/server-sync/first-sync-lock'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { View } from '../../native'
import { RefreshCwIcon } from '../../parts/atoms/Icon'
import { ProgressBar } from '../../parts/atoms/ProgressBar'
import { Text } from '../../parts/atoms/Text'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { ModalSurface } from '../../parts/organisms/Modal'
import { LockStepRow } from '../LockStepRow'

function noop(): void {}

/** 다시 보낼 때까지 남은 초. 기다리지 않으면 `null`. 0 아래로 내리지 않는다 */
function useSecondsUntil(at: number | null): number | null {
  const now = useSceneNow()
  return at === null ? null : Math.max(Math.ceil((at - now) / 1_000), 0)
}

function count(done: number, total: number): string {
  return `${done.toLocaleString()} / ${total.toLocaleString()}건`
}

function Progress(props: { state: FirstSyncLockState }): React.JSX.Element {
  const { step, pulled, sent, total, retryAt } = props.state
  const seconds = useSecondsUntil(retryAt)
  const pushing = step === 'push'
  const percent = !pushing || total === null ? 0 : total === 0 ? 100 : Math.floor((sent * 100) / total)

  return (
    <View className="gap-4">
      <ModalHeader
        icon={RefreshCwIcon}
        tone="primary"
        title="기록을 동기화하고 있어요"
        description={seconds === null ? '처음 한 번만 해요. 끝나면 앱이 열려요' : '사람이 많아 차례를 기다리고 있어요'}
      />

      <View className="gap-1.5">
        <LockStepRow
          testID="first-sync-step-pull"
          label="서버 기록 받기"
          state={pushing ? 'done' : 'run'}
          right={pushing && pulled !== null ? `${pulled.toLocaleString()}건` : undefined}
        />
        <LockStepRow
          testID="first-sync-step-push"
          label="기기 기록 올리기"
          state={pushing ? 'run' : 'wait'}
          right={
            !pushing ? '대기' : seconds !== null ? `${seconds}초 뒤 다시` : total === null ? undefined : count(sent, total)
          }
        />
      </View>

      <View className="gap-1.5">
        <ProgressBar percent={percent} aria={{ now: percent, max: 100 }} animated />
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-text" style={TABULAR_NUMS}>
            {total === null ? '' : count(sent, total)}
          </Text>
          <Text className="text-xs font-semibold text-primary-ink" style={TABULAR_NUMS}>
            {`${percent}%`}
          </Text>
        </View>
      </View>
    </View>
  )
}

export function FirstSyncLock(props: { state: FirstSyncLockState }): React.JSX.Element {
  const failed = props.state.phase === 'failed'

  return (
    <View testID="first-sync-lock" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface close={failed ? { onPress: noop } : undefined}>
        {failed ? (
          <ErrorState
            title="기록을 동기화하지 못했습니다"
            description="네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 앱을 열고 뒤에서 이어 올립니다."
            action={{ label: '다시 시도', onClick: noop }}
          />
        ) : (
          <Progress state={props.state} />
        )}
      </ModalSurface>
    </View>
  )
}
