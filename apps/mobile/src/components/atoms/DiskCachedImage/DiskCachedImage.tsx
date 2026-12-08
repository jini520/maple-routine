/**
 * 주소로 받는 그림. 받은 그림을 기기 디스크에 남기고, 못 받으면 다시 받는다.
 *
 * 넥슨 캐릭터 그림 응답에는 캐시 헤더가 없어서, HTTP 캐시에 맡기면 그릴 때마다 서버에 다시 요청한다. 앱이 백그라운드에서
 * 돌아온 직후 그 요청이 실패하면 빈 칸이 남았다. `expo-image` 의 디스크 캐시는 응답 헤더와 상관없이 주소를 열쇠로 남긴다.
 */
import { Image, type ImageContentFit, type ImageStyle } from 'expo-image'
import type { StyleProp } from 'react-native'

import { useRetryAfterFailure } from '../../../hooks/useRetryAfterFailure'

export interface DiskCachedImageProps {
  readonly uri: string
  readonly style?: StyleProp<ImageStyle>
  readonly contentFit?: ImageContentFit
  readonly blurRadius?: number
  readonly accessibilityLabel?: string
  readonly testID?: string
}

export function DiskCachedImage(props: DiskCachedImageProps): React.JSX.Element {
  const retry = useRetryAfterFailure()

  return (
    <Image
      // 주소가 같으면 `expo-image` 는 다시 받지 않는다. 새 요소로 세워야 못 받은 그림을 다시 받는다.
      key={retry.attempt}
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel}
      source={{ uri: props.uri }}
      cachePolicy="memory-disk"
      contentFit={props.contentFit}
      blurRadius={props.blurRadius}
      style={props.style}
      onError={retry.onFailure}
      onLoad={retry.onSuccess}
    />
  )
}
