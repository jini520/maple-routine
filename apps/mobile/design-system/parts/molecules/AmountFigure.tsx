/**
 * 시트의 큰 금액 molecule 의 브라우저 판. 한국어 단위로 접은 금액에서 단위 글자만 한 단계 작게 얹고 오른쪽에 통화를 세운다. 숫자와 단위
 * 사이 틈은 앱처럼 폭만 있는 상자인데, 글자 줄 안에 서야 해서 `inline-block` 으로 그린다
 */
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import type { AmountFigureProps } from '../../../src/components/molecules/AmountFigure/AmountFigure'
import { FIGURE_UNIT_GAP, amountPieces } from '../../../src/components/molecules/AmountFigure/amount-pieces'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { Text } from '../atoms/Text'

export function AmountFigure(props: AmountFigureProps): React.JSX.Element {
  const approximate = props.approximate === true && props.value !== 0
  const digits = `text-right text-2xl font-bold tracking-[-.03em] ${props.value === 0 ? 'text-text-disabled' : 'text-text'}`

  return (
    <View testID={`${props.testID}-figure`}>
      <View className="flex-row items-start gap-1.5">
        <View className="flex-1">
          <Text testID={props.testID} className={digits} style={TABULAR_NUMS}>
            {approximate && <Text className="text-xs font-normal text-text-muted">약 </Text>}
            {amountPieces(formatMesoUnits(props.value)).map(({ text, kind }, index) =>
              kind === 'digits' ? (
                text
              ) : kind === 'gap' ? (
                <span key={index} style={{ display: 'inline-block', width: FIGURE_UNIT_GAP }} />
              ) : (
                <Text key={index} className="text-lg">
                  {text}
                </Text>
              ),
            )}
          </Text>
        </View>
        {/* 앞의 폭 0 짜리 큰 글자가 이 줄의 높이를 정해 숫자와 기준선이 맞는다 */}
        <Text testID={`${props.testID}-unit`} className="shrink-0 text-2xl">
          <Text className="text-2xl" style={{ opacity: 0 }}>
            {'​'}
          </Text>
          <Text className="text-xs text-text-muted">{props.unit}</Text>
        </Text>
      </View>
    </View>
  )
}
