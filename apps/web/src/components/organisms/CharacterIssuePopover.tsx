'use client'

import { CHARACTER_ISSUE_EXPLANATION, type CharacterIssue } from '@maple-routine/core/features/boss-profit/character-issue-text'
import type { RefObject } from 'react'

import { openCharacterManage } from '../../features/session/character-manage-window'
import { AnchoredPopover } from '../molecules/AnchoredPopover'

/**
 * 동기화가 실패한 캐릭터의 설명. 카드의 배지 글자는 원인만 말하고, 누르면 무엇을 하면 되는지를 여기서 말한다. 앱의
 * `CharacterIssuePopover` 와 같은 글이다. 조회 불가는 캐릭터 관리에서 손봐야 해서 보던 페이지 위에 캐릭터 관리 창을 여는 버튼이 선다. 창을 열며 설명은 닫는다. 남기면 창을 닫은 뒤에도 떠 있다.
 *
 * @example {rect === null ? null : <CharacterIssuePopover issue="unavailable" anchor={ref} anchorRect={rect} onClose={close} />}
 */
export function CharacterIssuePopover({
  issue,
  anchor,
  anchorRect,
  onClose,
}: {
  readonly issue: CharacterIssue
  readonly anchor: RefObject<HTMLElement | null>
  readonly anchorRect: DOMRect
  readonly onClose: () => void
}) {
  const copy = CHARACTER_ISSUE_EXPLANATION[issue]
  return (
    <AnchoredPopover anchor={anchor} anchorRect={anchorRect} align="end" label={copy.title} onClose={onClose} className="flex w-[252px] flex-col gap-[3px] rounded-[16px] p-[11px]">
      <p className="text-xs font-bold text-text">{copy.title}</p>
      <p className="text-xs text-text-muted">{copy.body}</p>
      {issue === 'unavailable' ? (
        <span className="flex justify-end pt-[5px]">
          <button
            type="button"
            onClick={() => {
              onClose()
              openCharacterManage()
            }}
            className="flex h-7 items-center rounded-full bg-accent-soft px-[11px] text-xs font-semibold text-accent-ink hover:brightness-95"
          >
            캐릭터 관리로 이동
          </button>
        </span>
      ) : null}
    </AnchoredPopover>
  )
}
