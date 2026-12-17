/**
 * today 가 불러오는 중을 말하는 모달의 브라우저 판. 받은 진행 값으로 첫 회차를 불러오는 장면을 그린다
 */
import { LoadingModal } from '../../parts/organisms/LoadingModal'

export function TodayLoadingModal(props: {
  /** 첫 회차를 불러오는 장면의 진행. 기본은 불러오기가 끝난 장면(`undefined`)이라 아무것도 그리지 않는다 */
  loading?: { done: number; total: number }
}): React.JSX.Element | null {
  if (props.loading === undefined) return null

  return <LoadingModal title="체크리스트를 불러오고 있어요" done={props.loading.done} total={props.loading.total} />
}
