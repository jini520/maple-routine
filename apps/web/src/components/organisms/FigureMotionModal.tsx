'use client'

import {
  FIGURE_ACTION_GROUPS,
  FIGURE_DURATIONS_MS,
  FIGURE_NAMES,
  MAX_FIGURE_ACTIONS,
  MAX_FIGURE_EMOTIONS,
  PICKABLE_EMOTIONS,
  toggleFigureAction,
  toggleFigureEmotion,
} from '@maple-routine/core/features/figure-motion/config'
import { SHEET_FRAMES, tileStepIndexAt, tileSteps } from '@maple-routine/core/features/figure-motion/steps'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { lookFrameKey, lookFrameUrl } from '@maple-routine/core/lib/character-look'
import type { FigureDurationMs, FigureMotion, LookAction, LookEmotion } from '@maple-routine/core/types/figure-motion'
import { Check } from 'lucide-react'
import { useEffect, useId, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'

import { useGoodLookFrames, useReducedMotion } from '../../lib/use-figure-steps'
import { Button } from '../atoms/Button'
import { CheckBox } from '../atoms/CheckBox'
import { IconButton } from '../atoms/IconButton'
import { RepresentativeFigure } from '../molecules/RepresentativeFigure'
import { Segment } from '../molecules/Segment'
import { ModalFrame } from './ModalFrame'

/** 칸 상자 높이. 앱 시트의 칸과 같다 */
const TILE_HEIGHT = 76
/** 행동 칸은 앱 위젯 그림과 같은 배율로 전신을, 표정 칸은 얼굴을 키워 그린다. 앱 시트와 같은 값이다 */
const ACTION_SCALE = 0.76
const FACE_SCALE = 1.7
/** 그림 안의 캐릭터 기준점(300×300 그림 px). 행동은 발이 칸 바닥에 오게, 표정은 얼굴이 칸 가운데 오게 */
const ACTION_ANCHOR = { x: 150, top: 114 }
const FACE_ANCHOR = { x: 146, y: 152 }
const SOURCE_SIZE = 300
/** 칸이 함께 쓰는 시계의 한 박자. 가장 짧은 칸(깜빡임)과 같다 */
const TICK_MS = 50

const TABS = ['action', 'emotion'] as const
type Tab = (typeof TABS)[number]
const DURATION_OPTIONS = FIGURE_DURATIONS_MS.map(String)

/** 칸이 함께 쓰는 시계. 칸마다 자기 그림이 바뀔 때만 다시 그린다 */
interface SheetClock {
  readonly now: () => number
  readonly subscribe: (listener: () => void) => () => void
}

function createSheetClock(): SheetClock & { tick: () => void } {
  let now = 0
  const listeners = new Set<() => void>()
  return {
    now: () => now,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    tick: () => {
      now += TICK_MS
      listeners.forEach((listener) => listener())
    },
  }
}

/** 움직임 줄이기면 멈춰 첫 그림에 선다 */
function useSheetClock(): SheetClock {
  const reduceMotion = useReducedMotion()
  const [clock] = useState(createSheetClock)

  useEffect(() => {
    if (reduceMotion) return
    const timer = setInterval(clock.tick, TICK_MS)
    return () => clearInterval(timer)
  }, [clock, reduceMotion])

  return clock
}

/** 칸 그림. 그 동작의 정상 그림을 겹쳐 깔고 지금 차례의 한 장만 보이며, 칸 가운데를 축으로 좌우를 뒤집는다. 빈 그림 차례는 건너뛴다 */
function TileFigure({
  clock,
  imageUrl,
  code,
  good,
}: {
  readonly clock: SheetClock
  readonly imageUrl: string
  readonly code: LookAction | LookEmotion
  /** 받아 본 정상 그림의 열쇠. 다 받아 보기 전이면 `null` 이고 아무것도 그리지 않는다 */
  readonly good: ReadonlySet<string> | null
}) {
  // 빈 그림 차례는 칸의 한 바퀴에서 뺀다. 붙잡아 두면 칸이 멈춘 것처럼 보인다.
  const steps = useMemo(() => (good === null ? [] : tileSteps(code).filter((step) => good.has(lookFrameKey(step.frame)))), [code, good])
  const index = useSyncExternalStore(clock.subscribe, () => (steps.length === 0 ? 0 : tileStepIndexAt(steps, clock.now())), () => 0)
  const step = steps[index]
  if (step === undefined) return null
  const shownKey = lookFrameKey(step.frame)
  const layers = [...new Map(steps.map((each) => [lookFrameKey(each.frame), each.frame])).entries()]
  const isFace = code.startsWith('E')
  const scale = isFace ? FACE_SCALE : ACTION_SCALE
  const size = SOURCE_SIZE * scale
  const left = -(isFace ? FACE_ANCHOR.x : ACTION_ANCHOR.x) * scale
  const top = isFace ? TILE_HEIGHT / 2 - FACE_ANCHOR.y * scale : -ACTION_ANCHOR.top * scale

  return (
    <span className="absolute inset-0" style={{ transform: `translateY(${-step.liftPx}px) scaleX(-1)` }}>
      {layers.map(([key, frame]) => (
        <img
          key={key}
          src={lookFrameUrl(imageUrl, frame)}
          alt=""
          className="absolute max-w-none"
          style={{ left: '50%', marginLeft: left, top, width: size, height: size, opacity: key === shownKey ? 1 : 0 }}
        />
      ))}
    </span>
  )
}

/** 미리 자른 칸 그림 한 장. 칸 상자를 그대로 채우고, 자를 때 이미 좌우를 뒤집었다 */
function TileArt({ src }: { readonly src: string }) {
  return <img src={src} alt="" className="absolute top-0 left-1/2 max-w-none" style={{ width: TILE_HEIGHT, height: TILE_HEIGHT, marginLeft: -TILE_HEIGHT / 2 }} />
}

/** 칸 하나. 고른 칸은 상자 오른쪽 아래에 체크 원이 붙고 이름이 굵다. 다 고른 뒤 고르지 않은 칸은 35% 로 흐리고 누를 수 없다 */
function Tile({
  clock,
  imageUrl,
  code,
  art,
  good,
  selected,
  locked,
  onClick,
}: {
  readonly clock: SheetClock
  readonly imageUrl: string
  readonly code: LookAction | LookEmotion
  readonly art: string | null
  readonly good: ReadonlySet<string> | null
  readonly selected: boolean
  readonly locked: boolean
  readonly onClick: () => void
}) {
  const name = FIGURE_NAMES[code]
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      disabled={locked}
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 px-1 pb-3 disabled:opacity-35"
    >
      <span className="relative self-stretch" style={{ height: TILE_HEIGHT }}>
        <span className="absolute inset-0 overflow-hidden rounded-[14px] bg-hover">
          {art === null ? <TileFigure clock={clock} imageUrl={imageUrl} code={code} good={good} /> : <TileArt src={art} />}
        </span>
        {selected ? (
          <span className="absolute -right-[3px] -bottom-[3px] flex size-[22px] items-center justify-center rounded-full border-[3px] border-field bg-accent text-on-accent">
            <Check size={12} strokeWidth={3} aria-hidden="true" />
          </span>
        ) : null}
      </span>
      <span className={`text-11 whitespace-nowrap ${selected ? 'font-bold text-text' : 'text-text-muted'}`}>{name}</span>
    </button>
  )
}

