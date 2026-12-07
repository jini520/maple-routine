import { StickyNote } from 'lucide-react'
import { useId } from 'react'

/**
 * 메모 칸. 웹은 입력 카드 없이 칸에 바로 쓴다. `메모` 머리 아래가 여러 줄 입력이고, 고른 칸은 `accent` 2px 그림자로 보인다.
 * 읽기 모드(`readOnly`)는 같은 모양의 메모 타일이고, 메모가 없으면 칸째 없다.
 *
 * @example <MemoInput value={draft.memo} placeholder="파티 방 번호나 준비할 것" onChange={(memo) => update({ memo })} />
 */
export function MemoInput({
  value,
  placeholder,
  readOnly = false,
  onChange,
}: {
  readonly value: string
  readonly placeholder: string
  readonly readOnly?: boolean
  readonly onChange?: (value: string) => void
}) {
  const inputId = useId()
  if (readOnly && value.trim() === '') return null
  const head = (
    <span className="flex items-center gap-[5px] text-xs text-text-muted">
      <StickyNote size={14} strokeWidth={2} aria-hidden="true" />
      메모
    </span>
  )
  if (readOnly) {
    return (
      <div className="flex flex-col gap-[5px] rounded-[12px] bg-field p-[11px]">
        {head}
        <p className="text-sm break-words whitespace-pre-wrap text-text">{value}</p>
      </div>
    )
  }
  return (
    <label
      htmlFor={inputId}
      className="flex h-[92px] cursor-(--text-cursor) flex-col gap-[5px] rounded-[12px] bg-field p-[11px] focus-within:shadow-[0_0_0_2px_var(--color-accent)]"
    >
      {head}
      <textarea
        id={inputId}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange?.(event.target.value)}
        className="min-h-0 flex-1 resize-none bg-transparent text-sm text-text outline-none placeholder:text-text-subtle"
      />
    </label>
  )
}
