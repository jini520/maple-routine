/**
 * 홀로그램 빛의 두 띠(은색 금속 · 오로라 색)와 세기. 앱 부품과 앱 디자인 시스템의 브라우저 판이 같은 값으로 그린다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 값을 베끼지 않고 가져다 쓰기 때문이다.
 */
import { AURORA } from '@maple-routine/tokens/aurora'

/** 보스 행은 카드보다 약하다. 같은 재질을 되풀이하되 카드와 행의 위계를 지킨다. */
export const VARIANTS = {
  card: { radius: 14, strength: 1 },
  row: { radius: 10, strength: 0.6 },
} as const

/** 금속 띠 한 주기(px)와 그 안의 색 자리. 어두운색 → 중간색 → 밝은색 → 중간색 → 어두운색이다. */
export const METAL_PERIOD = 430
export const METAL_STOPS = [0, 110, 200, 290, 400, 430]
/** CSS 133° 방향. 금속 띠가 오른쪽 아래로 비스듬히 지나간다. 가로 그라디언트를 이만큼 돌린다. */
export const METAL_ROTATE_DEG = 133 - 90

/** 오로라 띠는 한 색에 40px 씩 세로로 반복한다. 처음 색으로 돌아와야 이음매가 안 보인다. */
export const AURORA_BAND = 40
export const AURORA_LOOP = [
  AURORA.mint,
  AURORA.cyan,
  AURORA.sky,
  AURORA.cobalt,
  AURORA.lilac,
  AURORA.violet,
  AURORA.pink,
  AURORA.mint,
] as const
export const AURORA_OFFSETS = AURORA_LOOP.map((_, index) => index * AURORA_BAND)
export const AURORA_PERIOD = AURORA_BAND * (AURORA_LOOP.length - 1)

/** 경로에 따른 세기. 가운데를 지날 때 차분하고 끝으로 갈수록 짙어져야 반사처럼 보인다. */
export const OPACITY_FLAT = 0.15
export const OPACITY_TILTED = 0.45
