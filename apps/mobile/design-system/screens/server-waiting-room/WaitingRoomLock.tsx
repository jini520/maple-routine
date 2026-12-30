/**
 * 서버가 바빠 차례를 기다리는 동안 앱을 덮는 대기실의 브라우저 판.
 */
import { formatWaitEta } from '@maple-routine/core/features/server-waiting-room/eta'

import { INSET_ROW_CLASS } from '../../../src/components/molecules/InsetRow/inset-row-class'
import type { WaitingRoomLockProps } from '../../../src/app/server-waiting-room/WaitingRoomLock'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { UsersIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { ModalSurface } from '../../parts/organisms/Modal'

export type { WaitingRoomLockProps }

export function WaitingRoomLock(props: WaitingRoomLockProps): React.JSX.Element {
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
