/**
 * 우리 서버를 점검하는 동안 앱을 가리는 잠금 화면의 브라우저 판.
 */
import { formatMaintenanceUntil } from '@maple-routine/core/features/server-maintenance/format'

import type { ServerMaintenanceLockProps } from '../../../src/app/server-maintenance/ServerMaintenanceLock'
import { View } from '../../native'
import { WrenchIcon } from '../../parts/atoms/Icon'
import { InsetRow } from '../../parts/molecules/InsetRow'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { ModalSurface } from '../../parts/organisms/Modal'

export type { ServerMaintenanceLockProps }

export function ServerMaintenanceLock(props: ServerMaintenanceLockProps): React.JSX.Element {
  return (
    <View testID="server-maintenance-lock" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface>
        <View className="gap-4">
          <ModalHeader
            icon={WrenchIcon}
            tone="primary"
            title="서버 점검 중입니다"
            description="점검이 끝나면 자동으로 다시 열립니다"
          />
          {props.until !== null && <InsetRow label="종료 예정" value={formatMaintenanceUntil(props.until)} />}
        </View>
      </ModalSurface>
    </View>
  )
}
