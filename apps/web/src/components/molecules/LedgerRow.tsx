'use client'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { dayRowFacts, enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import type { DayRow } from '@maple-routine/core/features/cashbook/merged-rows'
import {
  isManualRecord,
  recordMesoOf,
  recordTileOf,
  type DefeatedBoss,
  type EnhancedItem,
  type ManualDayRecord,
  type SoldItem,
} from '@maple-routine/core/features/cashbook/records'
import { enhancedItemIconOf, recordIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { ChevronDown, ChevronRight, ChevronUp, ShoppingCart, StickyNote } from 'lucide-react'

import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { ProfitIcon } from '../atoms/icons'
import { imageSrc } from '../../lib/image-ref'
import { BossIcon } from './BossIcon'

/** 한 줄에 서는 마리 수와 칸. 앱의 결정석 판과 같은 값이다. 같은 보스 묶음이 앱과 웹에서 다르게 생기지 않는다 */
const BOSSES_PER_ROW = 6
const BOSS_SLOT_PX = 44
const BOSS_SLOT_GAP_PX = 6
const BOSS_PORTRAIT_PX = 40

function chunkBosses(bosses: readonly DefeatedBoss[]): DefeatedBoss[][] {
  const rows: DefeatedBoss[][] = []
  for (let index = 0; index < bosses.length; index += BOSSES_PER_ROW) rows.push(bosses.slice(index, index + BOSSES_PER_ROW))
  return rows
}

/** 펼친 결정석 줄의 판. 그날 잡은 보스가 원형 초상과 난이도 배지로 선다. 마리당 금액은 줄 머리가 합계를 들어 적지 않는다 */
function DefeatedBossTiles({ bosses }: { readonly bosses: readonly DefeatedBoss[] }) {
  return (
    <div className="mx-2.5 mb-2.5 flex flex-col gap-2.5 rounded-[10px] bg-field pt-3 pb-2.5">
      {chunkBosses(bosses).map((row) => (
        <div key={`${row[0]?.bossKey}|${row[0]?.difficulty}`} className="flex justify-center" style={{ gap: BOSS_SLOT_GAP_PX }}>
          {row.map((boss) => (
            <div key={`${boss.bossKey}|${boss.difficulty}`} className="flex flex-col items-center gap-1" style={{ width: BOSS_SLOT_PX }}>
              <span className="rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
                <BossIcon bossKey={boss.bossKey} size={BOSS_PORTRAIT_PX} shape="circle" label={`${DIFFICULTY_NAME[boss.difficulty]} ${boss.bossName}`} />
              </span>
              {/* 배지 줄은 칸 사이까지 쓴다. 칸 폭에 가두면 `익스트림` 이 두 줄로 꺾인다 */}
              <span className="flex justify-center" style={{ width: BOSS_SLOT_PX + BOSS_SLOT_GAP_PX, marginInline: -BOSS_SLOT_GAP_PX / 2 }}>
                <DifficultyBadge difficulty={boss.difficulty} size="xs" />
              </span>
            </div>
          ))}
          {/* 덜 찬 줄을 빈 칸으로 채운다. 안 채우면 남은 칸이 가운데로 모여 앞줄과 격자가 안 맞는다 */}
          {Array.from({ length: BOSSES_PER_ROW - row.length }, (_, index) => (
            <span key={`empty-${index}`} aria-hidden="true" style={{ width: BOSS_SLOT_PX }} />
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * 펼친 강화 줄. 장비마다 칸 하나이고, 칸을 누르면 그 장비의 보정 창이 열린다. 합친 줄의 기록 칸과 같은 모양이다. 보정한 칸은 금액
 * 아래에 앱이 매긴 금액을 취소선으로 둔다.
 */
function EnhancedItemRows({ items, onOpen }: { readonly items: readonly EnhancedItem[]; readonly onOpen: ((item: EnhancedItem) => void) | null }) {
  return (
    <div className="mx-2.5 mb-2.5 flex flex-col gap-1.5">
      {items.map((item) => {
        const icon = enhancedItemIconOf(item)
        const facts = enhancedItemFactsOf(item)
        // 장비 표에 없는 장비는 key 가 없어 이름으로 묶였다. 그 이름이 곧 칸의 신원이다.
        const key = item.itemKey ?? item.targetItem
        const body = (
          <>
            {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-6 shrink-0 object-contain" />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-xs font-bold text-text">{item.targetItem}</span>
              <span className="flex gap-2 text-11 tabular-nums">
                {facts.stars === null ? null : <span className="text-text-muted">{facts.stars}</span>}
                <span className="text-text-subtle">{facts.count}</span>
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="text-xs font-bold text-fall tabular-nums">{formatMesoSigned(item.costMeso, '−')}</span>
              {item.corrected ? <span className="text-11 text-text-subtle tabular-nums line-through">{formatMesoSigned(item.apiCostMeso, '−')}</span> : null}
            </span>
            {onOpen === null ? null : <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-subtle" />}
          </>
        )
        const className = 'flex min-h-[49px] w-full items-center gap-2.5 rounded-[10px] bg-field px-2.5 py-2 text-left'
        return onOpen === null ? (
          <div key={key} className={className}>
            {body}
          </div>
        ) : (
          <button key={key} type="button" aria-label={facts.label} onClick={() => onOpen(item)} className={`${className} hover:bg-hover`}>
            {body}
          </button>
        )
      })}
    </div>
  )
}

/** 펼친 판매 줄. 한 줄에 그림 · 이름 · 분배 후 금액이다. 그림은 보스 수입 드롭 창과 같은 함수로 찾고, 못 찾으면 이름부터 선다 */
function SoldItemRows({ items }: { readonly items: readonly SoldItem[] }) {
  return (
    <div className="mx-2.5 mb-2.5 flex flex-col gap-1.5 rounded-[10px] bg-field p-2.5">
      {items.map((item, index) => {
        const icon = dropItemIconOf(item.itemKey)
        return (
          // 같은 아이템을 둘 팔면 줄이 둘이라 칸의 신원은 차례다.
          <div key={index} className="flex items-center gap-2">
            {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-5 shrink-0 object-contain" />}
            <span className="truncate text-11 text-text-muted">{item.itemName}</span>
            <span className="ml-auto shrink-0 text-xs font-bold text-rise tabular-nums">{formatMesoSigned(item.payoutMeso, '+')}</span>
          </div>
        )
      })}
    </div>
  )
}

function MemoMark() {
  return <StickyNote size={11} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-muted" />
}

/**
 * 펼친 합친 줄의 기록 칸 하나. 칸 하나가 그 기록을 고치는 단위라 칸마다 `field` 판이다. 고치는 창이 없으면 칸을 누를 수 없고 화살촉도 없다.
 * 눌러도 아무 일이 없는 칸이 화살촉을 달면 고장으로 읽힌다.
 */
function MergedRecordTile({ entry, onOpen }: { readonly entry: ManualDayRecord; readonly onOpen: (() => void) | null }) {
  const { record } = entry
  const income = entry.kind === 'income'
  const tile = recordTileOf(entry)
  const icon = recordIconOf(entry)
  const memo = record.memo !== undefined
  const body = (
    <>
      {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-6 shrink-0 object-contain" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className="truncate text-xs font-bold text-text">{tile.title}</span>
          {memo ? <MemoMark /> : null}
        </span>
        {tile.detail === null ? null : <span className="truncate text-11 text-text-muted tabular-nums">{tile.detail}</span>}
      </span>
      <span className={`shrink-0 text-xs font-bold tabular-nums ${income ? 'text-rise' : 'text-fall'}`}>
        {formatMesoSigned(recordMesoOf(entry), income ? '+' : '−')}
      </span>
      {onOpen === null ? null : <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-subtle" />}
    </>
  )
  const className = 'flex min-h-[49px] w-full items-center gap-2.5 rounded-[10px] bg-field px-2.5 py-2 text-left'
  return onOpen === null ? (
    <div className={className}>{body}</div>
  ) : (
    <button
      type="button"
      aria-label={`${tile.title}${tile.detail === null ? '' : ` ${tile.detail}`}${memo ? ' 메모 있음' : ''} 고치기`}
      onClick={onOpen}
      className={`${className} hover:bg-hover`}
    >
      {body}
    </button>
  )
}

/**
 * 가계부 하루 목록의 한 줄. 앱의 줄 카드와 같은 생김새다. 왼쪽 28 칸에 게임 그림이나 수입 · 지출 표식, 두 줄 글, 금액, 할 일을 미리
 * 말하는 화살촉이 선다. 금액 · 수입 지출 · 그림 · 펼침은 앱과 같은 core `dayRowFacts` 가 정한다.
 *
 * 누르면 셋 중 하나다. 자동 줄과 합친 줄은 그 자리에서 펼치고(`⌄` · `⌃`), 손으로 적은 줄은 고치는 창을 열고(`›`), 키 없는 계정의 줄은
 * 흐리게 서고 키 없는 기록 창을 연다. 고치는 창을 열 수 없으면(`onOpenRecord` 가 없거나 `canOpenRecord` 가 거짓이면) 손입력 줄은 누를
 * 수 없고 화살촉이 없다. 웹에 아직 폼이 없는 분류의 줄이 그렇다.
 *
 * @example <LedgerRow row={row} expanded={expanded === key} onToggle={() => toggle(key)} onKeyLost={setKeyLost} />
 */
export function LedgerRow({
  row,
  expanded,
  onToggle,
  onKeyLost,
  onOpenRecord,
  canOpenRecord = () => true,
  onOpenEnhancedItem,
}: {
  readonly row: DayRow
  readonly expanded: boolean
  readonly onToggle: () => void
  readonly onKeyLost: (mapleId: string) => void
  readonly onOpenRecord?: (entry: ManualDayRecord) => void
  /** 고치는 창을 열 수 있는 기록. 웹에 폼이 있는 분류만 참이다 */
  readonly canOpenRecord?: (entry: ManualDayRecord) => boolean
  /** 펼친 강화 줄의 장비 칸을 누르면. 없으면 칸을 누를 수 없다 */
  readonly onOpenEnhancedItem?: (item: EnhancedItem) => void
}) {
  const facts = dayRowFacts(row)
  const openOf = (entry: ManualDayRecord) => (onOpenRecord === undefined || !canOpenRecord(entry) ? null : () => onOpenRecord(entry))
  const keyLost = facts.keyLostMapleId
  const open = expanded && facts.expandable
  const onPress =
    keyLost !== null
      ? () => onKeyLost(keyLost)
      : facts.expandable
        ? onToggle
        : row.kind !== 'merged' && isManualRecord(row)
          ? openOf(row)
          : null
  const Chevron = facts.expandable ? (open ? ChevronUp : ChevronDown) : ChevronRight
  const action = keyLost !== null ? '키가 없는 계정의 기록' : facts.expandable ? (open ? '접기' : '펼치기') : '고치기'
  const { card, icon, income } = facts
  const head = (
    <>
      {/* 자리는 그림이 있든 없든 같은 28 이다. 바탕은 표식일 때만 칠한다. 게임 그림 뒤에 원을 깔면 두 그림이 겹쳐 보인다 */}
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-full ${icon !== null ? '' : income ? 'bg-rise-soft text-rise' : 'bg-fall-soft text-fall'}`}
      >
        {icon !== null ? (
          <img src={imageSrc(icon)} alt="" className="size-6 object-contain" />
        ) : income ? (
          <ProfitIcon size={16} />
        ) : (
          <ShoppingCart size={16} strokeWidth={2} aria-hidden="true" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className="truncate text-xs font-bold text-text">{card.title}</span>
          {facts.memo ? <MemoMark /> : null}
        </span>
        {card.detail === null ? null : <span className="truncate text-11 text-text-muted tabular-nums">{card.detail}</span>}
      </span>
      <span className={`shrink-0 text-xs font-bold tabular-nums ${income ? 'text-rise' : 'text-fall'}`}>{facts.amountText}</span>
      {onPress === null ? null : <Chevron size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-subtle" />}
    </>
  )
  const headClass = 'flex w-full items-center gap-2.5 rounded-[14px] py-3 pr-2.5 pl-3 text-left'
  return (
    <div data-ledger-row={facts.key} className={`rounded-[14px] bg-panel ${keyLost !== null ? 'opacity-40' : ''}`}>
      {onPress === null ? (
        <div className={headClass}>{head}</div>
      ) : (
        <button
          type="button"
          // 둘째 줄까지 읽는다. 강화 줄은 제목이 모두 `강화` 라 둘째 줄이 있어야 줄이 갈린다.
          aria-label={`${card.title}${card.detail === null ? '' : ` ${card.detail}`}${facts.memo ? ' 메모 있음' : ''} ${action}`}
          aria-expanded={facts.expandable ? open : undefined}
          onClick={onPress}
          className={`${headClass} hover:bg-hover`}
        >
          {head}
        </button>
      )}
      {!open ? null : row.kind === 'merged' ? (
        <div className="mx-2.5 mb-2.5 flex flex-col gap-1.5">
          {row.records.map((entry) => (
            <MergedRecordTile key={entry.record.id} entry={entry} onOpen={openOf(entry)} />
          ))}
        </div>
      ) : row.kind === 'bossCrystal' ? (
        <DefeatedBossTiles bosses={row.bosses} />
      ) : row.kind === 'enhancement' ? (
        <EnhancedItemRows items={row.items} onOpen={onOpenEnhancedItem ?? null} />
      ) : row.kind === 'dropSale' ? (
        <SoldItemRows items={row.items} />
      ) : null}
    </div>
  )
}
