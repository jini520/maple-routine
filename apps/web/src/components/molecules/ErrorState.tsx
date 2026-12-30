import { AlertTriangle } from 'lucide-react'

/**
 * 불러오기 실패. 경고 아이콘 · 제목 · 설명 · 할 일 알약을 가운데에 세운다. 최소 높이는 120 이다. 설명은 낱말 단위로 줄을 바꾼다.
 *
 * @example
 * <ErrorState title="게임 데이터를 받지 못했습니다" description="…" action={{ label: '다시 시도', onClick: retry }} />
 */
export function ErrorState({
  title,
  description,
  action,
}: {
  readonly title: string
  readonly description: string
  readonly action?: { readonly label: string; readonly onClick: () => void }
}) {
  return (
    <div role="alert" className="flex min-h-[120px] flex-col items-center justify-center gap-3 px-4">
      <AlertTriangle size={28} strokeWidth={1.75} className="text-rise" aria-hidden="true" />
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-bold text-text">{title}</p>
        <p className="w-60 text-xs break-keep text-text-muted">{description}</p>
      </div>
      {action === undefined ? null : (
        <button
          type="button"
          onClick={action.onClick}
          className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
