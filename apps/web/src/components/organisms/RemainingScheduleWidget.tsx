'use client'

import {
  cycleChecklistOf,
  orderScheduleRows,
  type ChecklistSection,
  type CycleChecklist,
  type ScheduleCycle,
} from '@maple-routine/core/features/remaining-schedule/order'
import { questMarkOf } from '@maple-routine/core/features/remaining-schedule/quest-mark'
import type { ChecklistBoss, ChecklistQuest } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import { CYCLE_LABEL } from '@maple-routine/core/features/schedule-alert/notification-text'
import type { ScheduleRowView } from '@maple-routine/core/features/today/view-model'
import { OVER_FRAME } from '@maple-routine/core/lib/face-crop'
import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { ClearBadge } from '../atoms/ClearBadge'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { Fraction } from '../atoms/Fraction'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { BossIcon } from '../molecules/BossIcon'
import { CharacterFace } from '../molecules/CharacterFace'
import { QuestIcon } from '../molecules/QuestIcon'
import { Segment } from '../molecules/Segment'
import { SideScroller } from '../molecules/SideScroller'
import { WidgetPanel } from '../molecules/WidgetPanel'

const CYCLES: readonly ScheduleCycle[] = ['daily', 'weekly', 'monthly']
const ISSUE_LABEL = { unavailable: '조회 불가', failed: '동기화 실패' } as const
/** 이만큼부터 캐릭터마다 세로 열이다. 하나 · 둘은 가로 줄로 넓게 쓴다 */
const COLUMN_FROM = 3
/** 한 번에 보이는 세로 열. 열 폭은 캐릭터 수와 상관없이 이만큼일 때의 폭이고, 넘치면 가로로 넘긴다 */
const COLUMNS_SHOWN = 6
/** 세로 열 사이. 띠의 `gap-2.5` 와 같아야 열 폭과 넘기는 폭이 열 경계에 맞는다 */
const COLUMN_GAP = 10
const COLUMN_WIDTH = `calc((100% - ${COLUMN_GAP * (COLUMNS_SHOWN - 1)}px) / ${COLUMNS_SHOWN})`
/** 띠 끝에서 화살표(40) 바깥 끝까지. 화살표가 판 가장자리에 걸쳐 열과 12 겹친다 */
const ARROW_OFFSET = 28
/** 세로 열 머리의 얼굴 지름 */
const COLUMN_FACE_SIZE = 32
/** 세로 열 위끝에서 얼굴 원까지. 열의 `pt-2.5` 다 */
const COLUMN_FACE_TOP = 10
/** 열 위끝 위로 얼굴 머리가 나오는 높이. 오버 프레임은 원 위로 지름만큼 그린다 */
const HEAD_ROOM = OVER_FRAME.top * COLUMN_FACE_SIZE - COLUMN_FACE_TOP

/** 화살표 한 번에 넘기는 폭. 열 하나와 사이다 */
function columnStep(track: HTMLElement): number {
  return (track.clientWidth - COLUMN_GAP * (COLUMNS_SHOWN - 1)) / COLUMNS_SHOWN + COLUMN_GAP
}

function IssueBadge({ issue }: { readonly issue: keyof typeof ISSUE_LABEL }) {
  return <span className="shrink-0 rounded-full bg-rise-soft px-2 py-px text-xs font-bold whitespace-nowrap text-rise">{ISSUE_LABEL[issue]}</span>
}

function DoneCheck() {
  return (
    <span role="img" aria-label="모두 끝냄" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success">
      <Check size={14} strokeWidth={2.5} className="text-white" aria-hidden="true" />
    </span>
  )
}

