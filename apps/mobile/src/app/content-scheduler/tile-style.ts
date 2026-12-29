/** 스케줄러 타일의 그림 · 그늘 · 흐림 값. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는다 */

/** 그림이 아래로 사라지게 덮는 바탕색. 이름이 아래에 있어 이름 뒤가 바탕색이어야 읽힌다 */
export const TILE_FADE = { alphas: [0, 0, 1, 1], locations: [0, 0.22, 0.8, 1] } as const

/** 오른쪽 위 글자 뒤의 타원 그늘. 밝은 그림 위에서도 글자가 읽히게 한다 */
export const TILE_SHADE = { widthPx: 90, heightPx: 46, opacity: 0.7 } as const

export const TILE_ART_OPACITY = { normal: 1, complete: 0.14 } as const
export const TILE_TEXT_OPACITY = { normal: 1, complete: 0.45 } as const

export const CLEAR_MARK_FONT_SIZE = 16
