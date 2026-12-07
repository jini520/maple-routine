/**
 * `n/max` 글자. 앞 숫자는 굵게, `/max` 는 흐리게 둔다.
 *
 * @example <Fraction now={2} max={3} />
 */
export function Fraction({ now, max }: { readonly now: number; readonly max: number }) {
  return (
    <span className="shrink-0 text-xs whitespace-nowrap tabular-nums">
      <span className="font-bold text-text">{now}</span>
      <span className="text-text-muted">/{max}</span>
    </span>
  )
}