/** 묶음 머리. 이름과 `남은 수/전체`, 다 끝냈으면 `CLEAR` 다. 주간 보스의 남은 수는 주간 한도로 잘라 이름 수보다 작을 수 있다 */
function SectionLabel<T>({ label, section, spread }: { readonly label: string; readonly section: ChecklistSection<T>; readonly spread: boolean }) {
  return (
    <div className={`flex items-center ${spread ? '' : 'gap-1.5'}`}>
      <span className="text-xs font-bold text-text-muted">{label}</span>
      {spread ? <span className="flex-1" /> : null}
      {section.remainingCount === 0 ? <ClearBadge /> : <Fraction now={section.remainingCount} max={section.total} />}
    </div>
  )
}

/**
 * 퀘스트 이름 글자와 지하 수로의 점수. 그림이 없는 퀘스트와 지하 수로가 아이콘 대신 쓴다.
 *
 * 취소선은 이름에만 긋는다. 점수는 끝냈는지가 아니라 몇 점인지를 보이는 값이라 그어 두면 읽기 어렵다.
 */
function QuestText({ label, score, struck = false }: { readonly label: string; readonly score: string | null; readonly struck?: boolean }) {
  return (
    <>
      <span className={`min-w-0 truncate text-xs ${struck ? 'text-text-subtle line-through' : 'font-bold text-text'}`}>{label}</span>
      {score === null ? null : <span className={`shrink-0 text-xs tabular-nums ${struck ? 'text-text-subtle' : 'text-text-muted'}`}>{score}</span>}
    </>
  )
}

