/** 배지에 그대로 적는 가장 큰 수. 넘으면 `9+` 다 */
const MAX_COUNT = 9

/**
 * 알림 숫자 배지. 빨간 원에 흰 수이고, 9 를 넘으면 `9+` 다. 앱의 가격 입력 버튼 배지와 같다.
 *
 * 뜻은 붙은 버튼의 이름이 실제 수로 읽으므로 이 배지는 꾸밈이다. 0 은 부르는 쪽이 세우지 않는다.
 *
 * @example <CountBadge count={unpriced} />
 */
export function CountBadge({ count, className = '' }: { readonly count: number; readonly className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none flex h-5 min-w-5 items-center justify-center rounded-full bg-rise px-1 text-11 leading-none font-bold text-white tabular-nums ${className}`}
    >
      {count > MAX_COUNT ? `${MAX_COUNT}+` : String(count)}
    </span>
  )
}
