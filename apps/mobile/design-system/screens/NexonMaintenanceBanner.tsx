/**
 * 넥슨이 점검 중일 때 머리글 바로 아래에 서는 띠 한 줄의 브라우저 판. 결산 줄과 같은 자리 · 모양 · 색이고, 누르면 아무 일도 없는 멈춘 장면
 */
import type { NexonMaintenanceScope } from '@maple-routine/core/nexon/errors'

import { WrenchIcon } from '../parts/atoms/Icon'
import { InfoStrip } from '../parts/molecules/InfoStrip'

const TITLE = {
  game: '메이플스토리 API 점검 중입니다.',
  api: '넥슨 Open API 점검 중입니다.',
} as const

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
      title={TITLE[scope]}
      detail="점검이 끝날 때까지 마지막으로 불러온 정보를 보여 줍니다."
      infoLabel="점검이 무엇인지 보기"
      onPressInfo={() => {}}
      closeLabel="점검 안내 닫기"
      onClose={() => {}}
    />
  )
}
