'use client'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import {
  cycleChecklistOf,
  orderScheduleRows,
  type ChecklistSection,
  type CycleChecklist,
  type ScheduleCycle,
} from '@maple-routine/core/features/remaining-schedule/order'
import { questMarkOf, type QuestMark } from '@maple-routine/core/features/remaining-schedule/quest-mark'
import type { ChecklistBoss, ChecklistQuest } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import { CYCLE_LABEL } from '@maple-routine/core/features/schedule-alert/notification-text'
import type { ScheduleRowView } from '@maple-routine/core/features/today/view-model'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { DIFFICULTY_BADGE_COLORS } from '@maple-routine/tokens/difficulty-badge'
import { questColorsOf, type QuestColors } from '@maple-routine/tokens/quest-color'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { useId, useState, type CSSProperties } from 'react'

import { useFrame } from '../../frame/use-frame'
import { ClearBadge } from '../atoms/ClearBadge'
import { DoneShade } from '../atoms/DoneShade'
import { Fraction } from '../atoms/Fraction'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { BossIcon } from '../molecules/BossIcon'
import { BossRingPortrait } from '../molecules/BossRingPortrait'
import { CharacterFace } from '../molecules/CharacterFace'
import { QuestIcon } from '../molecules/QuestIcon'
import { Segment } from '../molecules/Segment'
import { WidgetPanel } from '../molecules/WidgetPanel'

const CYCLES: readonly ScheduleCycle[] = ['daily', 'weekly', 'monthly']
const ISSUE_LABEL = { unavailable: '조회 불가', failed: '동기화 실패' } as const

/** 이름표 안의 지역 아이콘 */
const CHIP_ICON_SIZE = 20
/** 끝낸 퀘스트의 지역 아이콘. 이름표 높이와 같다 */
const DONE_QUEST_SIZE = 28
/** 남은 보스 초상의 지름. 그 둘레에 난이도 고리와 배지를 두른다 */
const LEFT_BOSS_PORTRAIT_SIZE = 32
/** 끝낸 보스의 고리까지 더한 지름 · 초상의 지름 · 고리의 두께 */
const DONE_BOSS_SIZE = 36
const DONE_BOSS_PORTRAIT_SIZE = 32
const DONE_BOSS_RING_WIDTH = 3

function IssueBadge({ issue }: { readonly issue: keyof typeof ISSUE_LABEL }) {
  return <span className="shrink-0 rounded-full bg-rise-soft px-2 py-px text-xs font-bold whitespace-nowrap text-rise">{ISSUE_LABEL[issue]}</span>
}

/** 그 탭에 담긴 것이 없는 캐릭터의 표시. 묶음이 없어 `CLEAR` 를 달 곳이 없다 */
function DoneCheck() {
  return (
    <span role="img" aria-label="모두 끝냄" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success">
      <Check size={14} strokeWidth={2.5} className="text-white" aria-hidden="true" />
    </span>
  )
}

/** 묶음의 `남은 수/전체`. 다 끝냈으면 `CLEAR` 다. 주간 보스의 남은 수는 주간 한도로 잘라 초상 수보다 작을 수 있다 */
function SectionCount<T>({ section }: { readonly section: ChecklistSection<T> }) {
  return section.remainingCount === 0 ? <ClearBadge /> : <Fraction now={section.remainingCount} max={section.total} />
}

/** 묶음 머리. 이름과 수 */
function SectionLabel<T>({ label, section }: { readonly label: string; readonly section: ChecklistSection<T> }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs font-bold text-text-muted">{label}</span>
      <SectionCount section={section} />
    </div>
  )
}

/** 이름표의 라이트 · 다크 색을 CSS 변수로 넘긴다. 인라인 색으로는 테마마다 다른 색을 줄 수 없다 */
function chipColorStyle({ light, dark }: QuestColors): CSSProperties {
  return {
    '--quest-bg': light.background,
    '--quest-ink': light.ink,
    '--quest-bg-dark': dark.background,
    '--quest-ink-dark': dark.ink,
  } as CSSProperties
}