function TileCard({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col rounded-[22px] bg-field px-2.5 pt-[11px] pb-[3px]">
      <h3 className="pb-2 pl-[5px] text-xs font-bold text-text">{label}</h3>
      <div className="grid grid-cols-7">{children}</div>
    </section>
  )
}

/**
 * `대표 캐릭터 동작` 창(720). 앱의 `FigureMotionSheet` 를 옮긴 것이다. 행동과 표정은 머리의 세그먼트로 한쪽씩 보이고, 칸마다 그 캐릭터가
 * 그 동작을 하는 그림이 선다. 바닥 트레이에서 동작 시간 · 쉬는 시간을 고르고 고른 조합을 인사 줄 크기로 미리 본다. `적용` 을 눌러야
 * 넘기고, 닫으면 버린다.
 *
 * `적용` 은 `onApply` 가 끝난 뒤에 창을 닫는다. 서버가 받지 않아 던지면 고른 것을 둔 채 창에 남고, 다른 기기 때문에 거절된 저장은
 * 다시 눌러도 같은 답이라 닫는다.
 *
 * @example <FigureMotionModal name={view.name} imageUrl={view.imageUrl} motion={view.motion} onApply={apply} onClose={close} />
 */
export function FigureMotionModal({
  name,
  imageUrl,
  motion,
  tileArt,
  onApply,
  onClose,
}: {
  readonly name: string
  readonly imageUrl: string
  /** 지금 고른 값. 창은 이것으로 시작한다 */
  readonly motion: FigureMotion
  /** 칸마다 미리 자른 그림(76 × 76). 화면 캔버스가 데모 캐릭터의 칸 그림을 넣는다. 넥슨 프레임을 받을 수 없어서다. 웹 화면은 넘기지 않는다 */
  readonly tileArt?: (code: LookAction | LookEmotion) => string
  /** 고른 값의 저장. 서버가 받지 않으면 던진다 */
  readonly onApply: (motion: FigureMotion) => void | Promise<void>
  readonly onClose: () => void
}) {
  const titleId = useId()
  const clock = useSheetClock()
  // 칸이 넥슨의 빈 그림을 그리지 않게 칸 그림을 먼저 받아 본다. 캔버스는 미리 자른 칸 그림을 넣어 받지 않는다.
  const good = useGoodLookFrames(tileArt === undefined ? imageUrl : null, SHEET_FRAMES)
  const [draft, setDraft] = useState(motion)
  const [tab, setTab] = useState<Tab>('action')
  const complete = draft.actions.length > 0 && draft.emotions.length > 0
  const actionsFull = draft.actions.length >= MAX_FIGURE_ACTIONS
  const emotionsFull = draft.emotions.length >= MAX_FIGURE_EMOTIONS
  const [saving, setSaving] = useState(false)

  async function apply(): Promise<void> {
    setSaving(true)
    try {
      await onApply(draft)
    } catch (error) {
      if (!isSaveRejected(error)) {
        setSaving(false)
        return
      }
    }
    onClose()
  }
  /** 서버 답을 기다리는 동안에는 닫지 않는다. 닫으면 실패했을 때 고른 동작이 사라진다 */
  const close = () => {
    if (!saving) onClose()
  }

  const tile = (code: LookAction | LookEmotion, selected: boolean, full: boolean, onClick: () => void) => (
    <Tile
      key={code}
      clock={clock}
      imageUrl={imageUrl}
      code={code}
      art={tileArt?.(code) ?? null}
      good={good}
      selected={selected}
      locked={full && !selected}
      onClick={onClick}
    />
  )

  return (
    // 칸 · 미리보기가 쉬지 않고 다시 그려지는 동안 Chrome 이 둥근 모서리 자르기를 놓쳐 모서리가 각지게 깜빡인다. 창을 둥근 모양으로 잘라 둔다.
    <ModalFrame width={720} labelledBy={titleId} onClose={close} className="h-[82dvh] overflow-hidden rounded-[28px] [clip-path:inset(0_round_28px)]">
      <div className="flex shrink-0 flex-col gap-[13px] px-[22px] pt-[22px] pb-[13px]">
        <div className="flex items-center gap-[3px]">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
            대표 캐릭터 동작
          </h2>
          <IconButton label="닫기" icon="x" onClick={close} />
        </div>
        <Segment
          label="행동 · 표정"
          size="md"
          fill
          options={TABS}
          selected={tab}
          // 고른 수와 최대 수를 함께 적는다. 어느 쪽을 보고 있어도 두 쪽의 수가 다 보인다.
          labelOf={(value) =>
            value === 'action' ? `행동 ${draft.actions.length}/${MAX_FIGURE_ACTIONS}` : `표정 ${draft.emotions.length}/${MAX_FIGURE_EMOTIONS}`
          }
          onSelect={setTab}
        />
      </div>
      {/* 쪽을 바꾸면 처음 자리에서 보이게 새로 그린다. */}
      <div key={tab} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-4">
        {tab === 'action' ? (
          FIGURE_ACTION_GROUPS.map((group) => (
            <TileCard key={group.label} label={group.label}>
              {group.actions.map((action) =>
                tile(action, draft.actions.includes(action), actionsFull, () => setDraft(toggleFigureAction(draft, action))),
              )}
            </TileCard>
          ))
        ) : (
          <TileCard label="표정">
            {PICKABLE_EMOTIONS.map((emotion) =>
              tile(emotion, draft.emotions.includes(emotion), emotionsFull, () => setDraft(toggleFigureEmotion(draft, emotion))),
            )}
          </TileCard>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 rounded-b-[28px] bg-panel px-[22px] pt-[13px] pb-[22px] shadow-[0_-6px_16px_rgba(0,0,0,0.08)]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-text">동작 시간</span>
          <Segment
            label="동작 시간"
            options={DURATION_OPTIONS}
            selected={String(draft.durationMs)}
            labelOf={(value) => `${Number(value) / 1000}초`}
            onSelect={(value) => setDraft({ ...draft, durationMs: Number(value) as FigureDurationMs })}
          />
        </div>
        <button
          type="button"
          role="checkbox"
          aria-checked={draft.rest}
          aria-label="쉬는 시간"
          onClick={() => setDraft({ ...draft, rest: !draft.rest })}
          className="flex items-center gap-2 self-start"
        >
          <CheckBox checked={draft.rest} />
          <span className="text-xs font-bold text-text">쉬는 시간</span>
        </button>
        <div className="flex items-center justify-center rounded-[14px] bg-field p-3">
          {/* 고르는 그때 고른 조합의 그림을 받는다. 하나도 고르지 않은 쪽이 있으면 지금 값으로 선다. */}
          <RepresentativeFigure name={name} imageUrl={imageUrl} unavailable={false} motion={complete ? draft : motion} />
        </div>
        <Button variant="primary" busy={saving} disabled={!complete} onClick={() => void apply()} className="w-full">
          적용
        </Button>
      </div>
    </ModalFrame>
  )
}
