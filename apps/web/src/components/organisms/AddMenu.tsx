'use client'

import type { LucideIcon } from 'lucide-react'
import { Plus } from 'lucide-react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { IconBadge } from '../atoms/IconBadge'
import { AnchoredPopover } from '../molecules/AnchoredPopover'

/** 메뉴 항목 하나 */
export interface AddMenuItem<K extends string> {
  readonly key: K
  readonly label: string
  readonly description: string
  readonly icon: LucideIcon
}

/**
 * 페이지 제목 줄 오른쪽 끝의 ＋ 와 그 아래에 펴지는 메뉴. 앱의 떠 있는 ＋ (`SpeedDial`) 자리다. 웹은 페이지 아래에 떠 있는 단추가 없어
 * 제목 줄에 두고, 펴지는 항목은 앱과 같은 아이콘 원 · 이름 · 설명이다.
 *
 * @example <AddMenu label="스케줄 추가" items={CREATE_ITEMS} onSelect={setModal} />
 */
export function AddMenu<K extends string>({
  label,
  items,
  onSelect,
}: {
  readonly label: string
  readonly items: readonly AddMenuItem<K>[]
  readonly onSelect: (key: K) => void
}) {
  const { ref: anchor, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label={label}
        aria-expanded={rect !== null}
        onClick={toggle}
        className="flex h-[33px] w-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent hover:brightness-105"
      >
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={anchor} anchorRect={rect} align="end" label={label} onClose={close} className="rounded-[20px] p-1.5">
          <div role="menu" aria-label={label} className="flex w-60 flex-col gap-[3px]">
            {items.map(({ key, label: itemLabel, description, icon }) => (
              <button
                key={key}
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  onSelect(key)
                }}
                className="flex items-center gap-2.5 rounded-[14px] py-2 pr-2.5 pl-2 text-left hover:bg-hover"
              >
                <IconBadge icon={icon} tone="accent" size={40} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-bold text-text">{itemLabel}</span>
                  <span className="text-xs text-text-muted">{description}</span>
                </span>
              </button>
            ))}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}
