'use client'

import { legendPercent, totalLegendRows, type TotalCharacter, type TotalLegendRow } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { getBossPortraitIconCrop, getBossPortraitUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatEok, type CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { activeDifficultiesNow, bossNameOf, bossPortraitAssetIdOf, bossShortNameOf, getMaxPartySize, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'
import { formatShareRatio } from '@maple-routine/core/lib/boss/party-shares'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { BossDifficulty } from '@maple-routine/core/types'
import { ChevronRight, Ellipsis } from 'lucide-react'
import { useState } from 'react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { CropImage } from '../atoms/CropImage'
import { DonutRing } from '../atoms/DonutRing'
import { AnchoredPopover } from '../molecules/AnchoredPopover'
import { CharacterFace } from '../molecules/CharacterFace'
import { DifficultyExpander } from '../molecules/DifficultyExpander'
import { NumberStepper } from '../molecules/NumberStepper'

/** 합계 카드 · 보스 카드 · 기록 줄의 그림자 두 겹. 테두리가 없어 이것이 카드를 바탕에서 띄운다 */
export const CARD_LIFT = 'shadow-[0_1px_1px_rgba(0,0,0,0.14),0_8px_12px_rgba(0,0,0,0.17)]'

/** 조각 색. 테마의 주색 한 색을 다섯 단계로 옅게 한 변수다 */
function sliceColor(step: number): string {
  return `var(--color-donut-slice-${step})`
}

/** 범례 한 줄. 색 · 이름 · 비율 · 억 단위 금액이다. 고른 캐릭터의 줄은 이름이 굵다 */
function LegendLine({ row, total, strong }: { readonly row: TotalLegendRow; readonly total: number; readonly strong: boolean }) {
  return (
    <>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: sliceColor(row.step) }} />
      <span className={`truncate text-10 text-text ${strong ? 'font-bold' : ''}`}>{row.name}</span>
      {row.grouped === undefined ? null : <ChevronRight size={12} strokeWidth={2.5} aria-hidden="true" className="-mx-1 shrink-0 text-text-muted" />}
      <span className="text-10 text-text-muted tabular-nums">{legendPercent(row.meso, total)}</span>
      <span className="ml-auto pl-1 text-10 font-bold text-text tabular-nums">{formatEok(row.meso)}</span>
    </>
  )
}

/** `그 외 n캐릭터` 줄. 누르면 묶인 캐릭터가 팝오버로 보인다 */
function GroupedLine({ row, total }: { readonly row: TotalLegendRow; readonly total: number }) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={`${row.name} 자세히`}
        aria-expanded={rect !== null}
        onClick={toggle}
        className="-mx-1 flex h-[18px] items-center gap-1.5 rounded-md px-1 text-left hover:bg-hover"
      >
        <LegendLine row={row} total={total} strong={false} />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} label="그 외 캐릭터" onClose={close} className="flex flex-col gap-1.5 rounded-[14px] px-3 py-2.5">
          {(row.grouped ?? []).map((character) => (
            <span key={character.ocid} className="flex items-center gap-2">
              <span className="text-xs font-bold text-text">{character.name}</span>
              <span className="text-11 text-text-muted tabular-nums">{legendPercent(character.meso, total)}</span>
              <span className="ml-auto pl-3 text-xs font-bold text-text tabular-nums">{formatEok(character.meso)}</span>
            </span>
          ))}
        </AnchoredPopover>
      )}
    </>
  )
}

/**
 * 계산기 왼쪽 열 맨 위의 합계 카드. 앱의 합계 카드와 같이 캐릭터별 금액 비중 도넛과 범례, 아래 `bg` 면에 `주간 보스 예상 수입` 이다. 범례
 * 줄은 앱과 같은 core `totalLegendRows` 가 세운다(금액 차례 · 0 뺌 · 여섯부터 `그 외 n캐릭터`).
 *
 * @example <CalculatorTotalCard characters={board.characterTotals} bossCount={board.bossCount} selectedOcid={selected.ocid} />
 */
