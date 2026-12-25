'use client'

import type { CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { CHARACTER_ISSUE_LABEL, type CharacterIssue } from '@maple-routine/core/features/boss-profit/character-issue-text'
import type { CharacterCardFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { Ban, ChevronDown, ChevronRight, SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { tutorialAnchor } from '../../lib/tutorial-anchor'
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

/** 카드의 초상. 누르기는 뒤에 깔린 카드 버튼이 받는다 */
function CardPortrait({ group, facts, issue }: { readonly group: CharacterGroup; readonly facts: CharacterCardFacts; readonly issue: CharacterIssue | undefined }) {
  return (
    <span className="pointer-events-none relative">
      <CharacterPortrait imageUrl={group.imageUrl} name={group.characterName} unavailable={issue === 'unavailable'} clears={facts.clears} />
    </span>
  )
}

/** 카드의 표시. 실패 배지나 고가 드롭 그림이고, 둘 다 없으면 그리지 않는다 */
function CardMarks({ facts }: { readonly facts: CharacterCardFacts }) {
  if (facts.badgeIssue === undefined && !facts.hasValuable) return null
  return (
    <span className="flex h-[22px] items-center">
      {facts.badgeIssue === undefined ? null : (
        <span className="pointer-events-auto">
          <CharacterIssueBadge issue={facts.badgeIssue} />
        </span>
      )}
      {facts.hasValuable ? <ValuableDropMark drops={facts.valuableDrops} label="고가 드롭" /> : null}
    </span>
  )
}

/** 카드의 금액 줄. 금액을 말할 수 없으면 `조회 불가` 알약이다 */
function CardAmountLine({ facts, issue }: { readonly facts: CharacterCardFacts; readonly issue: CharacterIssue | undefined }) {
  return (
    <span className="flex h-[22px] items-center">
      {facts.cannotStateAmount && issue !== undefined ? (
        <span className="pointer-events-auto">
          <CharacterIssueBadge issue={issue} amount />
        </span>
      ) : (
        <CardAmount facts={facts} />
      )}
    </span>
  )
}

/**
 * 카드 오른쪽의 금액 묶음. 위에 표시, 아래에 금액이다. 빈 칸은 세우지 않는다. 금액이 이름과 같은 줄에 서야 카드들의 금액이 한 줄로 읽힌다.
 */
function CardAmountStack({
  facts,
  issue,
  className = '',
}: {
  readonly facts: CharacterCardFacts
  readonly issue: CharacterIssue | undefined
  readonly className?: string
}) {
  return (
    <span className={`pointer-events-none relative flex shrink-0 flex-col items-end justify-center gap-0.5 ${className}`}>
      <CardMarks facts={facts} />
      <CardAmountLine facts={facts} issue={issue} />
    </span>
  )
}

/**
 * 왼쪽 레일의 캐릭터 카드. 초상 · 이름 · 금액 · 셰브런이고, 누르면 오른쪽 상세가 이 캐릭터로 바뀐다. 앱의 `CharacterAccordion` 머리와 같은
 * 값(core `characterCardFacts`)이다. 금액 위에 실패 배지나 고가 드롭 표시가 서고, 둘 다 없으면 금액이 이름과 같은 줄에 선다. 카드 높이는
 * 표시가 있든 없든 같다.
 *
 * - 금액을 말할 수 없는 카드(조회 불가이고 금액 0)는 고를 수 없다. 상세에 그릴 것이 없다. 금액 자리에 `조회 불가` 알약이 선다
 * - 배지는 카드 버튼 위에 따로 선 버튼이다. 버튼 안에 버튼을 둘 수 없어 카드 버튼은 카드 전체를 덮는 뒤 층이다
 * - 중간 폭은 레일이 좁아 금액이 이름 아래 줄에 서고 셰브런이 없다. 표시는 이름 줄 오른쪽 끝이다
 *
 * @example <ProfitRailCard group={group} facts={facts} issue={issue} selected onSelect={select} />
 */
export function ProfitRailCard({
  group,
  facts,
  issue,
  selected,
  onSelect,
}: {
  readonly group: CharacterGroup
  readonly facts: CharacterCardFacts
  readonly issue: CharacterIssue | undefined
  readonly selected: boolean
  readonly onSelect: () => void
}) {
  const selectable = !facts.cannotStateAmount
  const stacked = useFrame() === 'mid'
  return (
    <li
      data-rail-card={group.ocid}
      className={`relative flex items-center gap-2.5 rounded-[16px] px-[13px] py-3 mid:gap-2 mid:px-2 mid:py-2.5 ${selected ? 'bg-accent-soft' : 'bg-panel'} ${selectable && !selected ? 'hover:bg-hover' : ''}`}
    >
      {facts.hasValuable ? <HologramSheen variant="card" /> : null}
      {selectable ? (
        <button
          type="button"
          aria-label={`${group.characterName} 보스 수입 보기`}
          aria-pressed={selected}
          onClick={onSelect}
          className="absolute inset-0 rounded-[inherit]"
        />
      ) : null}
      <CardPortrait group={group} facts={facts} issue={issue} />
      {stacked ? (
        <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex h-[22px] items-center justify-between gap-1.5">
            <span className="min-w-0 truncate text-sm font-bold text-text">{group.characterName}</span>
            <CardMarks facts={facts} />
          </span>
          <CardAmountLine facts={facts} issue={issue} />
        </span>
      ) : (
        <>
          <span className="pointer-events-none relative min-w-0 flex-1 truncate text-sm font-bold text-text">{group.characterName}</span>
          {/* 최소 높이는 두 줄(22 + 사이 2 + 22) 높이. 금액 한 줄뿐인 카드도 표시가 있는 카드와 같은 높이 */}
          <CardAmountStack facts={facts} issue={issue} className="min-h-[46px]" />
        </>
      )}
      {/* 고를 수 없는 카드에는 세우지 않는다. 눌러도 아무 일이 없는 셰브런은 거짓 표시다 */}
      {selectable && !stacked ? <ChevronRight size={18} strokeWidth={2} aria-hidden="true" className="pointer-events-none relative shrink-0 text-text-muted" /> : null}
    </li>
  )
}

/**
 * 좁은 폭의 캐릭터 카드. 앱의 `CharacterAccordion` 처럼 머리를 누르면 같은 카드 안에 그 캐릭터의 줄이 펼쳐진다. 머리의 값과 규칙은 레일
 * 카드와 같고, 금액을 말할 수 없는 카드는 펼 수 없다.
 *
 * 이름과 금액이 한 줄에 들지 않으면 금액만 이름 아래 줄로 내려간다. 이름을 자르면 어느 캐릭터인지 알 수 없다.
 *
 * @example <ProfitAccordionCard group={group} facts={facts} issue={issue} open={open} onToggle={toggle}>{sections}</ProfitAccordionCard>
 */
export function ProfitAccordionCard({
  group,
  facts,
  issue,
  open,
  onToggle,
  guided = false,
  children,
}: {
  readonly group: CharacterGroup
  readonly facts: CharacterCardFacts
  readonly issue: CharacterIssue | undefined
  readonly open: boolean
  readonly onToggle: () => void
  /** 튜토리얼이 펼치라고 가리키는 카드인가 */
  readonly guided?: boolean
  /** 펼쳤을 때의 묶음들(`SectionHeader` 와 `ProfitRowGrid`) */
  readonly children: ReactNode
}) {
  const expandable = !facts.cannotStateAmount
  return (
    <li className="relative flex flex-col rounded-[16px] bg-panel">
      {facts.hasValuable ? <HologramSheen variant="card" /> : null}
      <div className="relative flex items-center gap-2.5 px-[13px] py-3">
        {expandable ? (
          <button
            {...tutorialAnchor(guided ? 'boss-profit-card' : null)}
            type="button"
            aria-label={`${group.characterName} 보스 수입`}
            aria-expanded={open}
            onClick={onToggle}
            className="absolute inset-0 rounded-[16px]"
          />
        ) : null}
        <CardPortrait group={group} facts={facts} issue={issue} />
        <span className="pointer-events-none relative flex min-h-[46px] min-w-0 flex-1 flex-wrap content-center items-center justify-end gap-x-2.5">
          <span className="max-w-full flex-auto truncate text-sm font-bold text-text">{group.characterName}</span>
          <CardAmountStack facts={facts} issue={issue} />
        </span>
        {expandable ? (
          <ChevronDown
            size={18}
            strokeWidth={2}
            aria-hidden="true"
            className={`pointer-events-none relative shrink-0 text-text-muted ${open ? 'rotate-180' : ''}`}
          />
        ) : null}
      </div>
      {open && expandable ? <div className="relative flex flex-col gap-2 px-[13px] pb-4">{children}</div> : null}
    </li>
  )
}

/**
 * 상세 카드 안 묶음 머리. 묶음 이름과 진행(`7 / 12`)이다. `action` 은 오른쪽 끝의 단추이고, 있으면 줄이 그 단추 높이다.
 *
 * @example <SectionHeader label="주간" count="7 / 12" />
 * @example <SectionHeader label="주간" count="7 / 12" action={<BossManageButton onClick={open} />} />
 */
export function SectionHeader({ label, count, action }: { readonly label: string; readonly count?: string; readonly action?: ReactNode }) {
  if (action !== undefined) {
    return (
      <div className="flex h-[30px] items-center gap-2.5 pl-[3px] text-xs font-bold">
        <span className="flex-1 text-text-muted">{label}</span>
        {count === undefined ? null : <span className="text-text-subtle tabular-nums">{count}</span>}
        {action}
      </div>
    )
  }
  return (
    <p className="flex h-[22px] items-end justify-between px-[3px] pt-[3px] text-xs font-bold">
      <span className="text-text-muted">{label}</span>
      {count === undefined ? null : <span className="text-text-subtle tabular-nums">{count}</span>}
    </p>
  )
}

/**
 * 그 캐릭터의 보스 관리를 여는 알약. `아이템 가격 입력` 과 같은 높이의 옅은 주색이고 아이콘은 앱 빠른 이동의 보스 관리 아이콘이다. 다른
 * 주소로 가지 않아 셰브런이 없다.
 *
 * @example <BossManageButton onClick={() => openManage(ocid)} />
 */
export function BossManageButton({ onClick, className = '' }: { readonly onClick: () => void; readonly className?: string }) {
  return (
    <button
      {...tutorialAnchor('boss-profit-manage')}
      type="button"
      onClick={onClick}
      className={`${className} flex h-[30px] shrink-0 items-center gap-[5px] rounded-full bg-accent-soft pr-[13px] pl-[11px] text-sm font-bold whitespace-nowrap text-accent-ink hover:brightness-95`}
    >
      <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
      보스 관리
    </button>
  )
}

/**
 * 오른쪽 상세 카드. 고른 캐릭터의 머리(초상 · 이름 · 실패 배지, 오른쪽 끝에 `보스 관리`)와 묶음들이다. 금액은 레일 카드가 말해 여기 다시
 * 적지 않는다. 줄은 넓은 폭에서 두 열, 중간 폭에서 한 열이다.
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
    <section aria-label={`${group.characterName} 보스 수입`} className="flex min-w-0 flex-1 flex-col gap-2.5 self-stretch rounded-[24px] bg-panel px-[13px] py-4 mid:rounded-[20px] mid:px-2.5">
      <div className="flex items-center gap-2.5">
        <CharacterPortrait imageUrl={group.imageUrl} name={group.characterName} unavailable={issue === 'unavailable'} clears={facts.clears} />
        <h2 className="min-w-0 truncate text-sm font-bold text-text">{group.characterName}</h2>
        {facts.badgeIssue === undefined ? null : <CharacterIssueBadge issue={facts.badgeIssue} />}
        <BossManageButton onClick={onManage} className="ml-auto" />
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}

/**
 * 상세 카드의 줄 격자. 넓은 폭은 두 열이고 한 줄의 두 칸은 같은 높이다. 좁음 · 중간 폭은 한 열이다. 두 열이면 보스 이름이 잘린다.
 *
 * @example <ProfitRowGrid>{rows.map(…)}</ProfitRowGrid>
 */
export function ProfitRowGrid({ children }: { readonly children: ReactNode }) {
  return <ul className="grid grid-cols-2 gap-2.5 mid:grid-cols-1 phone:grid-cols-1 phone:gap-2">{children}</ul>
}
