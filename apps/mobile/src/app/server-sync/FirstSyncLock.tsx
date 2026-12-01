/**
 * 처음 동기화를 마칠 때까지 앱을 가리는 잠금 화면. 게임 데이터 잠금 화면(`GameDataLock`)과 같은 껍데기(`ModalSurface`)를 스크림
 * 위에 띄운다. 게임 데이터를 다 받으면 같은 자리의 패널이 이 패널로 바뀐다.
 *
 * 단계는 받기 · 올리기 둘이다. 받기는 몇 건인지 미리 몰라 스피너만 돌고, 막대와 건수는 처음 올리기 줄 수로 센다.
 */
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { ProgressBar, RefreshCwIcon, Text } from '../../components/atoms'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { ModalSurface } from '../../components/organisms/Modal/Modal'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { LockStepRow } from '../LockStepRow'
import { dismissFirstSyncLock, type FirstSyncLockState } from '@maple-routine/core/features/server-sync/first-sync-lock'
import { retryFirstServerSync } from '@maple-routine/core/features/server-sync/kick'

/** 다시 보낼 때까지 남은 초. 1초마다 다시 센다. 기다리지 않으면 `null`. 0 아래로 내리지 않는다 */
function useSecondsUntil(at: number | null): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (at === null) return
    const timer = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [at])
  return at === null ? null : Math.max(Math.ceil((at - now) / 1_000), 0)
}

function count(done: number, total: number): string {
  return `${done.toLocaleString()} / ${total.toLocaleString()}건`
}

function Progress(props: { state: FirstSyncLockState }): React.JSX.Element {
  const { step, pulled, sent, total, retryAt } = props.state
  const seconds = useSecondsUntil(retryAt)
  const pushing = step === 'push'
  // 받는 동안은 0% 다. 올릴 것이 없으면 곧 열리므로 끝에 둔다.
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
      {/* `나중에 하기` 는 물러나는 길이라 카드 오른쪽 위 X 다. 그 실행에서만 열고 다음 실행에서 다시 잠근다. */}
      <ModalSurface close={failed ? { onPress: dismissFirstSyncLock } : undefined}>
        {failed ? (
          <ErrorState
            title="기록을 동기화하지 못했습니다"
            description="네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 앱을 열고 뒤에서 이어 올립니다."
            action={{ label: '다시 시도', onClick: () => void retryFirstServerSync() }}
          />
        ) : (
          <Progress state={props.state} />
        )}
      </ModalSurface>
    </View>
  )
}
