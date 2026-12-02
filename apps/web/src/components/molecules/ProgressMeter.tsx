/**
 * 진행 막대와 그 아래 `끝난 수 / 전체` · 백분율 한 줄. 진행 창(`LoadingWindow` · `TaskProgressWindow` · `SignInPullWindow`)이 같이 쓴다.
 *
 * 전체가 0 이면 아직 정해지지 않은 것이라 숫자 자리에 `-` 를 둔다. `0 / 0` 은 다 끝난 것처럼 읽힌다.
 *
 * 백분율은 반올림이다. 앱에서 내림으로 보이는 진행(로그인 뒤 기록 받기)은 그 값을 `percent` 로 준다.
 *
 * @example <ProgressMeter label="자동 수수료를 다시 계산하고 있어요" done={812} total={1240} unit="건" />
 */
export function ProgressMeter({
  label,
  done,
  total,
  unit = '',
  percent: given,
}: {
  /** 막대를 읽는 이름 */
  readonly label: string
  readonly done: number
  readonly total: number
  /** 건수 뒤의 단위. 없으면 숫자만 */
  readonly unit?: string
  /** 막대와 백분율. 없으면 끝난 수를 전체로 나눠 반올림한다 */
  readonly percent?: number
}) {
  const known = total > 0
  const percent = !known ? 0 : (given ?? Math.min(100, Math.round((done / total) * 100)))
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={known ? 0 : undefined}
        aria-valuemax={known ? total : undefined}
        aria-valuenow={known ? done : undefined}
        className="h-2 overflow-hidden rounded-full bg-hover"
      >
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <div className="flex justify-between text-xs tabular-nums">
        <span className="text-text">{known ? `${done.toLocaleString()} / ${total.toLocaleString()}${unit}` : '- / -'}</span>
        <span className="font-bold text-accent-ink">{known ? `${percent}%` : '-'}</span>
      </div>
    </div>
  )
}
