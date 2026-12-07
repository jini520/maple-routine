import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import type { SubMenuRow } from '../../navigation/menu'

/**
 * 상단 바 둘째 줄의 2차 메뉴. 묶음 이름 뒤에 하위 페이지를 밑줄 메뉴로 둔다. 고른 칸만 굵은 `accent-ink` 글자와 밑줄이다. 고르지 않은
 * 칸은 커서를 올리거나 초점이 오면 같은 자리에 흐린 밑줄이 서서, 누르면 무엇이 바뀌는지 미리 보인다.
 *
 * `trailing` 은 칸 뒤 판 끝에 두는 것이다. 수입·지출의 인벤토리 알약처럼 페이지가 아닌 단추가 선다.
 *
 * @example
 * <SubTabs row={{ group, selected: '/boss' }} />
 */
export function SubTabs({ row, trailing }: { readonly row: SubMenuRow; readonly trailing?: ReactNode }) {
  return (
    <nav aria-label={`${row.group.label} 메뉴`} className="flex h-8 items-end gap-0.5 rounded-[10px] bg-panel px-2">
      <span className="flex items-center gap-1 px-1.5 pb-1.5 text-xs font-bold whitespace-nowrap text-text-muted">
        {row.group.label}
        <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
      </span>
      {row.group.subs.map((sub) => {
        const selected = sub.path === row.selected
        return (
          <Link
            key={sub.path}
            href={sub.path}
            aria-current={selected ? 'page' : undefined}
            className={`group flex flex-col items-center gap-1 px-2.5 pt-1.5 text-sm whitespace-nowrap ${
              selected ? 'font-bold text-accent-ink' : 'font-normal text-text'
            }`}
          >
            {sub.label}
            <span
              className={`h-0.5 w-full rounded-[1px] ${selected ? 'bg-accent' : 'group-hover:bg-text-subtle group-focus-visible:bg-text-subtle'}`}
            />
          </Link>
        )
      })}
      {trailing}
    </nav>
  )
}
