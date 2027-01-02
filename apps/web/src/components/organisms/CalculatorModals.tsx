'use client'

import { isPickLocked, toggleCalculatorPick, type CalculatorPickerSections } from '@maple-routine/core/features/boss-profit-calculator/picker'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import type { CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { getMaxPartySize, isSeasonBoss, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { FileText, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'

import { IconButton } from '../atoms/IconButton'
import { Spinner } from '../atoms/Spinner'
import { CharacterFace } from '../molecules/CharacterFace'
import { EmptyState } from '../molecules/EmptyState'
import { LoadingState } from '../molecules/LoadingState'
import { BossPickerBody, BossPickerTray } from './BossPicker'
import { ModalFrame } from './ModalFrame'

/** 창의 제목 줄. 굵은 18 제목과 오른쪽 위 X 다 */
function WindowHead({ title, titleId, onClose }: { readonly title: string; readonly titleId: string; readonly onClose: () => void }) {
  return (
    <div className="flex items-center gap-[3px]">
      <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
        {title}
      </h2>
      <IconButton label="닫기" icon="x" onClick={onClose} />
    </div>
  )
}

/**
 * 계산기의 보스 선택 창(720). 앱의 보스 선택 시트와 같이 파티 스케줄의 보스 고르기를 계산기용으로 연다. 캐릭터는 레일에서 이미 골라 알약으로만
 * 보인다. 지금 고른 보스를 선택 줄에 담고 열고, `적용` 을 눌러야 계산기에 들어간다. 닫으면 버린다. 12개를 고르면 나머지 타일을 막는다.
 *
 * @example <CalculatorBossPickerModal character={character} sections={sections} initial={board.selectedBosses} makeBoss={make} onApply={apply} onClose={close} />
 */
export function CalculatorBossPickerModal({
  character,
  sections,
  initial,
  makeBoss,
  onApply,
  onClose,
}: {
  readonly character: { readonly ocid: string; readonly name: string; readonly imageUrl: string | null }
  /** 시즌 보스 · 보스 관리에 등록한 보스 · 모든 보스 묶음. 연 순간에 한 번 센다 */
  readonly sections: CalculatorPickerSections
  readonly initial: readonly CalculatorBoss[]
  /** 새로 고른 타일의 보스 줄. 보스 관리의 파티 설정을 담는다 */
  readonly makeBoss: (tile: PickerTile) => CalculatorBoss
  readonly onApply: (bosses: CalculatorBoss[]) => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  const [picked, setPicked] = useState<CalculatorBoss[]>(() => [...initial])
  // 선택 줄은 캐릭터 하나의 보스만 든다. 줄 부품이 캐릭터를 함께 받는 모양이라 여기서 붙인다.
  const trayPicked: PartyAppointmentBoss[] = picked.map((boss) => ({ bossKey: boss.bossKey, difficulty: boss.difficulty, ocid: character.ocid }))
  const counted = picked.filter((boss) => !isSeasonBoss(boss.bossKey)).length

  function changeTray(next: readonly PartyAppointmentBoss[]): void {
    // 선택 줄은 난이도를 바꾸거나 하나를 뺀다. 한 캐릭터 안에서 보스 key 는 하나라 key 로 옛 줄을 찾는다.
    setPicked(
      next.flatMap((one) => {
        const before = picked.find((boss) => boss.bossKey === one.bossKey)
        if (before === undefined) return []
        if (before.difficulty === one.difficulty) return [before]
        const difficulty = one.difficulty as CalculatorBoss['difficulty']
        // 난이도마다 최대 인원이 다르다. 넘는 인원은 그 난이도의 최대로 내린다.
        return [{ ...before, difficulty, partySize: Math.min(before.partySize, getMaxPartySize(before.bossKey, difficulty)) }]
      }),
    )
  }

  return (
    <ModalFrame width={720} labelledBy={titleId} onClose={onClose} className="h-[82dvh] overflow-hidden rounded-[28px]">
      <div className="flex min-h-0 flex-1 flex-col gap-[13px] overflow-y-auto px-[22px] pt-[22px] pb-4">
        <WindowHead title="보스 선택" titleId={titleId} onClose={onClose} />
        <BossPickerBody
          character={
            <span className="flex h-10 min-w-0 items-center gap-2 rounded-full bg-field pr-4 pl-1.5">
              <CharacterFace imageUrl={character.imageUrl} name={character.name} size={28} overFrame mirrored />
              <span className="truncate text-sm font-bold text-text">{character.name}</span>
            </span>
          }
          groups={[
            { key: 'season', label: '시즌 보스', tiles: sections.season },
            { key: 'scheduler', label: '스케줄러', tiles: sections.scheduler },
            { key: 'all', label: '모든 보스', tiles: sections.all, onlyWithAll: true },
          ]}
          selectedDifficulty={(tile) => picked.find((boss) => boss.bossKey === tile.bossKey)?.difficulty ?? null}
          isLocked={(tile) => isPickLocked(picked, tile)}
          onPressTile={(tile) => setPicked((current) => toggleCalculatorPick(current, tile, makeBoss))}
        />
      </div>
      <BossPickerTray
        picked={trayPicked}
        grouped={false}
        countLabel={`${counted} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
        confirmLabel="적용"
        onChange={changeTray}
        onConfirm={() => onApply(picked)}
      />
    </ModalFrame>
  )
}

/** 계산 기록 줄 하나의 글자. 화면이 core `records-view` 로 센다 */
export interface CalculatorRecordView {
  readonly id: string
  readonly date: string
  readonly time: string
  /** `첫이름 외 n`. 아는 이름이 없으면 빈 글자다 */
  readonly characters: string
  readonly totalMeso: number
}

/**
 * 기록 줄. 연 기록은 `accent-soft` 판에 `열려 있음` 배지, 나머지는 `panel` 판이다. 삭제를 기다리는 줄은 휴지통 자리에 스피너를 그린다
 */
function RecordRow({
  record,
  opened,
  removing,
  locked,
  onOpen,
  onDelete,
}: {
  readonly record: CalculatorRecordView
  readonly opened: boolean
  /** 이 기록의 삭제를 기다리는 중 */
  readonly removing: boolean
  /** 어느 기록이든 삭제를 기다리는 중. 휴지통이 눌리지 않는다 */
  readonly locked: boolean
  readonly onOpen: () => void
  readonly onDelete: () => void
}) {
  const when = `${record.date} ${record.time}`
  return (
    <div className={`flex items-center gap-1 rounded-[14px] py-1.5 pr-1.5 ${opened ? 'bg-accent-soft' : 'bg-panel'}`}>
      <button type="button" aria-label={`${when} 기록 열기`} onClick={onOpen} className="flex min-w-0 flex-1 flex-col gap-2 rounded-[10px] py-2.5 pr-2 pl-[18px] text-left">
        <span className="flex items-center gap-2">
          <span className="text-sm font-bold text-text">{record.date}</span>
          <span className="text-xs text-text-muted tabular-nums">{record.time}</span>
          {opened ? <span className="flex h-5 items-center rounded-full bg-accent px-2 text-chip-sm font-bold text-on-accent">열려 있음</span> : null}
        </span>
        <span className="flex items-center justify-between gap-2">
          {/* 얼굴을 늘어놓지 않는다. 캐릭터가 여럿이면 날짜와 금액 사이에 얼굴이 설 폭이 모자란다 */}
          <span className="min-w-0 truncate text-xs text-text-muted">{record.characters}</span>
          <span className="shrink-0 text-lg font-bold text-text tabular-nums">{formatMesoUnits(record.totalMeso)}</span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`${when} 기록 지우기`}
        disabled={locked}
        aria-busy={removing}
        onClick={onDelete}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-hover hover:text-text"
      >
        {removing ? <Spinner size={16} /> : <Trash2 size={18} strokeWidth={2} aria-hidden="true" />}
      </button>
    </div>
  )
}

/**
 * 계산 기록 창(480). 앱의 계산 기록 화면과 같이 저장 시각이 늦은 기록부터 늘어놓고, 금액은 지금 결정석 가격으로 다시 센 값이다. 기록을 누르면
 * 그 값으로 계산기가 열리고 창이 닫힌다. 지운 기록은 되살리지 못한다. 기록은 서버가 삭제를 받은 뒤에 줄에서 빠진다.
 *
 * @example <CalculatorRecordsModal records={views} loaded={calculator.loaded} openedId={calculator.openedId} onOpen={open} onDelete={remove} onClose={close} />
 */
export function CalculatorRecordsModal({
  records,
  loaded,
  openedId,
  removingId = null,
  onOpen,
  onDelete,
  onClose,
}: {
  readonly records: readonly CalculatorRecordView[]
  /** 기록 목록을 읽었나. 그 전에는 불러오는 카드가 선다 */
  readonly loaded: boolean
  readonly openedId: string | null
  /** 삭제의 답을 기다리는 기록. 그 줄의 휴지통이 스피너를 그리고, 그동안 모든 휴지통이 눌리지 않는다 */
  readonly removingId?: string | null
  readonly onOpen: (id: string) => void
  readonly onDelete: (id: string) => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  let content
  if (!loaded) content = <LoadingState size="inline" message="불러오고 있어요" />
  else if (records.length === 0)
    content = <EmptyState icon={FileText} title="저장한 기록이 없어요" description="계산기에서 결과 저장을 누르면 여기에 남아요." radius={14} />
  else
    content = (
      <>
        <p className="text-xs text-text-muted">금액은 지금 결정석 가격으로 다시 센 값입니다</p>
        <div className="-mx-[22px] -mb-[22px] flex min-h-0 flex-col gap-2.5 overflow-y-auto px-[22px] pb-[22px]">
          {records.map((record) => (
            <RecordRow
              key={record.id}
              record={record}
              opened={record.id === openedId}
              removing={record.id === removingId}
              locked={removingId !== null}
              onOpen={() => onOpen(record.id)}
              onDelete={() => onDelete(record.id)}
            />
          ))}
        </div>
      </>
    )
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="gap-3 overflow-hidden rounded-[28px] p-[22px]">
      <WindowHead title="계산 기록" titleId={titleId} onClose={onClose} />
      {content}
    </ModalFrame>
  )
}
