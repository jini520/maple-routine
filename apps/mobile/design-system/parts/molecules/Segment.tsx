/**
 * 세그먼트 molecule 의 브라우저 판. 고른 조각 뒤를 미끄러지는 상자는 고른 조각 자리에 멈춘 장면으로, 고른 조각에 바로 칠한다. 크기 표와
 * 고른 칸의 그림자는 앱의 표를 읽고, 그림자는 앱의 iOS 그림자를 `boxShadowOf` 로 CSS 로 옮긴다
 */
import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import type { Segment as AppSegment } from '../../../src/components/molecules/Segment/Segment'
import { SEGMENT_SIZES, SEGMENT_THUMB_SHADOW } from '../../../src/components/molecules/Segment/segment-sizes'
import { Pressable, View } from '../../native'
import { Text } from '../atoms/Text'

/** 고른 칸의 그림자. 앱의 RN 그림자를 CSS 로 옮긴 것 */
const THUMB_SHADOW = boxShadowOf(SEGMENT_THUMB_SHADOW.shadowColor, {
  opacity: SEGMENT_THUMB_SHADOW.shadowOpacity,
  radius: SEGMENT_THUMB_SHADOW.shadowRadius,
  y: SEGMENT_THUMB_SHADOW.shadowOffset.height,
})

export function Segment<T extends string>(props: Parameters<typeof AppSegment<T>>[0]): React.JSX.Element {
  const size = SEGMENT_SIZES[props.size ?? 'md']
  return (
    <View
      testID="segment"
      className={`flex-row items-center rounded-full bg-control-track p-0.5 ${props.className ?? ''} ${props.disabled === true ? 'opacity-40' : ''}`}
    >
      <View className={`flex-row items-center${props.fill === true ? ' flex-1' : ''}`}>
        {props.options.map((option) => {
          const isSelected = option === props.selected
          const label = props.labelOf === undefined ? option : props.labelOf(option)
          return (
            <Pressable
              key={option}
              role="button"
              aria-label={label}
              disabled={props.disabled}
              onPress={() => {
                if (!isSelected) props.onSelect(option)
              }}
              className={`rounded-full ${size.piece}${props.fill === true ? ' flex-1 items-center' : ''}${isSelected ? ' bg-control-thumb' : ''}`}
              style={isSelected ? { boxShadow: THUMB_SHADOW } : undefined}
            >
              <Text className={`${size.label} ${isSelected ? 'font-semibold text-text' : 'text-control-ink-off'}`}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
