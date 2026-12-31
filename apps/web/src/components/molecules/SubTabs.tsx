'use client'

import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import type { SubMenuRow } from '../../navigation/menu'

/**
 * 상단 바 둘째 줄의 2차 메뉴. 묶음 이름 뒤에 하위 페이지를 밑줄 메뉴로 둔다. 고른 칸만 굵은 `accent-ink` 글자와 밑줄이다. 고르지 않은
 * 칸은 커서를 올리거나 초점이 오면 글자만 `accent-ink` 로 바뀐다. 굵기와 밑줄은 고른 칸만 가져 둘이 갈린다.
 *
 * 좁은 폭에서는 숨고 `SubTabsFold` 가 선다. 1024 미만에서만 페이지인 칸(`narrowOnly`)은 넓은 폭에서 숨긴다. 구운 HTML 의 첫 그림부터
 * 맞게 CSS 로 가른다.
 *
 * @example
 * <SubTabs row={{ group, selected: '/boss' }} />
 */
export function SubTabs({ row }: { readonly row: SubMenuRow }) {
  return (
    <nav aria-label={`${row.group.label} 메뉴`} className="flex h-8 items-end gap-0.5 rounded-[10px] bg-panel px-2 phone:hidden">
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
            className={`${sub.narrowOnly ? 'hidden mid:flex' : 'flex'} flex-col items-center gap-1 px-2.5 pt-1.5 text-sm whitespace-nowrap ${
              selected ? 'font-bold text-accent-ink' : 'font-normal text-text hover:text-accent-ink focus-visible:text-accent-ink'
            }`}
          >
            {sub.label}
            <span className={`h-0.5 w-full rounded-[1px] ${selected ? 'bg-accent' : ''}`} />
          </Link>
        )
      })}
    </nav>
  )
}

/**
 * 좁은 폭의 2차 메뉴. `{묶음} › {지금 페이지}` 한 줄(높이 40)로 접혀 있고, 누르면 그 아래에 하위 페이지를 한 줄(높이 40)씩 펴서 본문을
 * 아래로 민다. 다시 누르거나 하위 페이지를 누르면 접힌다. 옆으로 미는 줄은 폭 390 에서 `유틸리티` 줄의 끝이 잘린다.
 *
 * `SubTabs` 와 함께 그리고 CSS 의 구간 변형으로 하나만 보인다. 구운 HTML 의 첫 그림부터 그 구간의 줄이 보이게 하려는 것이다.
 *
 * @param props.opened 편 채로 그리는가. 튜토리얼의 데모 화면이 준다
 * @example
 * <SubTabsFold row={{ group, selected: '/utility/maspi' }} />
 */
export function SubTabsFold({ row, opened = false }: { readonly row: SubMenuRow; readonly opened?: boolean }) {
  // 편 때의 지금 페이지. 다른 하위 페이지로 옮기면 지금 페이지가 달라져 접힌다.
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = opened || (openAt !== null && openAt === row.selected)
  const current = row.group.subs.find((sub) => sub.path === row.selected)
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <nav aria-label={`${row.group.label} 메뉴`} className="hidden w-full flex-col rounded-[10px] bg-panel px-2 phone:flex">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpenAt(open ? null : row.selected)}
        className="flex h-10 items-center gap-1 px-1.5 text-left"
      >
        <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-text-muted">
          {row.group.label}
          <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="truncate text-sm font-bold text-accent-ink">{current?.label}</span>
        <Chevron size={16} strokeWidth={2} aria-hidden="true" className="ml-auto shrink-0 text-text-muted" />
      </button>
      {open ? (
        <div className="flex flex-col pb-1">
          {row.group.subs.map((sub) => {
            const selected = sub.path === row.selected
            return (
              <Link
                key={sub.path}
                href={sub.path}
                aria-current={selected ? 'page' : undefined}
                onClick={() => setOpenAt(null)}
                className={`flex h-10 items-center px-1.5 text-sm ${
                  selected ? 'font-bold text-accent-ink' : 'font-normal text-text hover:text-accent-ink focus-visible:text-accent-ink'
                }`}
              >
                <span className="flex flex-col gap-1 pt-1.5">
                  {sub.label}
                  <span className={`h-0.5 w-full rounded-[1px] ${selected ? 'bg-accent' : ''}`} />
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}
    </nav>
  )
}
