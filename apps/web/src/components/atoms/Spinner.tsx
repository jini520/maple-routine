/** 둘레. 반지름 9.5 의 원이다 */
const CIRCUMFERENCE = 2 * Math.PI * 9.5

/**
 * 트랙이 있는 도는 링. 24 격자에 반지름 9.5 · 굵기 3 이고, 호는 둘레의 4분의 1 이며 0.8초에 한 바퀴 돈다.
 *
 * 크기는 자리마다 고른다. 버튼 안 16 · 모달 머리 배지 20 · 영역 24 · 화면 32 다. 버튼 안에서는 `inButton` 으로 글자 색을 따르고
 * 트랙만 옅게 둔다.
 *
 * @example
 * <Spinner size={24} />
 */
export function Spinner({ size = 24, inButton = false }: { readonly size?: number; readonly inButton?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="status"
      aria-label="불러오는 중"
      className={`shrink-0 animate-spin [animation-duration:0.8s] ${inButton ? 'text-current' : 'text-accent'}`}
    >
      <circle
        cx="12"
        cy="12"
        r="9.5"
        strokeWidth="3"
        className={inButton ? 'stroke-current opacity-30' : 'stroke-control-track'}
      />
      <circle
        cx="12"
        cy="12"
        r="9.5"
        strokeWidth="3"
        strokeLinecap="round"
        stroke="currentColor"
        strokeDasharray={`${CIRCUMFERENCE / 4} ${CIRCUMFERENCE}`}
      />
    </svg>
  )
}
