import { Search } from 'lucide-react'

/**
 * 목록을 좁히는 입력 칸. 앱의 `SearchField` 와 같은 돋보기와 한 줄 입력이고, 치는 대로 부르는 쪽이 목록을 좁힌다. 칸 줄과 같은 높이 ·
 * 바탕이라 필터 카드에 섞여 선다. 고른 칸은 `accent` 2px 그림자다.
 *
 * 브라우저가 검색 칸에 붙이는 지우기 X 는 숨긴다. 앱에 없는 단추라 칸마다 모양이 갈린다.
 *
 * @example <SearchField placeholder="아이템 검색" value={filter.query} onChange={(query) => update({ query })} />
 */
export function SearchField({
  placeholder,
  value,
  onChange,
}: {
  /** 자리표시자이자 읽어 주는 이름 */
  readonly placeholder: string
  readonly value: string
  readonly onChange: (value: string) => void
}) {
  return (
    <label className="flex h-11 cursor-(--text-cursor) items-center gap-2 rounded-[10px] bg-field px-3 focus-within:shadow-[0_0_0_2px_var(--color-accent)]">
      <Search size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-muted" />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-subtle [&::-webkit-search-cancel-button]:appearance-none"
      />
    </label>
  )
}