/** 남은 퀘스트의 이름표. 바탕과 글자는 아이콘의 색이고, 색을 모르면 판과 글자의 색이다 */
function QuestChip({ quest, mark }: { readonly quest: ChecklistQuest; readonly mark: Extract<QuestMark, { kind: 'icon' }> }) {
  const colors = questColorsOf(quest.contentKey)
  return (
    <span
      style={colors === null ? undefined : chipColorStyle(colors)}
      className={`flex h-7 min-w-0 items-center gap-[5px] rounded-[7px] pr-2 pl-1 ${
        colors === null
          ? 'bg-panel text-text'
          : 'bg-[var(--quest-bg)] text-[var(--quest-ink)] dark:bg-[var(--quest-bg-dark)] dark:text-[var(--quest-ink-dark)]'
      }`}
    >
      <QuestIcon image={mark.image} crop={mark.crop} size={CHIP_ICON_SIZE} />
      <span className="min-w-0 truncate text-xs font-bold">{quest.name}</span>
    </span>
  )
}

/** 그림이 없는 퀘스트와 지하 수로의 이름표. 끝냈으면 앞에 체크를 놓고 글자를 흐리게 한다 */
function QuestTextChip({ mark, done }: { readonly mark: Extract<QuestMark, { kind: 'text' }>; readonly done: boolean }) {
  return (
    <span
      role={done ? 'img' : undefined}
      aria-label={done ? `${mark.label}${mark.score === null ? '' : ` ${mark.score}`} 완료` : undefined}
      className="flex h-7 min-w-0 items-center gap-1 rounded-[7px] bg-panel px-2"
    >
      {done ? <Check size={13} strokeWidth={3.5} className="shrink-0 text-text-subtle" aria-hidden="true" /> : null}
      <span className={`min-w-0 truncate text-xs font-bold ${done ? 'text-text-subtle' : 'text-text'}`}>{mark.label}</span>
      {mark.score === null ? null : <span className={`shrink-0 text-xs tabular-nums ${done ? 'text-text-subtle' : 'text-text-muted'}`}>{mark.score}</span>}
    </span>
  )
}

/** 표에 없는 컨텐츠는 key 가 없어 이름이 겹칠 수 있다. 차례를 붙여 키가 둘이 되지 않게 한다 */
function questKeyOf(quest: ChecklistQuest, index: number): string {
  return `${quest.contentKey ?? quest.name}-${index}`
}

/** 퀘스트 묶음의 본문. 남은 퀘스트의 이름표 아래에 끝낸 퀘스트의 아이콘을 둔다. 끝낸 것은 이름 글자가 없어 읽어 줄 이름을 단다 */
function QuestSet({ section }: { readonly section: ChecklistSection<ChecklistQuest> }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {section.remaining.length === 0 ? null : (
        <div className="flex flex-wrap gap-1.5">
          {section.remaining.map((quest, index) => {
            const mark = questMarkOf(quest)
            return mark.kind === 'icon' ? (
              <QuestChip key={questKeyOf(quest, index)} quest={quest} mark={mark} />
            ) : (
              <QuestTextChip key={questKeyOf(quest, index)} mark={mark} done={false} />
            )
          })}
        </div>
      )}
      {section.done.length === 0 ? null : (
        <div className="flex flex-wrap gap-1">
          {section.done.map((quest, index) => {
            const mark = questMarkOf(quest)
            return mark.kind === 'icon' ? (
              <QuestIcon key={questKeyOf(quest, index)} image={mark.image} crop={mark.crop} size={DONE_QUEST_SIZE} label={`${quest.name} 완료`} done />
            ) : (
              <QuestTextChip key={questKeyOf(quest, index)} mark={mark} done />
            )
          })}
        </div>
      )}
    </div>
  )
}

function bossKeyOf(boss: ChecklistBoss): string {
  return `${boss.bossKey ?? boss.name}:${boss.difficulty}`
}

/** 남은 보스의 초상. 난이도 고리와 배지를 두르고 이름은 읽어 주는 글에만 둔다 */
function LeftBoss({ boss }: { readonly boss: ChecklistBoss }) {
  return (
    <BossRingPortrait
      portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
      label={boss.name}
      difficulty={boss.difficulty}
      portraitSize={LEFT_BOSS_PORTRAIT_SIZE}
    />
  )
}

