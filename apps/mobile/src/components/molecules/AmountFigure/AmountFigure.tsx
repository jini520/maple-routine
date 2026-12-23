/**
 * 시트의 큰 숫자 한 덩어리. 저장 바로 위에 서고 **못 친다**.
 *
 * 금액은 `props.value` 로 받은 것만 그린다. 한국어 단위로 접어(`8억 5천만`) 단위 글자만 한 단계
 * 작게 얹고, 오른쪽에 통화를 세운다.
 */
import { View } from 'react-native'

import { Text } from '../../atoms'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { FIGURE_UNIT_GAP, amountPieces } from './amount-pieces'

export interface AmountFigureProps {
  value: number
  /** 숫자 옆에 서는 통화. `메소` · `메포` · `원`. */
  unit: string
  /** 이름의 뿌리. 덩어리는 `${testID}-figure`, 통화는 `${testID}-unit` 이다. */
  testID: string
  /** 앞에 흐린 `약` 을 붙인다. 0 에는 안 붙는다. */
  approximate?: boolean
}

const OPAQUE_ZERO = { opacity: 0 }

const GAP_STYLE = { width: FIGURE_UNIT_GAP }

export function AmountFigure(props: AmountFigureProps): React.JSX.Element {
  const approximate = props.approximate === true && props.value !== 0
  // `text-2xl` 의 줄 높이 31px 은 `약` 의 `leading-[31px]` 과 같은 수여야 한다(클래스에 보간 불가).
  const digits = `text-right text-2xl font-bold tracking-[-.03em] ${
    props.value === 0 ? 'text-text-disabled' : 'text-text'
  }`

  return (
    <View testID={`${props.testID}-figure`}>
      {/* 기준선이 아니라 **같은 줄 상자**로 맞춘다. */}
      <View className="flex-row items-start gap-1.5">
        <View className="flex-1">
          <Text testID={props.testID} className={digits} style={TABULAR_NUMS}>
            {approximate && (
              // 통화 글자와 같은 크기 · 색이다. 숫자 앞에 서되 숫자를 가리지 않는다. 줄 높이는 숫자와 같다. iOS 는 문단
              // 첫 글자의 줄 높이를 문단 전체에 써서, 제 크기의 줄 높이면 숫자 위가 잘리고 통화가 아래로 밀린다.
              <Text className="text-xs leading-[31px] font-normal text-text-muted">약 </Text>
            )}
            {amountPieces(formatMesoUnits(props.value)).map(({ text, kind }, index) =>
              kind === 'digits' ? (
                text
              ) : kind === 'gap' ? (
                <View key={index} style={GAP_STYLE} />
              ) : (
                <Text key={index} className="text-lg">
                  {text}
                </Text>
              ),
            )}
          </Text>
        </View>

        {/* 앞의 폭 0 짜리 큰 글자가 이 줄의 ascent·descent 를 정해 숫자와 기준선이 맞는다. */}
        <Text testID={`${props.testID}-unit`} className="shrink-0 text-2xl">
          <Text className="text-2xl" style={OPAQUE_ZERO}>{'\u200B'}</Text>
          <Text className="text-xs text-text-muted">{props.unit}</Text>
        </Text>
      </View>
    </View>
  )
}
