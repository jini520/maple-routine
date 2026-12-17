/**
 * 데이터를 받은 시각 한 줄 molecule 의 브라우저 판. 받은 적이 없어도 높이를 지키는 것은 앱과 같다
 */
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'

import type { DataFreshnessProps } from '../../../src/components/molecules/DataFreshness/DataFreshness'
import { Text } from '../atoms/Text'

export function DataFreshness({ fetchedAt, label }: DataFreshnessProps): React.JSX.Element {
  return (
    <Text testID="data-freshness" className="h-4 text-11 text-text-disabled">
      {label ?? formatFetchedAt(fetchedAt)}
    </Text>
  )
}