function ColumnQuests({ section }: { readonly section: ChecklistSection<ChecklistQuest> }) {
  return (
    <div className="flex flex-col gap-1.5">
      <SectionLabel label="퀘스트" section={section} spread />
      {[...section.remaining, ...section.done].map((quest) => {
        const mark = questMarkOf(quest)
        return (
          <div key={`${quest.contentKey ?? quest.name}`} className={`flex h-5 min-w-0 items-center ${mark.kind === 'icon' ? 'gap-1.5' : 'gap-1'}`}>
            {mark.kind === 'icon' ? (
              <>
                <QuestIcon image={mark.image} crop={mark.crop} size={20} faded={quest.done} />
                <QuestText label={quest.name} score={null} struck={quest.done} />
              </>
            ) : (
              <QuestText label={mark.label} score={mark.score} struck={quest.done} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function bossKeyOf(boss: ChecklistBoss): string {
  return `${boss.bossKey ?? boss.name}:${boss.difficulty}`
}

function ColumnBosses({ section }: { readonly section: ChecklistSection<ChecklistBoss> }) {
  return (
    <div className="flex flex-col gap-1.5">
      <SectionLabel label="보스" section={section} spread />
      {/* 이름이 열에 넘치면 이름만 다음 줄로 넘긴다. 말줄임으로 자르면 어느 보스인지 읽을 수 없다. */}
      {section.remaining.map((boss) => (
        <div key={bossKeyOf(boss)} className="flex min-h-6 min-w-0 items-center gap-1.5">
          <BossIcon bossKey={boss.bossKey} size={24} />
          <DifficultyBadge difficulty={boss.difficulty} size="sm" />
          <span className="min-w-0 text-xs font-bold break-keep text-text">{boss.name}</span>
        </div>
      ))}
      {section.done.length === 0 ? null : (
        <>
          <span className="text-xs text-text-subtle">{`완료 ${section.done.length}`}</span>
          <div className="grid grid-cols-[repeat(4,35px)] gap-[5px]">
            {section.done.map((boss) => (
              <BossIcon key={bossKeyOf(boss)} bossKey={boss.bossKey} size={35} label={boss.name} faded />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** 캐릭터가 셋 이상일 때의 세로 열. 폭은 여섯 명일 때의 폭이다 */
function CharacterColumn({ row, checklist }: { readonly row: ScheduleRowView; readonly checklist: CycleChecklist }) {
  const done = row.syncIssue === null && checklist.remainingCount === 0
  return (
    <article
      aria-label={row.characterName}
      style={{ width: COLUMN_WIDTH }}
      className={`flex shrink-0 flex-col gap-[11px] self-stretch rounded-2xl px-2.5 pt-2.5 pb-[11px] ${done ? 'bg-success-soft' : 'bg-field'}`}
    >
      <div className="flex items-center gap-[5px]">
        <CharacterFace imageUrl={row.imageUrl} name={row.characterName} size={COLUMN_FACE_SIZE} overFrame mirrored unavailable={row.syncIssue === 'unavailable'} />
        <span className="flex min-w-0 items-center gap-[3px]">
          <WorldEmblem worldKey={row.worldKey} height={15} width={14} />
          <span className="truncate text-xs font-bold text-text">{row.characterName}</span>
        </span>
        <span className="flex-1" />
        {row.syncIssue !== null ? <IssueBadge issue={row.syncIssue} /> : done ? <DoneCheck /> : null}
      </div>
      {row.syncIssue !== null ? null : (
        <>
          {checklist.quests === null ? null : <ColumnQuests section={checklist.quests} />}
          {checklist.bosses === null ? null : <ColumnBosses section={checklist.bosses} />}
        </>
      )}
    </article>
  )
}

/** 가로 줄의 끝낸 것. `완료 n` 뒤에 흐린 아이콘을 늘어놓는다 */
function DoneStrip({ count, children }: { readonly count: number; readonly children: ReactNode }) {
  if (count === 0) return null
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-xs text-text-subtle">{`완료 ${count}`}</span>
      <div className="flex flex-wrap gap-[5px]">{children}</div>
    </div>
  )
}

function RowQuests({ section }: { readonly section: ChecklistSection<ChecklistQuest> }) {
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel label="퀘스트" section={section} spread={false} />
      {section.remaining.length === 0 ? null : (
        <div className="flex flex-wrap gap-x-1.5 gap-y-2">
          {section.remaining.map((quest) => {
            const mark = questMarkOf(quest)
            return (
              <div key={quest.contentKey ?? quest.name} className={`flex h-7 w-[156px] min-w-0 items-center ${mark.kind === 'icon' ? 'gap-2' : 'gap-1'}`}>
                {mark.kind === 'icon' ? (
                  <>
                    <QuestIcon image={mark.image} crop={mark.crop} size={28} />
                    <QuestText label={quest.name} score={null} />
                  </>
                ) : (
                  <QuestText label={mark.label} score={mark.score} />
                )}
              </div>
            )
          })}
        </div>
      )}
      <DoneStrip count={section.done.length}>
        {section.done.map((quest) => {
          const mark = questMarkOf(quest)
          if (mark.kind === 'icon') return <QuestIcon key={quest.contentKey ?? quest.name} image={mark.image} crop={mark.crop} size={26} label={quest.name} faded />
          return (
            <span key={quest.contentKey ?? quest.name} className="flex h-[26px] min-w-0 items-center gap-1 opacity-45">
              <QuestText label={mark.label} score={mark.score} />
            </span>
          )
        })}
      </DoneStrip>
    </div>
  )
}

function RowBosses({ section }: { readonly section: ChecklistSection<ChecklistBoss> }) {
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel label="보스" section={section} spread={false} />
      {section.remaining.length === 0 ? null : (
        <div className="flex flex-wrap gap-x-1.5 gap-y-2">
          {section.remaining.map((boss) => (
            <div key={bossKeyOf(boss)} className="flex w-[156px] min-w-0 items-center gap-2">
              <BossIcon bossKey={boss.bossKey} size={36} />
              <span className="flex h-[35px] min-w-0 flex-1 flex-col items-start gap-0.5">
                <DifficultyBadge difficulty={boss.difficulty} size="sm" />
                <span className="w-full truncate text-xs font-bold text-text">{boss.name}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      <DoneStrip count={section.done.length}>
        {section.done.map((boss) => (
          <BossIcon key={bossKeyOf(boss)} bossKey={boss.bossKey} size={34} label={boss.name} faded />
        ))}
      </DoneStrip>
    </div>
  )
}

/** 캐릭터가 하나 · 둘일 때의 가로 줄. 왼쪽에 큰 얼굴, 오른쪽에 묶음을 넓게 늘어놓는다 */
function CharacterRow({ row, checklist }: { readonly row: ScheduleRowView; readonly checklist: CycleChecklist }) {
  const done = row.syncIssue === null && checklist.remainingCount === 0
  return (
    <article
      aria-label={row.characterName}
      className={`flex items-center gap-[22px] rounded-[18px] py-3.5 pr-[13px] pl-4 ${done ? 'bg-success-soft' : 'bg-field'}`}
    >
      <div className="flex w-28 shrink-0 flex-col items-center gap-1.5">
        <CharacterFace imageUrl={row.imageUrl} name={row.characterName} size={64} overFrame mirrored unavailable={row.syncIssue === 'unavailable'} />
        <span className="flex max-w-full items-center gap-[3px]">
          <WorldEmblem worldKey={row.worldKey} height={15} width={14} />
          <span className="truncate text-xs font-bold text-text">{row.characterName}</span>
        </span>
        {row.syncIssue !== null ? <IssueBadge issue={row.syncIssue} /> : done ? <DoneCheck /> : null}
      </div>
      {row.syncIssue !== null ? null : (
        <div className="flex min-w-0 flex-1 flex-col gap-[13px]">
          {checklist.quests === null ? null : <RowQuests section={checklist.quests} />}
          {checklist.bosses === null ? null : <RowBosses section={checklist.bosses} />}
        </div>
      )}
    </article>
  )
}

/**
 * 남은 스케줄. `일일` · `주간` · `월간` 탭마다 캐릭터의 퀘스트와 보스를 끝낸 것까지 그린다. 캐릭터가 셋 이상이면 여섯 명 폭의 세로 열이고
 * 일곱 명부터 양옆 화살표로 넘긴다. 하나 · 둘이면 가로 줄이다. 차례는 앱 위젯과 같다(실패가 맨 뒤 · 남은 수가 많은 순 · 캐릭터 관리 순서).
 *
 * @example <RemainingScheduleWidget rows={view.schedule} />
 */
export function RemainingScheduleWidget({ rows, initialCycle = 'daily' }: { readonly rows: readonly ScheduleRowView[]; readonly initialCycle?: ScheduleCycle }) {
  const [cycle, setCycle] = useState<ScheduleCycle>(initialCycle)
  const ordered = orderScheduleRows(rows, cycle)
  const columns = ordered.length >= COLUMN_FROM
  return (
    <WidgetPanel
      title="남은 스케줄"
      trailing={<Segment label="남은 스케줄 주기" options={CYCLES} selected={cycle} onSelect={setCycle} labelOf={(one) => CYCLE_LABEL[one]} />}
    >
      {ordered.length === 0 ? <p className="text-xs text-text-muted">추적 중인 캐릭터가 없습니다</p> : null}
      {columns ? (
        // 탭을 바꾸면 열 차례를 다시 세우므로 처음 자리로 돌아간다. 넘긴 자리를 두면 다른 캐릭터가 그 자리에 선다.
        <SideScroller
          labels={{ prev: '이전 캐릭터', next: '다음 캐릭터' }}
          arrowOffset={ARROW_OFFSET}
          stepOf={columnStep}
          startKey={cycle}
          arrows={ordered.length > COLUMNS_SHOWN}
          bleedTop={HEAD_ROOM}
          className="flex items-stretch gap-2.5"
        >
          {ordered.map((row) => (
            <CharacterColumn key={row.ocid} row={row} checklist={cycleChecklistOf(row.checklist, cycle)} />
          ))}
        </SideScroller>
      ) : (
        <div className="flex flex-col gap-2">
          {ordered.map((row) => (
            <CharacterRow key={row.ocid} row={row} checklist={cycleChecklistOf(row.checklist, cycle)} />
          ))}
        </div>
      )}
    </WidgetPanel>
  )
}