/** 끝낸 보스의 초상. 난이도 배지 없이 배지의 테두리색과 칠로 고리만 두른다. 고리의 난이도는 잡은 난이도다 */
function DoneBoss({ boss }: { readonly boss: ChecklistBoss }) {
  const { border, gradient } = DIFFICULTY_BADGE_COLORS[boss.difficulty]
  // 고리마다 다른 id 다. 한 페이지에 같은 id 가 여럿이면 문서가 틀리고, 한 고리를 지우면 남은 고리의 칠이 사라질 수 있다.
  const fillId = useId()
  const center = DONE_BOSS_SIZE / 2
  const radius = center - DONE_BOSS_RING_WIDTH / 2
  const inset = (DONE_BOSS_SIZE - DONE_BOSS_PORTRAIT_SIZE) / 2
  return (
    <span className="relative block shrink-0" style={{ width: DONE_BOSS_SIZE, height: DONE_BOSS_SIZE }}>
      <span className="absolute block overflow-hidden rounded-full" style={{ left: inset, top: inset }}>
        <BossIcon bossKey={boss.bossKey} size={DONE_BOSS_PORTRAIT_SIZE} label={`${DIFFICULTY_NAME[boss.difficulty]} ${boss.name} 완료`} shape="circle" />
        <DoneShade checkSize={17} />
      </span>
      <svg aria-hidden="true" width={DONE_BOSS_SIZE} height={DONE_BOSS_SIZE} className="absolute top-0 left-0">
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={gradient[0]} />
            <stop offset="1" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r={radius} fill="none" stroke={border} strokeWidth={DONE_BOSS_RING_WIDTH} />
        <circle cx={center} cy={center} r={radius} fill="none" stroke={`url(#${fillId})`} strokeWidth={DONE_BOSS_RING_WIDTH / 2} />
      </svg>
    </span>
  )
}

/** 보스 묶음의 본문. 남은 보스 아래에 끝낸 보스를 둔다 */
function BossSet({ section }: { readonly section: ChecklistSection<ChecklistBoss> }) {
  return (
    <div className="flex flex-col gap-2">
      {section.remaining.length === 0 ? null : (
        // 고리 자리가 고리보다 넓어 왼쪽이 비므로 그만큼 당겨 묶음 이름과 왼쪽 끝을 맞춘다.
        <div className="-ml-0.5 flex flex-wrap gap-x-1.5 gap-y-1">
          {section.remaining.map((boss) => (
            <LeftBoss key={bossKeyOf(boss)} boss={boss} />
          ))}
        </div>
      )}
      {section.done.length === 0 ? null : (
        <div className="flex flex-wrap gap-1">
          {section.done.map((boss) => (
            <DoneBoss key={bossKeyOf(boss)} boss={boss} />
          ))}
        </div>
      )}
    </div>
  )
}

/** 퀘스트 묶음과 그 아래 보스 묶음. 칸과 좁은 폭의 펼친 줄이 함께 쓴다 */
function Checklist({ checklist, className = '' }: { readonly checklist: CycleChecklist; readonly className?: string }) {
  const { quests, bosses } = checklist
  return (
    <div className={`flex flex-col gap-[13px] ${className}`}>
      {quests === null ? null : (
        <div className="flex flex-col gap-1.5">
          <SectionLabel label="퀘스트" section={quests} />
          <QuestSet section={quests} />
        </div>
      )}
      {bosses === null ? null : (
        <div className="flex flex-col gap-1.5">
          <SectionLabel label="보스" section={bosses} />
          <BossSet section={bosses} />
        </div>
      )}
    </div>
  )
}

/** 캐릭터의 얼굴 · 월드 엠블럼 · 이름 */
function CharacterName({ row, faceSize }: { readonly row: ScheduleRowView; readonly faceSize: number }) {
  return (
    <>
      <CharacterFace imageUrl={row.imageUrl} name={row.characterName} size={faceSize} overFrame mirrored unavailable={row.syncIssue === 'unavailable'} />
      <span className="flex min-w-0 items-center gap-[3px]">
        <WorldEmblem worldKey={row.worldKey} height={15} width={14} />
        <span className="truncate text-xs font-bold text-text">{row.characterName}</span>
      </span>
    </>
  )
}

/** 실패도 아니고 그 탭에 남은 것도 없는 캐릭터인가. 칸과 줄이 옅은 초록이 된다 */
function isCleared(row: ScheduleRowView, checklist: CycleChecklist): boolean {
  return row.syncIssue === null && checklist.remainingCount === 0
}

/** 그 탭에 담긴 퀘스트 · 보스가 하나도 없는가 */
function isEmpty(checklist: CycleChecklist): boolean {
  return checklist.quests === null && checklist.bosses === null
}

