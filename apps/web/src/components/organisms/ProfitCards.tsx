'use client'

import type { CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { CHARACTER_ISSUE_LABEL, type CharacterIssue } from '@maple-routine/core/features/boss-profit/character-issue-text'
import type { CharacterCardFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { Ban, ChevronRight, SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { AuroraText } from '../atoms/AuroraText'
import { HologramSheen } from '../atoms/HologramSheen'
import { CharacterPortrait } from '../molecules/CharacterPortrait'
import { ValuableDropMark } from '../molecules/ValuableDropMark'
import { CharacterIssuePopover } from './CharacterIssuePopover'

/**
 * 동기화가 실패한 캐릭터의 배지. 글자는 원인만 말하고 누르면 처방을 적은 설명을 연다. `amount` 는 금액 자리에 서는 `조회 불가` 알약이고
 * 금지 표시가 붙는다. 금액을 말할 수 없는 카드다.
 *
 * @example <CharacterIssueBadge issue="failed" />
 */
export function CharacterIssueBadge({ issue, amount = false }: { readonly issue: CharacterIssue; readonly amount?: boolean }) {
  const { ref: issueRef, rect: issueRect, toggle: toggleIssue, close: closeIssue } = usePopoverAnchor<HTMLButtonElement>()
  return (
    <>
      <button
        ref={issueRef}
        type="button"
        aria-label={`${CHARACTER_ISSUE_LABEL[issue]} 설명`}
        aria-expanded={issueRect !== null}
        onClick={toggleIssue}
        className={`flex shrink-0 items-center gap-1 rounded-full bg-rise-soft font-bold whitespace-nowrap text-rise ${
          amount ? 'px-2 py-[3px] text-xs' : 'px-1.5 py-0.5 text-chip-xs'
        }`}
      >
        {amount ? <Ban size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
        {CHARACTER_ISSUE_LABEL[issue]}
      </button>
      {issueRect === null ? null : <CharacterIssuePopover issue={issue} anchor={issueRef} anchorRect={issueRect} onClose={closeIssue} />}
    </>
  )
}

/** 카드의 금액. 고가 드롭이 있으면 오로라 글자, 아이템이 섞이면 `accent-ink` 다 */
function CardAmount({ facts }: { readonly facts: CharacterCardFacts }) {
  const text = `${facts.totalMeso.toLocaleString()} 메소`
  if (facts.hasValuable) return <AuroraText className="text-sm font-bold whitespace-nowrap tabular-nums">{text}</AuroraText>
  return <span className={`text-sm font-bold whitespace-nowrap tabular-nums ${facts.hasItemRevenue ? 'text-accent-ink' : 'text-text'}`}>{text}</span>
}

/**
 * 왼쪽 레일의 캐릭터 카드. 초상 · 이름 · 금액 · 셰브런이고, 누르면 오른쪽 상세가 이 캐릭터로 바뀐다. 앱의 `CharacterAccordion` 머리와 같은
 * 값(core `characterCardFacts`)이다. 금액 위에 실패 배지나 고가 드롭 표시가 서고, 둘 다 없으면 금액이 이름과 같은 줄에 선다. 카드 높이는
 * 표시가 있든 없든 같다.
 *
 * - 금액을 말할 수 없는 카드(조회 불가이고 금액 0)는 고를 수 없다. 상세에 그릴 것이 없다. 금액 자리에 `조회 불가` 알약이 선다
 * - 키 없는 계정의 카드는 흐리게 서고, 누르면 고르지 않고 키 없는 기록 창을 연다
 * - 배지는 카드 버튼 위에 따로 선 버튼이다. 버튼 안에 버튼을 둘 수 없어 카드 버튼은 카드 전체를 덮는 뒤 층이다
 *
 * @example <ProfitRailCard group={group} facts={facts} issue={issue} selected onSelect={select} />
 */
export function ProfitRailCard({
  group,
  facts,
  issue,
  selected,
  onSelect,
  onKeyLost,
}: {
  readonly group: CharacterGroup
  readonly facts: CharacterCardFacts
  readonly issue: CharacterIssue | undefined
  readonly selected: boolean
  readonly onSelect: () => void
  /** 키 없는 계정의 카드면 그 창을 여는 일 */
  readonly onKeyLost?: () => void
}) {
  const keyLost = onKeyLost !== undefined
  const selectable = !keyLost && !facts.cannotStateAmount
  return (
    <li
      data-rail-card={group.ocid}
      className={`relative flex items-center gap-2.5 rounded-[16px] px-[13px] py-3 ${selected ? 'bg-accent-soft' : 'bg-panel'} ${keyLost ? 'opacity-40' : ''} ${
        selectable && !selected ? 'hover:bg-hover' : ''
      }`}
    >
      {facts.hasValuable ? <HologramSheen variant="card" /> : null}
      {keyLost ? (
        <button type="button" aria-label={`${group.characterName} 키가 없는 계정의 기록`} onClick={onKeyLost} className="absolute inset-0 rounded-[inherit]" />
      ) : selectable ? (
        <button
          type="button"
          aria-label={`${group.characterName} 보스 수입 보기`}
          aria-pressed={selected}
          onClick={onSelect}
          className="absolute inset-0 rounded-[inherit]"
        />
      ) : null}
      <span className="pointer-events-none relative">
        <CharacterPortrait imageUrl={group.imageUrl} name={group.characterName} unavailable={issue === 'unavailable'} clears={facts.clears} />
      </span>
      <span className="pointer-events-none relative min-w-0 flex-1 truncate text-sm font-bold text-text">{group.characterName}</span>
      {/* 최소 높이는 두 줄(22 + 사이 2 + 22) 높이. 금액 한 줄뿐인 카드도 표시가 있는 카드와 같은 높이 */}
      <span className="pointer-events-none relative flex min-h-[46px] shrink-0 flex-col items-end justify-center gap-0.5">
        {/* 빈 칸은 세우지 않는다. 금액이 이름과 같은 줄에 서야 레일의 금액이 한 줄로 읽힌다 */}
        {facts.badgeIssue === undefined && !facts.hasValuable ? null : (
          <span className="flex h-[22px] items-center">
            {facts.badgeIssue === undefined ? null : (
              <span className="pointer-events-auto">
                <CharacterIssueBadge issue={facts.badgeIssue} />
              </span>
            )}
            {facts.hasValuable ? <ValuableDropMark drops={facts.valuableDrops} label="고가 드롭" /> : null}
          </span>
        )}
        <span className="flex h-[22px] items-center">
          {facts.cannotStateAmount && issue !== undefined ? (
            <span className="pointer-events-auto">
              <CharacterIssueBadge issue={issue} amount />
            </span>
          ) : (
            <CardAmount facts={facts} />
          )}
        </span>
      </span>
      {/* 고를 수 없는 카드에는 세우지 않는다. 눌러도 아무 일이 없는 셰브런은 거짓 표시다 */}
      {selectable ? <ChevronRight size={18} strokeWidth={2} aria-hidden="true" className="pointer-events-none relative shrink-0 text-text-muted" /> : null}
    </li>
  )
}

/**
 * 상세 카드 안 묶음 머리. 묶음 이름과 진행(`7 / 12`)이다.
 *
 * @example <SectionHeader label="주간" count="7 / 12" />
 */
export function SectionHeader({ label, count }: { readonly label: string; readonly count?: string }) {
  return (
    <p className="flex h-[22px] items-end justify-between px-[3px] pt-[3px] text-xs font-bold">
      <span className="text-text-muted">{label}</span>
      {count === undefined ? null : <span className="text-text-subtle tabular-nums">{count}</span>}
    </p>
  )
}

/**
 * 오른쪽 상세 카드. 고른 캐릭터의 머리(초상 · 이름 · 실패 배지, 오른쪽 끝에 `보스 관리`)와 묶음들이다. 금액은 레일 카드가 말해 여기 다시
 * 적지 않는다. 줄은 두 열로 놓는다.
 *
 * `보스 관리` 는 `아이템 가격 입력` 과 같은 높이의 옅은 주색 알약이고 아이콘은 앱 빠른 이동의 보스 관리 아이콘이다. 다른 페이지로 가지 않고
 * 창을 열어 셰브런이 없다.
 *
 * @example <ProfitDetailCard group={group} facts={facts} issue={issue} onManage={open}>{sections}</ProfitDetailCard>
 */
export function ProfitDetailCard({
  group,
  facts,
  issue,
  onManage,
  children,
}: {
  readonly group: CharacterGroup
  readonly facts: CharacterCardFacts
  readonly issue: CharacterIssue | undefined
  /** 이 캐릭터의 보스 관리 창을 여는 일 */
  readonly onManage: () => void
  /** 묶음들(`SectionHeader` 와 `ProfitRowGrid`) */
  readonly children: ReactNode
}) {
  return (
    <section aria-label={`${group.characterName} 보스 수입`} className="flex min-w-0 flex-1 flex-col gap-2.5 self-stretch rounded-[24px] bg-panel px-[13px] py-4">
      <div className="flex items-center gap-2.5">
        <CharacterPortrait imageUrl={group.imageUrl} name={group.characterName} unavailable={issue === 'unavailable'} clears={facts.clears} />
        <h2 className="min-w-0 truncate text-sm font-bold text-text">{group.characterName}</h2>
        {facts.badgeIssue === undefined ? null : <CharacterIssueBadge issue={facts.badgeIssue} />}
        <button
          type="button"
          onClick={onManage}
          className="ml-auto flex h-[30px] shrink-0 items-center gap-[5px] rounded-full bg-accent-soft pr-[13px] pl-[11px] text-sm font-bold whitespace-nowrap text-accent-ink hover:brightness-95"
        >
          <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
          보스 관리
        </button>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}

/**
 * 상세 카드의 줄 격자. 두 열이고 한 줄의 두 칸은 같은 높이다.
 *
 * @example <ProfitRowGrid>{rows.map(…)}</ProfitRowGrid>
 */
export function ProfitRowGrid({ children }: { readonly children: ReactNode }) {
  return <ul className="grid grid-cols-2 gap-2.5">{children}</ul>
}
