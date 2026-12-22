'use client'

import type { AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import { ChevronDown } from 'lucide-react'
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { AccountRow } from '../molecules/CharacterRow'

/** 목록과 칸 사이 */
const GAP = 6
/** 목록 높이의 상한. 줄이 이 안에 들면 목록을 스크롤 상자로 만들지 않는다 */
const LIST_MAX_PX = 320

/** 고른 캐릭터가 없어 기록이 숨은 메이플 ID 의 배지 */
function InactiveBadge() {
  return <span className="shrink-0 rounded-full bg-line px-2 py-0.5 text-xs font-semibold text-text-muted">비활성화</span>
}

/**
 * 메이플 ID 고르개. 캐릭터 추가 칸의 머리에 선다. 앱의 `AccountSelect` 와 같이 칸과 목록 줄이 같은 `AccountRow` 다. 모양이 갈리면 지금
 * 고른 것과 고를 수 있는 것이 다른 종류로 보인다.
 *
 * 목록은 칸 아래에 화면 기준으로 띄운다. 창 안의 스크롤 상자가 목록을 자르지 않게 하려는 것이다. 넥슨 계정이 여럿이면 묶음 이름을 줄
 * 위에 단다. 줄이 상한 안에 들면 목록을 스크롤 상자로 만들지 않는다. 스크롤 상자는 네 변을 모두 잘라 첫 줄 얼굴의 머리가 목록 끝에서
 * 잘린다. 넘칠 때만 상한 안에서 굴린다.
 *
 * @example <AccountSelect accounts={manage.accounts} selectedAccountId={id} portraitByAccountId={faces} inactiveMapleIds={off} onSelect={pick} />
 */
export function AccountSelect({
  accounts,
  groupOf,
  selectedAccountId,
  portraitByAccountId,
  inactiveMapleIds,
  onSelect,
}: {
  readonly accounts: readonly AccountSummaryView[]
  readonly groupOf?: Readonly<Record<string, string>>
  readonly selectedAccountId: string
  readonly portraitByAccountId: Readonly<Record<string, string | null>>
  /** 고른 캐릭터가 없는 메이플 ID. 목록의 줄과 닫힌 칸에 `비활성화` 배지가 선다 */
  readonly inactiveMapleIds: ReadonlySet<string>
  readonly onSelect: (accountId: string) => void
}) {
  const nameOf = useMapleIdNameOf()
  const listId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [frame, setFrame] = useState<{ readonly left: number; readonly top: number; readonly width: number } | null>(null)
  const open = frame !== null
  const [scrolls, setScrolls] = useState(false)

  // 그리기 전에 잰다. 줄을 다 담은 높이(`scrollHeight`)는 상한을 걸어도 그대로라 열 때마다 같은 답이 나온다.
  useLayoutEffect(() => {
    if (!open || list.current === null) return
    setScrolls(list.current.scrollHeight > LIST_MAX_PX)
  }, [open, accounts])

  useEffect(() => {
    if (!open) return
    const close = () => setFrame(null)
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (list.current?.contains(target) === true || trigger.current?.contains(target) === true) return
      close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      close()
      trigger.current?.focus()
    }
    const onScroll = (event: Event) => {
      if (list.current?.contains(event.target as Node) !== true) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  // 고른 계정이 목록에 없을 수 있다(계정 목록이 갱신되는 순간). 렌더 중에 던지지 않는다.
  const selected = accounts.find((account) => account.accountId === selectedAccountId)
  if (selected === undefined) return null

  const toggle = () => {
    if (open) {
      setFrame(null)
      return
    }
    const rect = trigger.current?.getBoundingClientRect()
    if (rect !== undefined) setFrame({ left: rect.left, top: rect.bottom + GAP, width: rect.width })
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={`메이플 ID, ${nameOf(selected.accountId)}${inactiveMapleIds.has(selected.accountId) ? ', 비활성화' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={toggle}
        className="flex w-full items-center rounded-[10px] bg-panel px-3 py-2.5 hover:bg-hover"
      >
        <AccountRow
          summary={selected}
          portraitUrl={portraitByAccountId[selected.accountId] ?? null}
          trailing={
            <>
              {inactiveMapleIds.has(selected.accountId) ? <InactiveBadge /> : null}
              <ChevronDown
                size={16}
                strokeWidth={2}
                className={`shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </>
          }
        />
      </button>
      {frame === null ? null : (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label="메이플 ID"
          className={`fixed z-[55] flex flex-col gap-0.5 rounded-[12px] bg-popover p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.16)] ${scrolls ? 'overflow-y-auto' : ''}`}
          style={{ left: frame.left, top: frame.top, width: frame.width, maxHeight: scrolls ? LIST_MAX_PX : undefined }}
        >
          {accounts.map((account, index) => {
            const group = groupOf?.[account.accountId]
            const showGroup = group !== undefined && group !== '' && group !== groupOf?.[accounts[index - 1]?.accountId ?? '']
            const { representative } = account
            const worldName = worldNameOf(representative.worldKey, representative.world)
            const isSelected = account.accountId === selectedAccountId
            const inactive = inactiveMapleIds.has(account.accountId)
            return (
              <Fragment key={account.accountId}>
                {showGroup ? <li className="px-2.5 pt-2 pb-1 text-xs font-bold text-text-muted">{group}</li> : null}
                <li
                  role="option"
                  aria-selected={isSelected}
                  aria-label={`${nameOf(account.accountId)}, ${worldName} Lv.${representative.level} ${representative.name}${inactive ? ', 비활성화' : ''}`}
                  tabIndex={0}
                  onClick={() => {
                    setFrame(null)
                    onSelect(account.accountId)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.preventDefault()
                    setFrame(null)
                    onSelect(account.accountId)
                  }}
                  className={`flex cursor-maple-link rounded-[10px] px-2.5 py-2 ${isSelected ? 'bg-accent-soft' : 'hover:bg-hover'}`}
                >
                  <AccountRow
                    summary={account}
                    portraitUrl={portraitByAccountId[account.accountId] ?? null}
                    trailing={inactive ? <InactiveBadge /> : undefined}
                  />
                </li>
              </Fragment>
            )
          })}
        </ul>
      )}
    </>
  )
}
