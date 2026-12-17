/**
 * 서버가 직접 완료를 열어 둔 보스가 있을 때 today 에 서는 띠 한 줄의 브라우저 판. 결산 줄과 같은 규격에 기능의 색이고, 누르면 아무 일도
 * 없는 멈춘 장면
 */
import { CheckCircle2Icon } from '../../parts/atoms/Icon'
import { InfoStrip } from '../../parts/molecules/InfoStrip'

export function ManualCompletionBanner(props: {
  /** 직접 완료를 열어 둔 보스가 있는 장면이면 `true`. 기본은 없는 장면이라 아무것도 그리지 않는다 */
  visible?: boolean
}): React.JSX.Element | null {
  if (props.visible !== true) return null

  return (
    <InfoStrip
      testID="today-manual-completion-banner"
      tone="primary"
      icon={CheckCircle2Icon}
      title="직접 완료할 수 있는 보스가 있어요."
      detail="넥슨이 완료를 주지 않는 보스를 직접 기록할 수 있습니다."
      infoLabel="직접 완료가 무엇인지 보기"
      onPressInfo={() => {}}
      closeLabel="직접 완료 안내 닫기"
      onClose={() => {}}
    />
  )
}
