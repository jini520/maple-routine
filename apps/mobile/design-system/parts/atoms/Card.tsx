/**
 * 카드 atom 의 브라우저 판. 테두리 없이 카드 색만 칠한 상자이고, 여백 · 간격은 호출부가 준다
 */
import type { CardProps } from '../../../src/components/atoms/Card/Card'
import { View } from '../../native'

const CARD_CLASS = 'rounded-[14px] bg-surface'

export function Card({ className, ...rest }: CardProps): React.JSX.Element {
  return <View className={className === undefined ? CARD_CLASS : `${CARD_CLASS} ${className}`} {...rest} />
}
