/** 얼굴 원의 흐림 반지름 · 모르는 캐릭터 실루엣의 크롭과 바탕 · 조회 불가 아이콘 비율. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

/** 조회 불가 얼굴의 흐림 반지름. 얼굴 지름의 5% 이고 1.2 보다 작게 하지 않는다. */
export function blurRadiusOf(faceSize: number): number {
  return Math.max(faceSize * 0.05, 1.2)
}

/** 180×180 실루엣에서 머리와 어깨까지 잡는 박스 */
export const SILHOUETTE_SIZE = 180
export const SILHOUETTE_CROP = { centerX: 86, centerY: 95, size: 60 } as const

/** 왼쪽 위에서 오른쪽 아래로 밝아지는 남색 */
export const BACKDROP_GRADIENT = ['#19223d', '#333f63'] as const

/** 아이콘 지름을 얼굴 지름에 대는 비율. */
export const ICON_RATIO = 0.62
