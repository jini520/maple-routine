'use client'

import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import { Plus } from 'lucide-react'
import type { ComponentProps } from 'react'

import { tutorialAnchor } from '../../lib/tutorial-anchor'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { IconBadge } from '../atoms/IconBadge'
import { AnchoredPopover } from '../molecules/AnchoredPopover'

/** 메뉴 항목 하나 */
export interface AddMenuItem<K extends string> {
  readonly key: K
  readonly label: string
  readonly description: string
  readonly icon: ComponentProps<typeof IconBadge>['icon']
  /** 튜토리얼이 가리키는 항목 */
  readonly guide?: TutorialAnchor
}

/**
 * 페이지 제목 줄 오른쪽 끝의 ＋ 와 그 아래에 펴지는 메뉴. 앱의 떠 있는 ＋ (`SpeedDial`) 자리다. 웹은 제목 줄에 두고, 펴지는 항목은 앱과
 * 같은 아이콘 원 · 이름 · 설명이다.
 *
 * `triggerLabel` 을 주면 ＋ 옆에 그 글자가 선 알약이다. 가계부처럼 무엇을 더하는지 글자로 말해야 하는 페이지가 쓴다.
 *
 * @example <AddMenu label="스케줄 추가" items={CREATE_ITEMS} onSelect={setModal} />
 * @example <AddMenu label="기록 추가" triggerLabel="기록 추가" items={RECORD_ITEMS} onSelect={openCategories} />
 */
export function AddMenu<K extends string>({
  label,
  triggerLabel,
  items,
  onSelect,
  guide = null,
}: {
  readonly label: string
  /** ＋ 옆에 서는 글자. 없으면 ＋ 만 선다 */
  readonly triggerLabel?: string
  readonly items: readonly AddMenuItem<K>[]
  readonly onSelect: (key: K) => void
  /** 튜토리얼이 ＋ 를 가리키는 이름 */
  readonly guide?: TutorialAnchor | null
}) {
  const { ref: anchor, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  return (
    <>
      <button
        {...tutorialAnchor(guide)}
        ref={anchor}
        type="button"
        aria-label={triggerLabel === undefined ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={rect !== null}
        onClick={toggle}
        className={`flex shrink-0 items-center justify-center rounded-full bg-accent text-on-accent hover:brightness-105 ${
          triggerLabel === undefined ? 'h-[33px] w-10' : 'h-[30px] gap-[5px] pr-[13px] pl-[11px] text-sm font-bold whitespace-nowrap'
        }`}
      >
        <Plus size={triggerLabel === undefined ? 20 : 16} strokeWidth={2} aria-hidden="true" />
        {triggerLabel}
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={anchor} anchorRect={rect} align="end" label={label} onClose={close} className="rounded-[20px] p-1.5">
          <div role="menu" aria-label={label} className="flex w-60 flex-col gap-[3px]">
            {items.map(({ key, label: itemLabel, description, icon, guide: itemGuide = null }) => (
              <button
                {...tutorialAnchor(itemGuide)}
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
