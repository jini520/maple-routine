/**
 * 주소로 받는 그림 atom 의 브라우저 판. 기기 디스크 캐시와 실패 뒤 다시 받기는 없고 그림만 그린다. 아티팩트는 밖의 주소를 불러오지
 * 않으므로 카드는 아티팩트에 올린 데모 그림을 준다
 */
import type { DiskCachedImageProps } from '../../../src/components/atoms/DiskCachedImage/DiskCachedImage'
import { cssOf } from '../../native'

export function DiskCachedImage(props: DiskCachedImageProps): React.JSX.Element {
  return (
    <img
      src={props.uri}
      alt={props.accessibilityLabel ?? ''}
      data-testid={props.testID}
      style={{
        ...cssOf(props.style),
        objectFit: props.contentFit ?? 'cover',
        ...(props.blurRadius === undefined ? {} : { filter: `blur(${props.blurRadius}px)` }),
      }}
    />
  )
}
