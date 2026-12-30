/**
 * 넥슨이 점검 중일 때 머리글 바로 아래에 서는 띠 한 줄의 브라우저 판. 결산 줄과 같은 자리 · 모양 · 색이고, 누르면 아무 일도 없는 멈춘 장면
 */
import { MAINTENANCE_BANNER_DETAIL, MAINTENANCE_BANNER_TITLE } from '@maple-routine/core/features/nexon-maintenance/copy'
import type { NexonMaintenanceScope } from '@maple-routine/core/nexon/errors'

import { WrenchIcon } from '../parts/atoms/Icon'
import { InfoStrip } from '../parts/molecules/InfoStrip'

export function NexonMaintenanceBanner(props: {
  testID: string
  /** 점검 중인 장면의 점검 범위. 기본은 점검이 아닌 장면(`null`)이라 아무것도 그리지 않는다 */
  scope?: NexonMaintenanceScope | null
}): React.JSX.Element | null {
  const scope = props.scope ?? null
  if (scope === null) return null

  return (
    <InfoStrip
      testID={props.testID}
      tone="settlement"
      icon={WrenchIcon}
      title={MAINTENANCE_BANNER_TITLE[scope]}
      detail={MAINTENANCE_BANNER_DETAIL}
      infoLabel="점검이 무엇인지 보기"
      onPressInfo={() => {}}
      closeLabel="점검 안내 닫기"
      onClose={() => {}}
    />
  )
}