export function CalculatorTotalCard({
  characters,
  bossCount,
  selectedOcid,
}: {
  /** 레일 차례의 캐릭터와 금액. 범례는 금액 차례로 다시 늘어놓는다 */
  readonly characters: readonly TotalCharacter[]
  readonly bossCount: number
  readonly selectedOcid: string
}) {
  const rows = totalLegendRows(characters)
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const earningCount = characters.filter((character) => character.meso > 0).length
  return (
    <section aria-label="주간 보스 예상 수입" className={`flex flex-col gap-3.5 rounded-[22px] bg-panel px-[18px] pt-4 pb-3.5 ${CARD_LIFT}`}>
      <div className="flex items-center gap-[18px]">
        <DonutRing
          size={112}
          thickness={14}
          slices={rows.map((row) => ({ key: row.key, value: row.meso, color: sliceColor(row.step) }))}
          label={
            total === 0
              ? '캐릭터별 수입 분포. 고른 보스가 없습니다'
              : `캐릭터별 수입 분포. ${rows.map((row) => `${row.name} ${legendPercent(row.meso, total)}`).join(', ')}`
          }
        >
          <span className="text-11 font-bold text-text-muted">캐릭터</span>
          {/* 금액이 있는 캐릭터만 센다. 범례 · 아래 면의 캐릭터 수와 같은 수다 */}
          <span className="text-lg font-bold text-text tabular-nums">{earningCount}</span>
        </DonutRing>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {rows.map((row) =>
            row.grouped === undefined ? (
              <span key={row.key} className="flex h-[18px] items-center gap-1.5">
                <LegendLine row={row} total={total} strong={row.key === selectedOcid} />
              </span>
            ) : (
              <GroupedLine key={row.key} row={row} total={total} />
            ),
          )}
        </div>
      </div>
      <div className="-mx-1.5 flex flex-col gap-0.5 rounded-2xl bg-bg px-3 pt-2.5 pb-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs font-bold text-text">주간 보스 예상 수입</span>
          <span className="text-xs text-text-muted tabular-nums">{`${earningCount}캐릭터 · 보스 ${bossCount}`}</span>
        </div>
        <span className={`text-2xl font-bold tabular-nums ${total === 0 ? 'text-text-subtle' : 'text-text'}`}>{formatMesoUnits(total)}</span>
      </div>
    </section>
  )
}

/**
 * 계산기의 보스 줄. 앱의 보스 줄과 같이 첫 줄은 초상 · 이름 · 내 몫, 둘째 줄은 난이도 고르개 · `변경` · 인원 스테퍼다. 비율로 나누는 보스는
 * 스테퍼 자리에 비율 배지가 선다. 고르개를 펼친 동안은 펼친 배지가 둘째 줄을 쓰므로 `변경` 과 스테퍼를 감춘다.
 *
 * @example <CalcBossRow boss={boss} payoutMeso={payout} onChangeDifficulty={…} onChangePartySize={…} onOpenParty={…} />
 */
