import { ChevronRight, ExternalLink } from 'lucide-react'

/** 행의 오른쪽 표시. 창을 여는 행은 셰브런, 사이트를 떠나는 행은 바깥 링크 아이콘, 누르면 그 자리에서 끝나는 행(`action`)과 값만 보이는 행(`none`)은 없다 */
export type SettingsRowKind = 'chevron' | 'link' | 'action' | 'none'

interface SettingsRowContent {
  readonly label: string
  /** 지금 고른 값. `accent-soft` 배지로 선다 */
  readonly value?: string
  /** 대표값. 배지 없이 흐린 글자로 선다(`1.0.14`) */
  readonly summary?: string
  /** 손봐야 할 것. 빨간 굵은 글자로 선다(`유효하지 않은 키`) */
  readonly alert?: string
}

/** 누르는 행은 할 일을 반드시 받는다. 할 일 없는 셰브런 행은 눌러도 아무 일이 없는 단추가 된다 */
type SettingsRowProps =
  | (SettingsRowContent & { readonly kind: 'chevron' | 'link' | 'action'; readonly onClick: () => void })
  | (SettingsRowContent & { readonly kind: 'none' })

const ROW_CLASS = 'flex min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-field p-3.5 text-left'

/**
 * 더보기 · 설정 카드 안의 행 하나. `field` 칸에 굵은 14 이름, 오른쪽에 현재값 배지 · 대표값 · 표시 아이콘이다. 앱 설정 행의 오른쪽 표시와
 * 같은 뜻으로 쓴다.
 *
 * `none` 은 누를 것이 없는 행(앱 정보의 현재 버전)이라 단추가 아니고 `onClick` 을 받지 않는다.
 *
 * @example <SettingsRow label="개발 노트" kind="chevron" onClick={openReleaseNotes} />
 * @example <SettingsRow label="테마" kind="chevron" value="라이트" onClick={openTheme} />
 * @example <SettingsRow label="튜토리얼 다시 보기" kind="action" onClick={replay} />
 * @example <SettingsRow label="현재 버전" kind="none" summary={version} />
 * @example <SettingsRow label="API 키 1 계정 설정" kind="chevron" alert="유효하지 않은 키" onClick={open} />
 */
export function SettingsRow(props: SettingsRowProps) {
  const { label, kind, value, summary, alert } = props
  const content = (
    <>
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-text">{label}</span>
      {value === undefined ? null : (
        <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-[3px] text-xs font-bold text-accent-ink">{value}</span>
      )}
      {summary === undefined ? null : <span className="shrink-0 text-sm text-text-muted tabular-nums">{summary}</span>}
      {alert === undefined ? null : <span className="shrink-0 text-xs font-bold text-rise">{alert}</span>}
      {kind === 'none' || kind === 'action' ? null : <SettingsRowIcon kind={kind} />}
    </>
  )
  if (props.kind === 'none') return <div className={ROW_CLASS}>{content}</div>
  return (
    <button type="button" onClick={props.onClick} className={`${ROW_CLASS} hover:bg-hover`}>
      {content}
    </button>
  )
}

function SettingsRowIcon({ kind }: { readonly kind: 'chevron' | 'link' }) {
  const Icon = kind === 'chevron' ? ChevronRight : ExternalLink
  return <Icon size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text" />
}
