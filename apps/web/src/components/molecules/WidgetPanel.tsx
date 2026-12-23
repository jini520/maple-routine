import type { ReactNode } from 'react'

/** 판의 왼쪽 · 오른쪽 안쪽 여백. 판의 `px-[19px]` 와 같아야 판 안의 띠에서 판 끝을 잴 수 있다 */
export const WIDGET_PANEL_PADDING_X = 19

/**
 * today 위젯의 판. `panel` 색 · 모서리 24 이고 테두리 선이 없다. 왼쪽 위에 굵은 12 제목을 두고, 그 줄 오른쪽에 세그먼트나 단추를 둔다.
 *
 * `gap` 은 제목 줄과 내용 사이다. 메이플 ID 묶음을 쌓는 위젯은 13, 나머지는 11 이다.
 *
 * @example
 * <WidgetPanel title="결정석 판매" gap={13} trailing={<PageButtons />}>…</WidgetPanel>
 */
export function WidgetPanel({
  title,
  trailing,
  keepTitle = false,
  gap = 11,
  className = '',
  children,
}: {
  readonly title: string
  readonly trailing?: ReactNode
  /** 줄에 자리가 모자랄 때 제목을 자르지 않고 오른쪽 칸을 줄이는가. 오른쪽 칸이 스스로 줄어드는 드롭다운일 때 쓴다 */
  readonly keepTitle?: boolean
  readonly gap?: 11 | 13
  readonly className?: string
  readonly children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={`flex min-w-0 flex-col rounded-[24px] bg-panel px-[19px] pt-[18px] pb-[19px] ${gap === 13 ? 'gap-[13px]' : 'gap-[11px]'} ${className}`}
    >
      <div className="flex items-center gap-2">
        <h2 className={`${keepTitle ? 'shrink-0 grow' : 'min-w-0 flex-1 truncate'} text-xs font-bold text-text-muted`}>{title}</h2>
        {trailing}
      </div>
      {children}
    </section>
  )
}
