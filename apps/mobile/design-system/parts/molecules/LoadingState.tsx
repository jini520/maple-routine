/**
 * 불러오는 중 molecule 의 브라우저 판. 카드 가운데에 멈춘 대기 표시와 문구를 세운 것
 */
import type { LoadingStateProps } from '../../../src/components/molecules/LoadingState/LoadingState'
import { Card } from '../atoms/Card'
import { Spinner } from '../atoms/Spinner'
import { Text } from '../atoms/Text'

export function LoadingState(props: LoadingStateProps): React.JSX.Element {
  const isPage = (props.size ?? 'inline') === 'page'
  return (
    <Card testID="loading-state" role="status" className={`items-center justify-center gap-3 p-6${isPage ? ' min-h-[132px]' : ''}`}>
      <Spinner size={isPage ? 32 : 24} />
      <Text className={isPage ? 'text-center text-sm text-text-muted' : 'text-center text-xs text-text-muted'}>{props.message}</Text>
    </Card>
  )
}
