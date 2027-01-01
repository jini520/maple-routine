import { Image as CoverImage } from 'expo-image'
import { Image } from 'react-native'

import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { imageNaturalSize } from '../../../lib/image-aspect'
import { imageCropStyle, resolveImageCropLayout } from '../../../lib/image-crop-layout'

/**
 * 컨텐츠 줄 앞의 작은 그림. 크기 · 모서리 · 바탕은 감싸는 상자가 정하고, 상자가 `overflow-hidden` 으로 자른다.
 *
 * @example <ContentIconImage testID="shared-icon-image" image={icon.image} crop={icon.crop} />
 */
export function ContentIconImage(props: { testID: string; image: ImageAssetRef; crop: ImageCrop }): React.JSX.Element {
  const layout = resolveImageCropLayout(props.crop, imageNaturalSize(props.image))

  return layout.kind === 'cover' ? (
    <CoverImage testID={props.testID} source={props.image} contentFit="cover" contentPosition={layout.position} style={imageCropStyle(layout)} />
  ) : (
    <Image testID={props.testID} source={props.image} resizeMode="stretch" style={imageCropStyle(layout)} />
  )
}
