'use client'

import { legendPercent, totalLegendRows, type TotalCharacter, type TotalLegendRow } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { bossPortraitIconArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatEok, type CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { activeDifficultiesNow, bossNameOf, bossPortraitAssetIdOf, bossShortNameOf, getMaxPartySize, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'
import { formatShareRatio } from '@maple-routine/core/lib/boss/party-shares'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { BossDifficulty } from '@maple-routine/core/types'
import { ChevronRight, Ellipsis } from 'lucide-react'
import { useState } from 'react'

import { useFrame } from '../../frame/use-frame'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { BottomDock } from '../atoms/BottomDock'
import { CropImage } from '../atoms/CropImage'
import { DonutRing } from '../atoms/DonutRing'
import { Spinner } from '../atoms/Spinner'
import { AnchoredPopover } from '../molecules/AnchoredPopover'
import { CharacterFace } from '../molecules/CharacterFace'
import { CharacterPortrait } from '../molecules/CharacterPortrait'
import { DifficultyExpander } from '../molecules/DifficultyExpander'
import { NumberStepper } from '../molecules/NumberStepper'
import { CharacterRailSlot } from './CharacterRail'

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
  /** 캐릭터 카드 차례의 캐릭터와 금액. 범례는 금액 차례로 다시 늘어놓는다 */
  readonly characters: readonly TotalCharacter[]
  readonly bossCount: number
  readonly selectedOcid: string
}) {
  const rows = totalLegendRows(characters)
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const earningCount = characters.filter((character) => character.meso > 0).length
  return (
    <section aria-label="주간 보스 예상 수입" className="flex flex-col gap-3.5 rounded-[14px] bg-panel px-[18px] pt-4 pb-3.5">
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
 * 계산기 왼쪽 열의 캐릭터 카드. 보스 수입 페이지의 `ProfitRailCard` 와 같은 모양으로 초상 · 이름 · 금액 · 셰브런이고, 누르면 오른쪽 보스
 * 카드가 이 캐릭터로 바뀐다. 초상의 링은 이 캐릭터가 고른 주간 보스 수를 12 칸에 채운다. 카드 버튼은 카드 전체를 덮는 뒤 층이다.
 *
 * 중간 · 좁은 폭에서는 옆으로 미는 초상화 레일의 칸이다. 앱 계산기 레일처럼 진행 링 없이 얼굴과 둥근 레벨 · 이름만 그린다. 왼쪽 열을 두지
 * 않아 카드 목록을 놓을 곳이 없다. 고른 캐릭터의 금액은 보스 카드(중간)와 바닥 고정 영역(좁음)에 있다.
 *
 * @example <CalculatorCharacterCard character={{ name, level, imageUrl }} meso={total.meso} chosenBosses={board.countedBossesOf(ocid)} selected onSelect={select} />
 */
export function CalculatorCharacterCard({
  character,
  meso,
  chosenBosses,
  selected,
  onSelect,
}: {
  readonly character: { readonly name: string; readonly level: number | null; readonly imageUrl: string | null }
  /** 이 캐릭터의 주간 수입 */
  readonly meso: number
  /** 12개 한도에 세는 고른 보스 수. 시즌 보스는 세지 않는다 */
  readonly chosenBosses: number
  readonly selected: boolean
  readonly onSelect: () => void
}) {
  if (useFrame() !== 'wide') {
    return (
      <CharacterRailSlot
        entry={{ key: character.name, name: character.name, level: character.level, imageUrl: character.imageUrl, rings: [] }}
        selected={selected}
        onSelect={onSelect}
      />
    )
  }
  const button = (
    <button
      type="button"
      aria-label={`${character.name} 주간 수입 보기`}
      aria-pressed={selected}
      onClick={onSelect}
      className="absolute inset-0 rounded-[inherit]"
    />
  )
  const portrait = (
    <span className="pointer-events-none relative">
      <CharacterPortrait
        imageUrl={character.imageUrl}
        name={character.name}
        unavailable={false}
        clears={{ cleared: chosenBosses, total: WEEKLY_BOSS_CLEAR_LIMIT, label: '주간' }}
        ringLabel={`고른 주간 보스 ${chosenBosses} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
      />
    </span>
  )
  return (
    <li className={`relative flex items-center gap-2.5 rounded-[16px] px-[13px] py-3 ${selected ? 'bg-accent-soft' : 'bg-panel'} ${selected ? '' : 'hover:bg-hover'}`}>
      {button}
      {portrait}
      <span className="pointer-events-none relative min-w-0 flex-1 truncate text-sm font-bold text-text">{character.name}</span>
      {/* 보스 수입 카드의 금액 칸과 같은 높이. 카드 높이가 두 페이지에서 같아야 한다 */}
      <span className="pointer-events-none relative flex min-h-[46px] shrink-0 items-center">
        <span className={`text-sm font-bold whitespace-nowrap tabular-nums ${meso === 0 ? 'text-text-subtle' : 'text-text'}`}>{formatMesoUnits(meso)}</span>
      </span>
      <ChevronRight size={18} strokeWidth={2} aria-hidden="true" className="pointer-events-none relative shrink-0 text-text-muted" />
    </li>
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
      <CropImage {...bossPortraitIconArt(portrait)} size={40} className="shrink-0 rounded-full bg-hover" />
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
                className="flex h-8 items-center rounded-full px-1.5 text-xs font-semibold text-text-muted hover:bg-hover hover:text-text"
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
                <span className="rounded-full bg-accent-soft px-2 py-[3px] text-chip font-semibold text-accent-ink tabular-nums">{ratio}</span>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/** 보스 카드 머리의 `accent-soft` 알약 버튼 */
const HEAD_BUTTON = 'flex h-7 shrink-0 items-center rounded-full bg-accent-soft px-[11px] text-xs font-semibold text-accent-ink hover:brightness-95'

/** 고른 캐릭터의 얼굴 · `{이름} 주간 수입` · 합계 줄. 넓음 · 중간 폭은 보스 카드 맨 위에, 좁은 폭은 바닥 고정 영역에 선다 */
function CharacterTotalLine({
  character,
  total,
  className,
}: {
  readonly character: { readonly name: string; readonly imageUrl: string | null }
  readonly total: number
  readonly className: string
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <CharacterFace imageUrl={character.imageUrl} name={character.name} size={28} overFrame mirrored />
      <span className="truncate text-sm font-bold text-text">{`${character.name} 주간 수입`}</span>
      <span className={`ml-auto shrink-0 text-lg font-bold tabular-nums ${total === 0 ? 'text-text-subtle' : 'text-text'}`}>{formatMesoUnits(total)}</span>
    </div>
  )
}

/** 좁은 폭 보스 카드 머리의 `⋯` 와 그 아래에 펴지는 메뉴. `초기화` 는 지울 보스가 있을 때만 선다 */
function BossCardMenu({
  canReset,
  opened,
  onImport,
  onReset,
}: {
  readonly canReset: boolean
  readonly opened?: boolean
  readonly onImport: () => void
  readonly onReset: () => void
}) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>(opened)
  const items = [
    { label: '스케줄러 데이터 가져오기', className: 'text-text', run: onImport },
    ...(canReset ? [{ label: '초기화', className: 'text-rise', run: onReset }] : []),
  ]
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
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" label="보스 카드 메뉴" onClose={close} className="rounded-xl p-[5px]">
          <div role="menu" aria-label="보스 카드 메뉴" className="flex flex-col">
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  item.run()
                }}
                className={`flex h-8 items-center rounded-lg px-3 text-xs font-semibold whitespace-nowrap hover:bg-field ${item.className}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}

/**
 * 좁은 폭 계산기의 바닥 고정 영역. 앱처럼 화면 아래에 붙어 구르지 않는다. 고른 캐릭터의 얼굴 · `{이름} 주간 수입` · 합계 줄과 높이 52 의
 * `결과 저장` 이다.
 *
 * @example <CalculatorSaveBar character={{ name, imageUrl }} total={board.selectedTotal} onSave={save} />
 */
export function CalculatorSaveBar({
  character,
  total,
  saving = false,
  onSave,
}: {
  readonly character: { readonly name: string; readonly imageUrl: string | null }
  /** 고른 캐릭터의 주간 수입 */
  readonly total: number
  /** 결과 저장의 답을 기다리는 중. 버튼이 글자 대신 스피너를 그리고 눌리지 않는다 */
  readonly saving?: boolean
  readonly onSave: () => void
}) {
  return (
    <BottomDock className="h-[134px] gap-2.5 bg-bg">
      <CharacterTotalLine character={character} total={total} className="px-1 py-2" />
      <button
        type="button"
        disabled={saving}
        aria-busy={saving}
        onClick={onSave}
        className="relative flex h-[52px] shrink-0 items-center justify-center rounded-full bg-accent text-base font-bold text-on-accent hover:brightness-105"
      >
        <span className={saving ? 'invisible' : undefined}>결과 저장</span>
        {saving ? (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner size={16} inButton />
          </span>
        ) : null}
      </button>
    </BottomDock>
  )
}

/**
 * 계산기 오른쪽 열의 보스 카드. 맨 위 줄은 고른 캐릭터의 얼굴 · `{이름} 주간 수입` · 그 합계다. 앱은 이 줄이 바닥 고정 영역에 있지만 넓음 ·
 * 중간 폭은 바닥 판을 두지 않아 카드 머리에 둔다. 그 아래 머리 줄은 보스가 없으면 안내 글, 있으면 `n / 12` 배지이고 오른쪽에 `초기화` ·
 * `보스 선택` · `스케줄러 데이터 가져오기` 다. `초기화` 는 지울 보스가 있을 때만 서고 묻지 않고 지운다. 보스 줄은 두 열로 놓는다.
 *
 * 좁은 폭은 앱의 보스 카드다. 맨 위 줄은 바닥 고정 영역(`CalculatorSaveBar`)으로 옮기고, 머리 줄은 배지 · `보스 선택` · `⋯` 이고, 보스
 * 줄은 한 열이다. `⋯` 메뉴가 `스케줄러 데이터 가져오기` 와 `초기화` 를 담는다. 폭 358 의 머리 줄에 버튼 셋이 들어가지 않는다.
 *
 * @example <CalculatorBossCard character={selected} total={board.selectedTotal} bosses={board.selectedBosses} … />
 */
export function CalculatorBossCard({
  character,
  total,
  bosses,
  countedBosses,
  payoutOf,
  menuOpened,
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
  /** 좁은 폭의 메뉴를 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly menuOpened?: boolean
  readonly onOpenPicker: () => void
  readonly onImport: () => void
  readonly onReset: () => void
  readonly onChangeDifficulty: (bossKey: string, difficulty: BossDifficulty) => void
  readonly onChangePartySize: (bossKey: string, partySize: number) => void
  readonly onOpenParty: (bossKey: string) => void
}) {
  const phone = useFrame() === 'phone'
  return (
    <section aria-label={`${character.name} 보스`} className="flex min-w-0 flex-1 flex-col rounded-[14px] bg-panel pb-1.5">
      {phone ? null : <CharacterTotalLine character={character} total={total} className="px-4 pt-3.5 pb-2" />}
      <div className="flex items-center gap-2 pt-3.5 pr-3 pb-2.5 pl-4">
        <div className="flex min-w-0 flex-1">
          {bosses.length === 0 ? (
            <span className="text-xs text-text-muted">이 캐릭터가 잡을 보스를 선택하세요</span>
          ) : (
            <span className="rounded-full bg-accent-soft px-2 py-[3px] text-chip font-semibold text-accent-ink tabular-nums">
              {`${countedBosses} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
            </span>
          )}
        </div>
        {phone || bosses.length === 0 ? null : (
          <button type="button" onClick={onReset} className="flex h-7 shrink-0 items-center rounded-full bg-rise-soft px-[11px] text-xs font-semibold text-rise hover:brightness-95">
            초기화
          </button>
        )}
        <button type="button" onClick={onOpenPicker} className={HEAD_BUTTON}>
          보스 선택
        </button>
        {phone ? (
          <BossCardMenu canReset={bosses.length > 0} opened={menuOpened} onImport={onImport} onReset={onReset} />
        ) : (
          <button type="button" onClick={onImport} className={HEAD_BUTTON}>
            스케줄러 데이터 가져오기
          </button>
        )}
      </div>
      {bosses.length === 0 ? null : (
        <div className={`grid ${phone ? 'grid-cols-1' : 'grid-cols-2'}`}>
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
