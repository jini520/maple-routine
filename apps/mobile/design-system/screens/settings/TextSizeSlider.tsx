/**
 * 글자 크기 페이지의 네 칸 슬라이더 브라우저 판. 트랙을 단계 수만큼 똑같이 나누고 눈금은 칸 가운데에 선다. 끌기와 햅틱은 없고, 칸을 누르면 그 단계를
 * 알린다
 */
import { TEXT_SIZE_LABELS, TEXT_SIZES } from '@maple-routine/core/lib/text-size'
import type { TextSize } from '@maple-routine/core/types/text-size'

import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'

/** 손잡이 지름. 트랙(높이 24)의 한가운데에 앉는다 */
const THUMB_PX = 22

/** 칸 가운데의 가로 위치(%) */
function stopCenterPercent(index: number): number {
  return ((2 * index + 1) / (2 * TEXT_SIZES.length)) * 100
}

/**
 * 글자 크기 슬라이더
 * @example <TextSizeSlider value="default" onChange={noop} />
 */
export function TextSizeSlider(props: { value: TextSize; onChange: (size: TextSize) => void }): React.JSX.Element {
  const index = TEXT_SIZES.indexOf(props.value)
  const first = stopCenterPercent(0)
  const now = stopCenterPercent(index)

  return (
    <View className="flex-row items-start gap-3.5">
      <Text aria-hidden className="mt-0.5 w-4 text-center text-xs font-semibold text-text-muted">
        가
      </Text>

      <View testID="text-size-track" role="slider" aria-label="글자 크기" className="flex-1">
        <View className="absolute top-2.5 h-1 rounded-full bg-track" style={{ left: `${first}%`, right: `${first}%` }} />
        <View className="absolute top-2.5 h-1 rounded-full bg-primary" style={{ left: `${first}%`, width: `${now - first}%` }} />

        <View className="flex-row">
          {TEXT_SIZES.map((size, i) => (
            <Pressable
              key={size}
              role="button"
              aria-label={TEXT_SIZE_LABELS[size]}
              onPress={() => {
                if (i !== index) props.onChange(size)
              }}
              className="flex-1 items-center gap-2.5"
            >
              <View className="h-6 items-center justify-center">
                <View className={`h-1.5 w-1.5 rounded-full ${i <= index ? 'bg-primary' : 'bg-text-disabled'}`} />
              </View>
              <Text className={`text-xs ${i === index ? 'font-semibold text-text' : 'text-text-muted'}`}>
                {TEXT_SIZE_LABELS[size]}
              </Text>
            </Pressable>
          ))}
        </View>

        <View
          pointerEvents="none"
          className="absolute top-px rounded-full bg-primary shadow-md"
          style={{ width: THUMB_PX, height: THUMB_PX, left: `${now}%`, marginLeft: -THUMB_PX / 2 }}
        />
      </View>

      <Text aria-hidden className="-mt-0.5 w-5 text-center text-lg font-semibold text-text-muted">
        가
      </Text>
    </View>
  )
}
