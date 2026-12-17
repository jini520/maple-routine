/**
 * 묶음을 모두 끝냈다는 초록 `CLEAR`. 남은 수 자리에 대신 선다.
 *
 * @example {left === 0 ? <ClearBadge /> : <Fraction now={left} max={total} />}
 */
export function ClearBadge() {
  return <span className="shrink-0 rounded-full bg-success-soft px-2 py-px text-xs font-bold text-success">CLEAR</span>
}
