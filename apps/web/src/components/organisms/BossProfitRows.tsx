'use client'

import { rowHasValuableDrop } from '@maple-routine/core/features/boss-profit/character-groups'
import type { BossProfitWeeklySubtotal } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { monthlyCompletionLabel, weeklySubtotalFacts, type BossRowParty } from '@maple-routine/core/features/boss-profit/profit-view'
import type { BossProfitRow as BossProfitRowData } from '@maple-routine/core/features/boss-profit/rows'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import type { BossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { sortDropsForDisplay } from '@maple-routine/core/lib/drop/drop-order'
import { sumDropPayout } from '@maple-routine/core/lib/drop/drop-price'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { Ban, ChevronDown, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { tutorialAnchor } from '../../lib/tutorial-anchor'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { HologramSheen } from '../atoms/HologramSheen'
import { BossIcon } from '../molecules/BossIcon'
import { DropAddChip, DropIndicator } from '../molecules/DropIndicator'
import { PartyShareSummary } from '../molecules/PartyShareSummary'
import { ItemRevenuePopover, type ItemRevenueView } from './ItemRevenuePopover'

/** 금액 자리에 서는 배지. `미완료` 는 회색, `가격 미확정` 은 주황이다. 둘 다 0 메소가 아니라 모르는 값이라 숫자를 쓰지 않는다 */
function AmountBadge({ tone, children }: { readonly tone: 'muted' | 'accent'; readonly children: string }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-[3px] text-chip font-bold whitespace-nowrap ${
        tone === 'muted' ? 'bg-hover text-text-muted' : 'bg-accent-soft text-accent-ink'
      }`}
    >
      {children}
    </span>
  )
}

/**
 * 줄의 금액. 아이템이 섞이면 글자색이 `accent-ink` 로 바뀌고 금액 자체가 내역을 여는 버튼이 된다. 캐릭터 카드와 같은 규칙 · 같은 잉크라 어느
 * 줄이 그 색을 만들었는지가 이어진다. 아이템이 없으면 버튼을 만들지 않는다.
 *
 * 금액 왼쪽의 작은 아래 화살표가 눌린다는 신호다. 앱과 같다. 오른쪽에 두면 금액 열의 오른쪽 끝이 줄마다 어긋나고, 밑줄은 숫자를 훑기 어렵게 한다.
 */
function RowAmount({ meso, item, label }: { readonly meso: number; readonly item: ItemRevenueView | null; readonly label: string }) {
  const { ref: amountRef, rect: amountRect, toggle: toggleAmount, close: closeAmount } = usePopoverAnchor<HTMLButtonElement>()
  const text = `${meso.toLocaleString()} 메소`
  if (item === null) return <span className="shrink-0 text-sm font-bold whitespace-nowrap text-text tabular-nums">{text}</span>
  return (
    <>
      <button
        ref={amountRef}
        type="button"
        aria-label={label}
        aria-expanded={amountRect !== null}
        onClick={toggleAmount}
        className="flex shrink-0 items-center gap-1 rounded-md text-sm font-bold whitespace-nowrap text-accent-ink tabular-nums hover:brightness-90"
      >
        <ChevronDown size={10} strokeWidth={2.5} aria-hidden="true" className={amountRect === null ? '' : 'rotate-180'} />
        {text}
      </button>
      {amountRect === null ? null : <ItemRevenuePopover anchor={amountRef} anchorRect={amountRect} view={item} onClose={closeAmount} />}
    </>
  )
}

/** 보스 줄의 판. `field` 칸이고 고가 드롭이 있으면 약한 빛이 깔린다. 좁음 · 중간 폭은 금액이 아래 줄로 내려가면 그만큼 높아진다 */
function RowBox({ valuable, children, testId }: { readonly valuable: boolean; readonly children: ReactNode; readonly testId: string }) {
  return (
    <li data-row={testId} className="relative flex h-16 items-center gap-2 rounded-[14px] bg-field p-2.5 mid:h-auto mid:min-h-16 mid:px-2 phone:h-auto phone:min-h-16 phone:px-2">
      {valuable ? <HologramSheen variant="row" /> : null}
      {children}
    </li>
  )
}

/**
 * 보스 줄의 아랫줄. 왼쪽에 파티 요약이나 처치 설명, 오른쪽 끝에 금액이나 그 자리의 배지다. 좁음 · 중간 폭에서 둘이 한 줄에 들지 않으면 금액만
 * 아래 줄 오른쪽으로 내려간다. 금액을 줄이거나 자르면 값을 잘못 읽는다.
 */
function AmountLine({
  row,
  drops,
  children,
}: {
  readonly row: BossProfitRowData
  /** 보이는 차례로 놓은 드롭 */
  readonly drops: readonly RecordedDrop[]
  /** 왼쪽에 서는 것 */
  readonly children: ReactNode
}) {
  const itemMeso = sumDropPayout([...drops])
  return (
    <span className="flex h-5 items-center gap-1.5 mid:h-auto mid:min-h-5 mid:flex-wrap phone:h-auto phone:min-h-5 phone:flex-wrap">
      {children}
      <span className="ml-auto flex shrink-0">
        {!row.isComplete ? (
          <AmountBadge tone="muted">미완료</AmountBadge>
        ) : row.priceMeso === null ? (
          <AmountBadge tone="accent">가격 미확정</AmountBadge>
        ) : (
          <RowAmount meso={(row.payoutMeso ?? 0) + itemMeso} item={itemView(row, drops, itemMeso)} label={`${row.bossName} 아이템 수입 확인`} />
        )}
      </span>
    </span>
  )
}

/** 이름 줄의 배치. 좁음 · 중간 폭에서 이름과 드롭 표시가 한 줄에 들지 않으면 드롭 표시가 아래 줄 오른쪽으로 내려간다. 이름을 자르면 어느 보스인지 알 수 없다 */
const NAME_LINE = 'flex h-5 items-center gap-[5px] mid:h-auto mid:min-h-5 mid:flex-wrap phone:h-auto phone:min-h-5 phone:flex-wrap'

/** 줄의 이름 묶음. 난이도 배지 · 보스 이름 · 끝의 드롭 표시다 */
function NameLine({ row, trailing, guided = false }: { readonly row: BossProfitRowData; readonly trailing: ReactNode; readonly guided?: boolean }) {
  return (
    <>
      <span className="flex shrink-0 rounded-full" {...tutorialAnchor(guided ? 'boss-profit-difficulty' : null)}>
        <DifficultyBadge difficulty={row.difficulty} size="card" />
      </span>
      <span className="min-w-0 truncate text-sm font-bold text-text">{row.bossName}</span>
      <span className="ml-auto flex h-5 shrink-0 items-center">{trailing}</span>
    </>
  )
}

function itemView(row: BossProfitRowData, drops: readonly RecordedDrop[], itemMeso: number): ItemRevenueView | null {
  return itemMeso === 0 ? null : { drops, crystalMeso: row.payoutMeso ?? 0, itemMeso }
}

/**
 * 주간 탭의 보스 줄. 앱의 `BossProfitBossRow` 와 같은 두 줄이다. 위는 난이도 · 이름 · 드롭, 아래는 파티 요약과 금액이다.
 *
 * 이름 묶음은 드롭 기록 창을 여는 버튼이다(`onOpenDrops`). 주지 않으면 글자이고 `＋ 드롭 추가` 칩도 서지 않는다. 눌러도 아무 일이 없는
 * 칩은 거짓 표시다. 웹은 직접 완료를 적지 않아 직접 완료 단추 · 표시 · 수정이 없다.
 *
 * @example <BossProfitRow row={row} drops={drops} party={bossRowParty(row, partyPlans)} onEditParty={() => openParty(row)} />
 */
export function BossProfitRow({
  row,
  drops,
  party,
  onEditParty,
  onOpenDrops,
  guided = false,
}: {
  readonly row: BossProfitRowData
  readonly drops: readonly RecordedDrop[]
  readonly party: BossRowParty
  readonly onEditParty: () => void
  readonly onOpenDrops?: () => void
  /** 튜토리얼이 가리키는 줄인가 */
  readonly guided?: boolean
}) {
  const sorted = sortDropsForDisplay(drops)
  const indicator = sorted.length > 0 ? <DropIndicator drops={sorted} /> : onOpenDrops === undefined ? null : <DropAddChip />
  const name = `${row.bossName} ${DIFFICULTY_NAME[row.difficulty]}`
  return (
    <RowBox valuable={rowHasValuableDrop(row, [...drops])} testId="boss">
      <span className="relative">
        <BossIcon bossKey={row.bossKey} size={36} shape="circle" />
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col gap-1">
        {onOpenDrops === undefined ? (
          <span className={NAME_LINE}>
            <NameLine row={row} trailing={indicator} guided={guided} />
          </span>
        ) : (
          <button type="button" aria-label={`${name} 드롭 아이템 관리`} onClick={onOpenDrops} className={`${NAME_LINE} text-left`}>
            <NameLine row={row} trailing={indicator} guided={guided} />
          </button>
        )}
        <AmountLine row={row} drops={sorted}>
          <PartyShareSummary
            editMark="text"
            label={`${row.characterName} ${name}`}
            partySize={party.partySize}
            // 완료 줄의 결정석은 이 기록이 굳힌 값이다. 금액을 그 비율로 셌으므로 지금 설정을 그리면 옆의 금액과 다른 말을 한다.
            crystal={party.shares}
            overCrystalLimit={row.overCrystalLimit === true}
            disabled={!party.editable}
            onPress={onEditParty}
            guided={guided}
          />
        </AmountLine>
      </span>
    </RowBox>
  )
}

/**
 * 월간 탭의 월간 보스 열람 줄. 잡았나 · 언제 · 몇 인 · 얼마만 말한다. 기록하는 자리는 주간 탭의 그 줄이라 드롭 추가 · 파티 변경이 없다.
 * 앱의 `MonthlyBossViewRow` 와 같다.
 *
 * @example <MonthlyBossViewRow row={row} drops={drops} />
 */
export function MonthlyBossViewRow({ row, drops }: { readonly row: BossProfitRowData; readonly drops: readonly RecordedDrop[] }) {
  const sorted = sortDropsForDisplay(drops)
  return (
    <RowBox valuable={rowHasValuableDrop(row, [...drops])} testId="monthly-boss">
      <span className="relative">
        <BossIcon bossKey={row.bossKey} size={36} shape="circle" />
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col gap-1">
        <span className={NAME_LINE}>
          <NameLine row={row} trailing={sorted.length > 0 ? <DropIndicator drops={sorted} /> : null} />
        </span>
        <AmountLine row={row} drops={sorted}>
          {row.isComplete ? <span className="shrink-0 text-xs text-text-muted tabular-nums">{monthlyCompletionLabel(row)}</span> : null}
        </AmountLine>
      </span>
    </RowBox>
  )
}

/** 좁음 · 중간 폭의 주차 줄. 금액이 들지 않으면 아래 줄 오른쪽으로 내려간다 */
const NARROW_SUBTOTAL =
  'mid:h-auto mid:min-h-[59px] mid:flex-wrap mid:justify-end mid:gap-x-1.5 mid:gap-y-1 mid:px-2 phone:h-auto phone:min-h-[59px] phone:flex-wrap phone:justify-end phone:gap-x-1.5 phone:gap-y-1 phone:px-2'

/**
 * 월간 탭의 주차 합계 줄. 주 이름 · 날짜 범위와 그 주의 금액이다. 앱의 `WeeklySubtotalRow` 와 같은 규칙이다.
 *
 * 조회할 수 없는 캐릭터는 기록이 있는 주만 금액을 말한다. 나머지 주는 금지 표시와 `조회 불가` 다. 진행 중인 주에 `0 메소` 를 쓰면 그 주에
 * 0 원을 벌었다는 단정이 된다. 기간을 읽지 못한 주(`예정` · `집계 전`)는 줄 전체가 흐리다. 불러오지 못한 주는 `다시 시도` 가 서고 그 달을
 * 다시 읽는다.
 *
 * 좁음 · 중간 폭은 `진행 중` 이 주 이름 옆에 선다. 날짜와 금액 사이에 두면 날짜가 여러 줄로 꺾인다.
 *
 * @example <WeeklySubtotalRow subtotal={subtotal} label={formatBossProfitPeriodLabel('weekly', subtotal.periodKey, now)} unavailable={false} onRetry={retry} />
 */
export function WeeklySubtotalRow({
  subtotal,
  label,
  unavailable,
  onRetry,
}: {
  readonly subtotal: BossProfitWeeklySubtotal
  readonly label: BossProfitPeriodLabel
  readonly unavailable: boolean
  readonly onRetry: () => void
}) {
  const wide = useFrame() === 'wide'
  const { cannotStateWeek, showsMeso, staticLabel, retry, inProgress, itemMeso } = weeklySubtotalFacts(subtotal, unavailable)
  const progress = <AmountBadge tone="accent">진행 중</AmountBadge>
  return (
    <li
      data-row="subtotal"
      className={`flex h-[59px] items-center gap-2.5 rounded-[14px] bg-field px-[11px] py-2.5 ${NARROW_SUBTOTAL} ${staticLabel !== undefined ? 'opacity-40' : ''}`}
    >
      <span className="flex min-w-0 flex-1 flex-col mid:flex-auto phone:flex-auto">
        <span className="flex items-center gap-1.5 text-sm font-bold text-text">
          {label.primary}
          {inProgress && !wide ? progress : null}
        </span>
        <span className="text-xs whitespace-nowrap text-text-muted tabular-nums">{label.secondary}</span>
      </span>
      {inProgress && wide ? progress : null}
      {cannotStateWeek ? (
        <span className="flex items-center gap-1 text-xs font-bold text-rise">
          <Ban size={12} strokeWidth={2.5} aria-hidden="true" />
          조회 불가
        </span>
      ) : null}
      {staticLabel !== undefined && !cannotStateWeek ? <span className="text-xs text-text-muted">{staticLabel}</span> : null}
      {retry ? (
        <button
          type="button"
          aria-label={`${label.primary} 다시 시도`}
          onClick={onRetry}
          className="flex items-center gap-1 text-xs font-bold text-accent-ink hover:underline"
        >
          <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
          다시 시도
        </button>
      ) : null}
      {showsMeso ? (
        <RowAmount
          meso={subtotal.totalMeso}
          item={itemMeso === 0 ? null : { drops: subtotal.drops, crystalMeso: subtotal.totalMeso - itemMeso, itemMeso }}
          label={`${label.primary} 아이템 수입 확인`}
        />
      ) : null}
    </li>
  )
}
