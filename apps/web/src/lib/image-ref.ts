import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

/**
 * 게임 데이터 그림의 주소. 웹은 그림을 내려받지 않아 서버의 주소이고, 번들 그림이면 그 주소 문자열이다.
 *
 * @example <img src={imageSrc(emblem)} />
 */
export function imageSrc(ref: ImageAssetRef): string {
  return typeof ref === 'string' ? ref : ref.uri
}

/**
 * 높이를 준 그림의 폭. 그림마다 폭이 달라(월드 엠블럼 · MVP 명패) 높이만 맞추고 폭은 그림의 비율로 낸다. 크기를 모르면 `undefined`
 * 이고, 그때는 브라우저가 그림을 받은 뒤 비율대로 정한다.
 *
 * @example <img style={{ height: 17, width: widthAtHeight(emblem, 17) }} />
 */
export function widthAtHeight(ref: ImageAssetRef, height: number): number | undefined {
  if (typeof ref === 'string' || ref.height === 0) return undefined
  return (ref.width / ref.height) * height
}
