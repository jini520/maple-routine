/** 팝오버 상자의 여백과 꼬리 경로. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

/** 상자가 층 좌우 끝에서 띄우는 기본 거리 */
export const POPOVER_EDGE_GAP = 12
/** 앵커 밑변과 상자 윗변 사이. 꼬리(상자 밖으로 6 나온다)가 앵커에 닿아 보이는 최소값 */
export const POPOVER_GAP = 8

/** 끝만 둥근 삼각형 꼬리. Figma 꼬리와 같은 경로이고, 위 · 아래는 12 × 7, 왼쪽 · 오른쪽은 7 × 12 다 */
export const CARET_PATH = {
  top: 'M0 7 L4.6 1.4 Q6 -0.3 7.4 1.4 L12 7 Z',
  bottom: 'M0 0 L4.6 5.6 Q6 7.3 7.4 5.6 L12 0 Z',
  left: 'M7 0 L1.4 4.6 Q-0.3 6 1.4 7.4 L7 12 Z',
  right: 'M0 0 L5.6 4.6 Q7.3 6 5.6 7.4 L0 12 Z',
} as const
