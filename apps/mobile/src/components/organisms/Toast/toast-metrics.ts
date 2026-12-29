/** 남은 시간 링의 치수와 토스트 스택이 바 위로 띄우는 간격. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

/** 닫기 버튼의 `h-6 w-6` 과 같은 상자. */
export const RING_SIZE = 24
export const RING_STROKE = 2
/** stroke 는 경로의 가운데에 그려진다. 절반만큼 안으로 들어와야 상자를 안 넘는다. */
export const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

/** 탭바(또는 안전영역) 위로 띄우는 간격. 웹 `0.75rem`. */
export const STACK_GAP = 12
/** 화면 위쪽에 설 때 위 안전영역 아래로 띄우는 간격 */
export const TOP_GAP = 8