export function CalcBossRow({
  boss,
  payoutMeso,
  onChangeDifficulty,
  onChangePartySize,
  onOpenParty,
}: {
  readonly boss: CalculatorBoss
  readonly payoutMeso: number
  readonly onChangeDifficulty: (difficulty: BossDifficulty) => void
  readonly onChangePartySize: (partySize: number) => void
  /** `변경`. 파티 인원 창을 연다 */
  readonly onOpenParty: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const name = bossShortNameOf(boss.bossKey, bossNameOf(boss.bossKey, boss.bossKey))
  const portrait = bossPortraitAssetIdOf(boss.bossKey)
  const ratio = formatShareRatio(boss.shares)
  return (
    <div className="flex gap-3 px-3.5 py-2.5">
      <CropImage image={getBossPortraitUrl(portrait)} crop={getBossPortraitIconCrop(portrait)} size={40} className="shrink-0 rounded-full bg-hover" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-bold text-text">{name}</span>
          <span className="shrink-0 text-sm font-bold text-text tabular-nums">{formatMesoUnits(payoutMeso)}</span>
        </div>
        <div className="flex h-8 items-center justify-between gap-2">
          <DifficultyExpander
            label={name}
            difficulties={activeDifficultiesNow(boss.bossKey)}
            value={boss.difficulty}
            onChange={onChangeDifficulty}
            onOpenChange={setExpanded}
          />
          {expanded ? null : (
            <span className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label={`${name} 파티 인원과 비율 변경`}
                onClick={onOpenParty}
                className="flex h-8 items-center rounded-full px-1.5 text-xs font-bold text-text-muted hover:bg-hover hover:text-text"
              >
                변경
              </button>
              {ratio === null ? (
                <NumberStepper
                  size="sm"
                  label={`${name} 파티 인원`}
                  value={boss.partySize}
                  max={getMaxPartySize(boss.bossKey, boss.difficulty)}
                  onChange={onChangePartySize}
                />
              ) : (
                <span className="rounded-full bg-accent-soft px-2 py-[3px] text-chip font-bold text-accent-ink tabular-nums">{ratio}</span>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * 보스 카드 `⋯` 메뉴의 항목. `스케줄러 데이터 가져오기` 와 빨간 `초기화` 이고, `초기화` 는 지울 보스가 있을 때만 선다.
 *
 * @example <CalculatorMenuItems canReset={bosses.length > 0} onImport={…} onReset={…} />
 */
export function CalculatorMenuItems({ canReset, onImport, onReset }: { readonly canReset: boolean; readonly onImport: () => void; readonly onReset: () => void }) {
  const item = 'flex h-10 w-full items-center rounded-[10px] px-3 text-left text-xs font-bold hover:bg-hover'
  return (
    <div role="menu" aria-label="보스 카드 메뉴" className="flex w-[172px] flex-col">
      <button type="button" role="menuitem" onClick={onImport} className={`${item} text-text`}>
        스케줄러 데이터 가져오기
      </button>
      {canReset ? (
        <button type="button" role="menuitem" onClick={onReset} className={`${item} text-rise`}>
          초기화
        </button>
      ) : null}
    </div>
  )
}

/** 보스 카드의 `⋯` 와 그 아래 팝오버 메뉴. 항목을 누르면 닫는다 */
function BossCardMenu({ canReset, onImport, onReset }: { readonly canReset: boolean; readonly onImport: () => void; readonly onReset: () => void }) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label="더 보기"
        aria-haspopup="menu"
        aria-expanded={rect !== null}
        onClick={toggle}
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-bg text-text-muted hover:bg-hover"
      >
        <Ellipsis size={14} strokeWidth={2.5} aria-hidden="true" />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" label="보스 카드 메뉴" onClose={close} className="rounded-[16px] p-1.5">
          <CalculatorMenuItems
            canReset={canReset}
            onImport={() => {
              onImport()
              close()
            }}
            onReset={() => {
              onReset()
              close()
            }}
          />
        </AnchoredPopover>
      )}
    </>
  )
}

/**
 * 계산기 오른쪽 열의 보스 카드. 맨 위 줄은 고른 캐릭터의 얼굴 · `{이름} 주간 수입` · 그 합계다. 앱은 이 줄이 바닥 고정 영역에 있지만 웹은 바닥
 * 판을 두지 않아 카드 머리에 둔다. 그 아래 머리 줄은 보스가 없으면 안내 글, 있으면 `n / 12` 배지이고 오른쪽에 `보스 선택` · `⋯` 이다. 보스
 * 줄은 두 열로 놓는다.
 *
 * @example <CalculatorBossCard character={selected} total={board.selectedTotal} bosses={board.selectedBosses} … />
 */
export function CalculatorBossCard({
  character,
  total,
  bosses,
  countedBosses,
  payoutOf,
  onOpenPicker,
  onImport,
  onReset,
  onChangeDifficulty,
  onChangePartySize,
  onOpenParty,
}: {
  readonly character: { readonly name: string; readonly imageUrl: string | null }
  /** 고른 캐릭터의 주간 수입 */
  readonly total: number
  readonly bosses: readonly CalculatorBoss[]
  /** 12개 한도에 세는 보스 수. 시즌 보스는 세지 않는다 */
  readonly countedBosses: number
  readonly payoutOf: (boss: CalculatorBoss) => number
  readonly onOpenPicker: () => void
  readonly onImport: () => void
  readonly onReset: () => void
  readonly onChangeDifficulty: (bossKey: string, difficulty: BossDifficulty) => void
  readonly onChangePartySize: (bossKey: string, partySize: number) => void
  readonly onOpenParty: (bossKey: string) => void
}) {
  return (
    <section aria-label={`${character.name} 보스`} className={`flex min-w-0 flex-1 flex-col rounded-[22px] bg-panel pb-1.5 ${CARD_LIFT}`}>
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
        <CharacterFace imageUrl={character.imageUrl} name={character.name} size={28} overFrame mirrored />
        <span className="truncate text-sm font-bold text-text">{`${character.name} 주간 수입`}</span>
        <span className={`ml-auto shrink-0 text-lg font-bold tabular-nums ${total === 0 ? 'text-text-subtle' : 'text-text'}`}>{formatMesoUnits(total)}</span>
      </div>
      <div className="flex items-center gap-2 pt-3.5 pr-3 pb-2.5 pl-4">
        <div className="flex min-w-0 flex-1">
          {bosses.length === 0 ? (
            <span className="text-xs text-text-muted">이 캐릭터가 잡을 보스를 선택하세요</span>
          ) : (
            <span className="rounded-full bg-accent-soft px-2 py-[3px] text-chip font-bold text-accent-ink tabular-nums">
              {`${countedBosses} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenPicker}
          className="flex h-7 shrink-0 items-center rounded-full bg-accent-soft px-[11px] text-xs font-bold text-accent-ink hover:brightness-95"
        >
          보스 선택
        </button>
        <BossCardMenu canReset={bosses.length > 0} onImport={onImport} onReset={onReset} />
      </div>
      {bosses.length === 0 ? null : (
        <div className="grid grid-cols-2">
          {bosses.map((boss) => (
            <CalcBossRow
              key={boss.bossKey}
              boss={boss}
              payoutMeso={payoutOf(boss)}
              onChangeDifficulty={(difficulty) => onChangeDifficulty(boss.bossKey, difficulty)}
              onChangePartySize={(partySize) => onChangePartySize(boss.bossKey, partySize)}
              onOpenParty={() => onOpenParty(boss.bossKey)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
