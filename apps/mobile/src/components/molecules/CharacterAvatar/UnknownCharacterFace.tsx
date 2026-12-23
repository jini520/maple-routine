/**
 * 그림을 모르는 캐릭터의 얼굴. `CharacterAvatar` 의 `fallback` 으로 넣는 남색 그라데이션 원 + 흰 실루엣.
 *
 * 실루엣 머리는 넥슨 룩 얼굴보다 커서 `lib/face-crop` 표로 자르면 머리 안쪽만 잡힌다. 그래서 자기
 * 크롭을 든다. 바탕은 테마와 상관없이 어두운 남색 그라데이션이다. 밝은 바탕에서는 흰 실루엣이 안 보인다.
 */
import { Image } from 'react-native'

import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { LinearGradient } from '../../../lib/nativewind-interop'
import { BACKDROP_GRADIENT, SILHOUETTE_CROP, SILHOUETTE_SIZE } from './avatar-metrics'

export interface UnknownCharacterFaceProps {
  /** 원의 지름(px). `CharacterAvatar` 에 준 값과 같아야 한다. */
  readonly size: number
  /** 실루엣을 좌우로 뒤집는다. 원본이 넥슨 그림처럼 왼쪽을 봐서 `CharacterAvatar` 에 준 값과 같아야 방향이 맞는다. 바탕은 안 뒤집는다. */
  readonly mirrored?: boolean
  readonly testID?: string
}

export function UnknownCharacterFace(props: UnknownCharacterFaceProps): React.JSX.Element {
  const scale = props.size / SILHOUETTE_CROP.size
  // 뒤집기는 요소의 중심을 축으로 돌아 원본 x 가 `180 - x` 로 간다.
  const centerX = props.mirrored === true ? SILHOUETTE_SIZE - SILHOUETTE_CROP.centerX : SILHOUETTE_CROP.centerX
  return (
    <LinearGradient
      testID={props.testID}
      colors={BACKDROP_GRADIENT}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className="h-full w-full"
    >
      <Image
        source={unknownCharacterAsset() ?? undefined}
        style={{
          position: 'absolute',
          width: SILHOUETTE_SIZE * scale,
          height: SILHOUETTE_SIZE * scale,
          left: props.size / 2 - centerX * scale,
          top: props.size / 2 - SILHOUETTE_CROP.centerY * scale,
          transform: props.mirrored === true ? [{ scaleX: -1 }] : undefined,
        }}
      />
    </LinearGradient>
  )
}