/** 캐릭터가 둘 이상일 때의 칸. 위에 얼굴과 이름, 아래에 묶음을 둔다 */
function CharacterCell({ row, checklist }: { readonly row: ScheduleRowView; readonly checklist: CycleChecklist }) {
  const empty = isEmpty(checklist)
  return (
    <article aria-label={row.characterName} className={`flex min-w-0 flex-col gap-2 rounded-2xl px-3 pt-2.5 pb-3 ${isCleared(row, checklist) ? 'bg-success-soft' : 'bg-field'}`}>
      <div className="flex items-center gap-2">
        <CharacterName row={row} faceSize={32} />
        <span className="flex-1" />
        {row.syncIssue !== null ? <IssueBadge issue={row.syncIssue} /> : empty ? <DoneCheck /> : null}
      </div>
      {row.syncIssue !== null || empty ? null : <Checklist checklist={checklist} />}
    </article>
  )
}

/** 가로 한 줄의 묶음 머리. 이름 아래에 수를 두고, 두 묶음의 본문이 같은 곳에서 시작하도록 폭을 정해 둔다 */
function LineLabel<T>({ label, section, cleared }: { readonly label: string; readonly section: ChecklistSection<T>; readonly cleared: boolean }) {
  return (
    <span className="flex w-[54px] shrink-0 flex-col items-start gap-0.5">
      <span className="text-xs font-bold text-text-muted">{label}</span>
      {/* 다 끝낸 줄은 배지와 바탕이 같은 색이라 배지의 여백이 빈칸으로 보인다. 그만큼 당겨 이름과 왼쪽 끝을 맞춘다. */}
      <span className={`flex ${cleared ? '-ml-2' : ''}`}>
        <SectionCount section={section} />
      </span>
    </span>
  )
}

