'use client'

import { Plus } from 'lucide-react'
import { useEffect, useState, type RefObject } from 'react'

import { FLOATING_BUTTON_ICON, FLOATING_BUTTON_SHAPE } from '../atoms/FloatingButton'
import { IconBadge } from '../atoms/IconBadge'
import type { AddMenuItem } from './AddMenu'

/**
 * 오른쪽 아래에 떠 있는 ＋. 앱의 `SpeedDial` 과 같은 모양이다. 누르면 뒤에 막이 깔리고 ＋ 가 돌아 X 가 되며, 그 위로 할 일 알약이 오른쪽
 * 끝을 맞춰 선다.
 *
 * 폭 1024 미만의 페이지에서는 늘 선다. 넓은 폭의 가계부는 제목 줄의 버튼(`AddMenu`)이 기록을 더하는 곳이라, 그 버튼(`watch`)이 화면 밖으로
 * 굴러 나갔을 때만 선다. 둘이 함께 보이면 같은 일을 하는 버튼이 두 개다.
 *
 * 섰는지는 `onShownChange` 로 알린다. 같은 오른쪽 아래에 떠 있는 넓은 폭의 인벤토리 가방 단추가 그동안 위로 비킨다.
 *
 * @example <SpeedDial label="스케줄 추가" items={CREATE_ITEMS} onSelect={onCreate} />
 * @example <SpeedDial label="기록 추가" items={RECORD_ITEMS} watch={addRef} onSelect={openPicker} onShownChange={setRaised} />
 */
export function SpeedDial<K extends string>({
  label,
  items,
  watch,
  onSelect,
  onShownChange,
  opened = false,
}: {
  readonly label: string
  readonly items: readonly AddMenuItem<K>[]
  /** 이 요소가 화면에 있는 동안은 숨는다. 없으면 늘 선다 */
  readonly watch?: RefObject<HTMLElement | null>
  readonly onSelect: (key: K) => void
  /** 섰을 때 · 졌을 때. 선 채로 사라지면(페이지를 떠남) 졌다고 알린다 */
  readonly onShownChange?: (shown: boolean) => void
  /** 메뉴를 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly opened?: boolean
}) {
  const [watchedAway, setWatchedAway] = useState(false)
  const [pressed, setOpen] = useState(false)
  const shown = watch === undefined || watchedAway
  const open = opened || pressed

  useEffect(() => {
    const target = watch?.current ?? null
    if (target === null) return
    const observer = new IntersectionObserver(([entry]) => {
      const away = entry !== undefined && !entry.isIntersecting
      setWatchedAway(away)
      // 제목 줄이 다시 보이면 펼친 알약도 접는다. 제목 줄의 버튼과 같은 메뉴가 두 자리에 서지 않게 한다.
      if (!away) setOpen(false)
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [watch])

  useEffect(() => {
    if (onShownChange === undefined) return
    onShownChange(shown)
    return () => onShownChange(false)
  }, [shown, onShownChange])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!shown) return null
  return (
    <>
      {open ? <div aria-hidden="true" onMouseDown={() => setOpen(false)} className="fixed inset-0 z-40 bg-scrim/50" /> : null}
      <div
        // 넓은 폭은 제목 줄이 안 보일 때만 서서 문서 끝에 여백을 두지 않는다. 서고 질 때마다 문서 높이가 바뀐다.
        data-fab={watch === undefined ? '' : undefined}
        className="fixed right-[calc(1.5rem+var(--scrollbar-gap))] bottom-6 z-40 flex flex-col items-end gap-3"
      >
        {open ? (
          <div role="menu" aria-label={label} className="flex flex-col items-end gap-3">
            {items.map(({ key, label: itemLabel, description, icon }) => (
              <button
                key={key}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onSelect(key)
                }}
                className="flex w-[245px] items-center gap-3.5 rounded-[34px] bg-panel py-2.5 pr-5 pl-2.5 text-left hover:bg-hover"
              >
                <IconBadge icon={icon} tone="accent" size={48} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-base font-bold text-text">{itemLabel}</span>
                  <span className="truncate text-xs text-text-muted">{description}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className={FLOATING_BUTTON_SHAPE}
        >
          <Plus {...FLOATING_BUTTON_ICON} className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-45' : ''}`} />
        </button>
      </div>
    </>
  )
}
