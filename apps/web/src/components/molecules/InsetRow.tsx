import type { ReactNode } from 'react'

const INSET_CLASS = 'rounded-[10px] bg-field px-3 py-2.5'

/**
 * 창 안의 들어간 줄. 이름은 왼쪽 xs 굵게, 값은 오른쪽 xs 다. 값의 색은 부르는 쪽이 고른다.
 *
 * @example
 * <InsetRow label="종료 예정" value="12월 2일 06:00" valueClassName="font-bold text-text" />
 */
export function InsetRow({
  label,
  value,
  valueClassName = 'text-text-muted',
}: {
  readonly label: string
  readonly value: string
  readonly valueClassName?: string
}) {
  return (
    <div className={`flex items-center gap-2.5 ${INSET_CLASS}`}>
      <span className="min-w-0 flex-1 truncate text-xs font-bold text-text">{label}</span>
      <span className={`shrink-0 text-xs ${valueClassName}`}>{value}</span>
    </div>
  )
}

/**
 * `InsetRow` 와 같은 상자에 흐린 xs 글. 낱말 단위로 여러 줄로 흐른다.
 *
 * @example
 * <InsetNote>앞서 쓰던 계정의 기록 3건을 아직 서버에 올리지 못했습니다.</InsetNote>
 */
export function InsetNote({ children }: { readonly children: ReactNode }) {
  return <p className={`text-xs break-keep text-text-muted ${INSET_CLASS}`}>{children}</p>
}