/** 캐릭터가 하나일 때 폭을 다 쓰는 가로 한 줄. 넓은 폭은 폭이 모자랄 때만, 중간 폭은 늘 보스 묶음이 아래 줄이다 */
function CharacterLine({ row, checklist, mid }: { readonly row: ScheduleRowView; readonly checklist: CycleChecklist; readonly mid: boolean }) {
  const cleared = isCleared(row, checklist)
  const { quests, bosses } = checklist
  return (
    <article aria-label={row.characterName} className={`flex min-h-[60px] items-center gap-3 rounded-2xl px-3.5 py-2 ${cleared ? 'bg-success-soft' : 'bg-field'}`}>
      <div className={`flex shrink-0 items-center gap-2 ${mid ? 'w-[124px]' : 'w-[148px]'}`}>
        <CharacterName row={row} faceSize={32} />
      </div>
      {row.syncIssue !== null ? (
        <IssueBadge issue={row.syncIssue} />
      ) : isEmpty(checklist) ? (
        <DoneCheck />
      ) : (
        <div className={`flex min-w-0 flex-1 ${mid ? 'flex-col gap-2' : 'flex-wrap items-center gap-x-6 gap-y-2'}`}>
          {quests === null ? null : (
            <div className="flex min-w-0 items-center gap-3">
              <LineLabel label="퀘스트" section={quests} cleared={cleared} />
              <QuestSet section={quests} />
            </div>
          )}
          {bosses === null ? null : (
            <div className="flex min-w-0 items-center gap-3">
              <LineLabel label="보스" section={bosses} cleared={cleared} />
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                {bosses.remaining.map((boss) => (
                  <LeftBoss key={bossKeyOf(boss)} boss={boss} />
                ))}
                {bosses.done.length === 0 ? null : (
                  <span className={`flex flex-wrap gap-1 ${bosses.remaining.length === 0 ? '' : 'ml-1.5'}`}>
                    {bosses.done.map((boss) => (
                      <DoneBoss key={bossKeyOf(boss)} boss={boss} />
                    ))}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  )
}

/** 접힌 줄의 남은 수. `퀘스트 n개` · `보스 n개` 이고 0 인 묶음은 적지 않는다 */
function Amounts({ checklist }: { readonly checklist: CycleChecklist }) {
  const quests = checklist.quests?.remainingCount ?? 0
  const bosses = checklist.bosses?.remainingCount ?? 0
  return (
    <span className="flex shrink-0 gap-2.5 text-xs text-text-muted">
      {quests > 0 ? (
        <span>
          퀘스트 <b className="text-text tabular-nums">{quests}</b>개
        </span>
      ) : null}
      {bosses > 0 ? (
        <span>
          보스 <b className="text-text tabular-nums">{bosses}</b>개
        </span>
      ) : null}
    </span>
  )
}

/**
 * 좁은 폭의 캐릭터 한 줄(높이 48). 앱 위젯의 줄과 같이 얼굴 · 월드 엠블럼 · 이름 · 남은 수(다 끝냈으면 `CLEAR`) · 펼침 화살표이고, 누르면
 * 퀘스트 아래에 보스를 펼친다. 실패한 캐릭터는 남은 것을 모르고, 그 탭에 담긴 것이 없으면 보여 줄 것이 없어 펼치지 않는다
 */
function FoldedRow({
  row,
  checklist,
  open,
  onToggle,
}: {
  readonly row: ScheduleRowView
  readonly checklist: CycleChecklist
  readonly open: boolean
  readonly onToggle: () => void
}) {
  const cleared = isCleared(row, checklist)
  const openable = row.syncIssue === null && !isEmpty(checklist)
  const head = (
    <>
      <CharacterName row={row} faceSize={28} />
      <span className="flex-1" />
      {row.syncIssue !== null ? <IssueBadge issue={row.syncIssue} /> : cleared ? <ClearBadge /> : <Amounts checklist={checklist} />}
    </>
  )
  return (
    <article aria-label={row.characterName} className={`flex flex-col rounded-2xl px-3 ${cleared ? 'bg-success-soft' : 'bg-field'}`}>
      {openable ? (
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex h-12 items-center gap-2 text-left">
          {head}
          {open ? (
            <ChevronUp size={14} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-text-muted" />
          ) : (
            <ChevronDown size={14} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-text-subtle" />
          )}
        </button>
      ) : (
        <div className="flex h-12 items-center gap-2">{head}</div>
      )}
      {openable && open ? <Checklist checklist={checklist} className="pb-3.5" /> : null}
    </article>
  )
}

/**
 * 남은 스케줄. `일일` · `주간` · `월간` 탭마다 캐릭터의 퀘스트와 보스를 끝낸 것까지 그린다. 넓은 폭은 캐릭터마다 칸 하나를 한 줄에 셋씩,
 * 중간 폭은 둘씩 놓고 넘치면 다음 줄로 내린다. 둘이면 반씩 쓰고, 하나면 폭을 다 쓰는 가로 한 줄이다. 차례는 앱 위젯과 같다(실패가 맨 뒤 · 남은
 * 수가 많은 순 · 캐릭터 관리 순서).
 *
 * 좁은 폭은 앱 위젯과 같이 캐릭터마다 접힌 줄이고 한 번에 한 줄만 펼친다. 여섯 명을 다 펼치면 위젯이 화면 몇 개 길이가 된다. 탭을 바꾸면
 * 펼친 줄을 접는다. 접힌 줄의 남은 수와 펼친 이름이 다른 주기를 가리키지 않게 하려는 것이다.
 *
 * @example <RemainingScheduleWidget rows={view.schedule} />
 */
export function RemainingScheduleWidget({ rows, initialCycle = 'daily' }: { readonly rows: readonly ScheduleRowView[]; readonly initialCycle?: ScheduleCycle }) {
  const frame = useFrame()
  const [cycle, setCycle] = useState<ScheduleCycle>(initialCycle)
  const [openOcid, setOpenOcid] = useState<string | null>(null)
  const characters = orderScheduleRows(rows, cycle).map((row) => ({ row, checklist: cycleChecklistOf(row.checklist, cycle) }))
  const [only] = characters
  return (
    <WidgetPanel
      title="남은 스케줄"
      trailing={
        <Segment
          label="남은 스케줄 주기"
          options={CYCLES}
          selected={cycle}
          onSelect={(next) => {
            setCycle(next)
            setOpenOcid(null)
          }}
          labelOf={(one) => CYCLE_LABEL[one]}
        />
      }
    >
      {only === undefined ? (
        <p className="text-xs text-text-muted">추적 중인 캐릭터가 없습니다</p>
      ) : frame === 'phone' ? (
        <div className="flex flex-col gap-1.5">
          {characters.map(({ row, checklist }) => (
            <FoldedRow
              key={row.ocid}
              row={row}
              checklist={checklist}
              open={openOcid === row.ocid}
              // 열린 줄을 다시 누르면 닫는다. 닫는 곳이 화살표뿐이면 어디를 눌러야 닫히는지 배워야 한다.
              onToggle={() => setOpenOcid((current) => (current === row.ocid ? null : row.ocid))}
            />
          ))}
        </div>
      ) : characters.length === 1 ? (
        <CharacterLine row={only.row} checklist={only.checklist} mid={frame === 'mid'} />
      ) : (
        <div className={`grid gap-2 ${frame === 'mid' || characters.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {characters.map(({ row, checklist }) => (
            <CharacterCell key={row.ocid} row={row} checklist={checklist} />
          ))}
        </div>
      )}
    </WidgetPanel>
  )
}
