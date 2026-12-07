/**
 * 이 화면의 데이터가 언제 것인가를 말하는 한 줄. 제목 줄 바로 아래에 선다.
 *
 * **받은 적이 없어도 자리를 지킨다.** 글자만 비고 높이는 그대로다. 값이 들어오는 순간 줄이
 * 생기면 헤더가 16 만큼 내려앉고, 그 아래 화면 전체가 한 번 밀린다. 콜드 스타트 첫 진입에서
 * 실제로 일어난다.
 *
 * 그리는 곳은 `PageHeaderTitleRow` 하나다. 값이 없는 화면도 이 줄을 빈 채로 그려서 탭을 오갈
 * 때 제목이 안 뛴다.
 *
 * 값을 프롭으로 받는다. 스토어를 여기서 읽으면 `components/` 가 `features/` 를 알게 되고
 * 그 방향은 계층 테스트가 막는다.
 */
import { Text } from '../../atoms'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'

export interface DataFreshnessProps {
  /** 마지막으로 데이터를 부른 시각(ISO 8601). */
  fetchedAt: string | null | undefined
  /** 시각 대신 적는 글자. 하루 한 번 나오는 값은 받은 시각이 아니라 값의 날짜(`11/14 기준`)를 적는다 */
  label?: string
}

export function DataFreshness({ fetchedAt, label }: DataFreshnessProps): React.JSX.Element {
  return (
    <Text testID="data-freshness" className="h-4 text-11 text-text-disabled" maxScale={1}>
      {label ?? formatFetchedAt(fetchedAt)}
    </Text>
  )
}
