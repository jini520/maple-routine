/**
 * 서버가 바빠 차례를 기다리는 동안 앱을 덮는 대기실. 점검 잠금(`ServerMaintenanceLock`)과 같은 패널.
 *
 * 아래 화면을 내리지 않고 트리 안에서 덮는다. 차례가 오면 쓰던 화면과 적던 입력이 그대로 있다. 버튼이 없다. 차례는
 * `features/server-waiting-room/store` 가 다시 물어 정한다.
 */
import { useEffect } from 'react'
import { View } from 'react-native'

import { formatWaitEta } from '@maple-routine/core/features/server-waiting-room/eta'
import { holdTutorial } from '@maple-routine/core/features/tutorial/store'

import { Text, UsersIcon } from '../../components/atoms'
import { INSET_ROW_CLASS } from '../../components/molecules/InsetRow/inset-row-class'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { ModalSurface } from '../../components/organisms/Modal/Modal'
import { TABULAR_NUMS } from '../../constants/style/text-styles'

export interface WaitingRoomLockProps {
  /** 앞에서 기다리는 기기 수 */
  ahead: number
  /** 서버가 어림한 남은 초 */
  etaSeconds: number
}

export function WaitingRoomLock(props: WaitingRoomLockProps): React.JSX.Element {
  useEffect(() => holdTutorial(), [])

  return (
    <View testID="waiting-room-lock" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface>
        <View className="gap-4">
          <ModalHeader
            icon={UsersIcon}
            tone="primary"
            title="차례를 기다리고 있어요"
            description="사람이 많아 잠시 기다려주세요. 차례가 오면 자동으로 열려요"
          />
          <View className={`items-center gap-0.5 ${INSET_ROW_CLASS}`}>
            <Text className="text-xs text-text-muted">앞에</Text>
            <View className="flex-row items-baseline gap-0.5">
              <Text className="text-2xl font-bold text-text" style={TABULAR_NUMS}>
                {props.ahead.toLocaleString()}
              </Text>
              <Text className="text-xs text-text">명</Text>
            </View>
            <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
              {formatWaitEta(props.etaSeconds)}
            </Text>
          </View>
        </View>
      </ModalSurface>
    </View>
  )
}
