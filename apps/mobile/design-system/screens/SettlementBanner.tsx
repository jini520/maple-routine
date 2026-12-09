/**
 * 넥슨이 결산 중일 때 머리글 바로 아래에 서는 띠 한 줄의 브라우저 판. 누르면 아무 일도 없는 멈춘 장면
 */
import { SETTLEMENT_BANNER_TITLE } from '@maple-routine/core/features/settlement/banner-text'

import { ClockIcon } from '../parts/atoms/Icon'
import { InfoStrip } from '../parts/molecules/InfoStrip'

export function SettlementBanner(props: {
  testID: string
  /** 둘째 줄. 그 화면에서 결산 중에 무엇이 빠지는지를 말한다(`features/settlement/banner-text`) */
  detail: string
  /** 결산 중인 장면이면 `true`. 기본은 결산 중이 아닌 장면이라 아무것도 그리지 않는다 */
  visible?: boolean
}): React.JSX.Element | null {
  if (props.visible !== true) return null

  return (
    <InfoStrip
      testID={props.testID}
      tone="settlement"
      icon={ClockIcon}
      title={SETTLEMENT_BANNER_TITLE}
      detail={props.detail}
      infoLabel="결산이 무엇인지 보기"
      onPressInfo={() => {}}
      closeLabel="결산 안내 닫기"
      onClose={() => {}}
    />
  )
}
