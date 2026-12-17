/** 세그먼트의 크기 표와 고른 칸의 그림자. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

/** 고른 칸의 그림자. 트랙에서 떠 보이게 하는 몫이다. */
export const SEGMENT_THUMB_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.12,
  shadowRadius: 3,
  elevation: 2,
} as const

/**
 * 크기 세 벌. 상자 여백은 그대로 두고 **조각과 글자만** 키운다.
 *
 * 상자 여백(`p-0.5`)까지 줄이면 미끄러지는 상자가 트랙 끝에 붙어 눌린 조각이 잘려 보인다.
 */
export const SEGMENT_SIZES = {
  /** 폼 줄 · 금액 단위 · 수수료 같은 줄 안의 고르개. 높이 26 이다. */
  sm: { piece: 'px-2.5 py-0.5', label: 'text-11' },
  /** 계산기 · 파티 모달의 주 고르개. 분배 방식 · 수수료. */
  md: { piece: 'px-3 py-0.5', label: 'text-xs' },
  /** 화면 머리의 주기 · 필터 탭. */
  lg: { piece: 'px-3.5 py-1', label: 'text-sm' },
} as const
