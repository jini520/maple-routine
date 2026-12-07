import { Check, ChevronRight, Pencil } from 'lucide-react'
import Link from 'next/link'

import { WidgetPanel } from '../molecules/WidgetPanel'

const CELL_CLASS = 'flex items-center gap-2 rounded-2xl bg-field px-[13px] py-5'

/**
 * 가격 미입력. 제목 줄 오른쪽에 이번 주 가격을 안 적은 드롭 건수, 아래에 보스 수입으로 가는 `기록하기` 줄이다. 0건이면 같은 크기의 칸에
 * 체크와 `전부 기록했습니다` 이고 누를 곳이 없다. 기록할 것이 없는데 누를 곳처럼 보이면 빈 화면으로 보내는 것처럼 읽힌다.
 *
 * @example <UnpricedWidget count={view.unpricedCount} />
 */
export function UnpricedWidget({ count, className }: { readonly count: number; readonly className?: string }) {
  return (
    <WidgetPanel
      title="가격 미입력"
      className={className}
      trailing={
        count > 0 ? (
          // 줄 높이 23 의 위아래 2 씩을 줄 밖으로 내어 제목 줄을 19 로 둔다. 그대로 두면 판이 4 길어져 옆 이번 주 수입보다 줄이 길어진다
          <span className="-my-0.5 text-base font-bold text-text tabular-nums">{`${count}건`}</span>
        ) : null
      }
    >
      {count > 0 ? (
        <Link href="/profit" className={`${CELL_CLASS} hover:bg-hover`}>
          <Pencil size={16} strokeWidth={2} className="text-accent-ink" aria-hidden="true" />
          <span className="flex-1 text-xs font-bold text-accent-ink">기록하기</span>
          <ChevronRight size={14} strokeWidth={2} className="text-accent-ink" aria-hidden="true" />
        </Link>
      ) : (
        <p className={CELL_CLASS}>
          <Check size={16} strokeWidth={2.5} className="text-text-muted" aria-hidden="true" />
          <span className="flex-1 text-xs text-text-muted">전부 기록했습니다</span>
        </p>
      )}
    </WidgetPanel>
  )
}
