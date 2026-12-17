/**
 * 보스 얼굴 하나 molecule 의 브라우저 판. 원형 아이콘 크롭으로 그림을 찾고, 크롭 배치는 앱과 같은 `lib/image-crop-layout` 으로 푼다. 덮는
 * 배치는 앱의 `expo-image` 대신 `object-fit` · `object-position` 으로 그린다
 */
import { bossPortraitIconArt } from '@maple-routine/core/lib/assets/asset-lookup'

import type { BossPortraitProps } from '../../../src/components/molecules/BossPortrait/BossPortrait'
import { CroppedImage } from '../../image'
import { View } from '../../native'
import { Text } from '../atoms/Text'

export function BossPortrait(props: BossPortraitProps): React.JSX.Element {
  const size = props.size ?? 40
  const shapeClass = props.shape === 'square' ? 'rounded-lg' : 'rounded-full'
  const { image, crop } = bossPortraitIconArt(props.portraitAssetId)

  if (image === null) {
    return (
      <View
        testID="boss-portrait"
        aria-label={props.label}
        style={{ width: size, height: size }}
        className={`shrink-0 items-center justify-center bg-surface-2 ${shapeClass}`}
      >
        <Text className="text-xs text-text-muted">?</Text>
      </View>
    )
  }
  return (
    <View testID="boss-portrait" role="img" aria-label={props.label} style={{ width: size, height: size }} className={`shrink-0 overflow-hidden ${shapeClass}`}>
      <CroppedImage source={image} crop={crop} testID="boss-portrait-image" />
    </View>
  )
}
