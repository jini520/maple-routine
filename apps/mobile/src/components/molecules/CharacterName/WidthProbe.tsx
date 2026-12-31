import { View, type LayoutChangeEvent } from 'react-native'

import { Text } from '../../atoms'
import { measuredWidths, widthKeyOf } from './name-widths'
import type { NameTextStyle } from './use-name-lines'

/** 재는 상자의 폭. 가장 넓은 이름도 한 줄로 재도록 넉넉히 */
const PROBE_WIDTH = 1000

/**
 * 폭을 잴 글자들을 그리는 보이지 않는 상자. 크기가 0 인 상자가 잘라서 화면과 배치에 아무것도 남기지 않는다.
 *
 * 다 재면 `onDone` 을 부른다. 화면이 그때 다시 그려 이름을 나눈다.
 */
export function WidthProbe(props: {
  texts: readonly string[]
  textStyle: NameTextStyle
  /** 지금 글자 크기 배수. 상한을 이미 넣은 값이다 */
  scale: number
  onDone: () => void
}): React.JSX.Element {
  const { className, maxScale } = props.textStyle
  const keyOf = (text: string): string => widthKeyOf(className, props.scale, text)
  const onLayout = (text: string) => (event: LayoutChangeEvent) => {
    measuredWidths.set(keyOf(text), event.nativeEvent.layout.width)
    if (props.texts.every((one) => measuredWidths.has(keyOf(one)))) props.onDone()
  }
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden' }}
    >
      <View style={{ width: PROBE_WIDTH, alignItems: 'flex-start' }}>
        {props.texts.map((text) => (
          <Text
            key={text}
            testID="character-name-probe"
            numberOfLines={1}
            className={className}
            maxScale={maxScale}
            onLayout={onLayout(text)}
          >
            {text}
          </Text>
        ))}
      </View>
    </View>
  )
}
