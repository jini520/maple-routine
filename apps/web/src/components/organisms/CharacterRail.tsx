'use client'

import { isFullTurn, portraitRingArcPath, portraitRingSpan, portraitTextArcPath, portraitTextOffsetPercent, ringRatio } from '@maple-routine/tokens/portrait-arc'
import { PORTRAIT_RAIL, SELECTED_DIM_OPACITY } from '@maple-routine/tokens/portrait-metrics'
import { useId, type ReactNode } from 'react'

import { CharacterFace } from '../molecules/CharacterFace'

/** 링 한 칸의 값. `label` 은 `일일` · `주간` 으로 칸의 이름에 들어간다 */
export interface CharacterRailRing {
  readonly label: string
  readonly completed: number
  readonly total: number
}

/** 레일 칸 하나 */
export interface CharacterRailEntry {
  /** 캐릭터는 ocid, 메이플 ID 레일은 메이플 ID */
  readonly key: string
  readonly name: string
  /** `null` 이면 레벨 글자를 비우고 이름을 가운데에 둔다. 메이플 ID 칸이다 */
  readonly level: number | null
  readonly imageUrl: string | null
  /** 넥슨이 조회하지 못하는 캐릭터. 링은 마지막으로 본 값이라 그대로 두고 얼굴에 표식을 얹는다 */
  readonly unavailable?: boolean
  /** 없으면 빈 링(관리 페이지 · 메이플 ID), 하나면 온전한 원, 둘이면 왼쪽 일일 · 오른쪽 주간 반원 */
  readonly rings: readonly [] | readonly [CharacterRailRing] | readonly [CharacterRailRing, CharacterRailRing]
}

const { slotW, slotH, centerX, centerY, faceSize, ringR, ringStroke, emptyRingStroke, textFontSize } = PORTRAIT_RAIL

/** 트랙 위에 찬 만큼을 덧그리는 링. 한 바퀴는 호로 못 그려(시작점과 끝점이 같다) 원으로 그린다 */
function ProgressArc({ half, ring, fillClass }: { readonly half: 'left' | 'right' | 'full'; readonly ring: CharacterRailRing; readonly fillClass: string }) {
  const span = portraitRingSpan(half)
  const ratio = ringRatio(ring.completed, ring.total)
  const filled = portraitRingArcPath(span.from, span.from + (span.to - span.from) * ratio)
  const stroke = { fill: 'none', strokeWidth: ringStroke, strokeLinecap: 'round' as const }
  if (isFullTurn(span)) {
    return (
      <>
        <circle data-ring="track" cx={centerX} cy={centerY} r={ringR} className="stroke-line" {...stroke} />
        {ratio >= 1 ? (
          <circle data-ring="fill" cx={centerX} cy={centerY} r={ringR} className={fillClass} {...stroke} />
        ) : filled === '' ? null : (
          <path data-ring="fill" d={filled} className={fillClass} {...stroke} />
        )}
      </>
    )
  }
  return (
    <>
      <path data-ring="track" d={portraitRingArcPath(span.from, span.to)} className="stroke-line" {...stroke} />
      {filled === '' ? null : <path data-ring="fill" d={filled} className={fillClass} {...stroke} />}
    </>
  )
}

function Rings({ entry, selected }: { readonly entry: CharacterRailEntry; readonly selected: boolean }) {
  const [first, second] = entry.rings
  if (first === undefined) {
    return <circle data-ring="empty" cx={centerX} cy={centerY} r={ringR} fill="none" strokeWidth={emptyRingStroke} className={selected ? 'stroke-accent' : 'stroke-line'} />
  }
  if (second === undefined) return <ProgressArc half="full" ring={first} fillClass="stroke-accent" />
  return (
    <>
      <ProgressArc half="left" ring={first} fillClass="stroke-accent" />
      <ProgressArc half="right" ring={second} fillClass="stroke-third-ink" />
    </>
  )
}

/** 얼굴 아래 호를 도는 레벨과 이름. 레벨을 모르면 이름 혼자 가운데에 선다 */
function Caption({ entry }: { readonly entry: CharacterRailEntry }) {
  // 문서 안에서 하나여야 한다. 같은 이름 캐릭터나 캔버스의 여러 장면이 같은 key 를 쓰면 글자가 다른 칸의 호를 따라간다.
  const pathId = `character-rail-text-${useId().replace(/[^\w-]/g, '')}`
  const font = { fontSize: textFontSize, fontWeight: 600 }
  return (
    <>
      <defs>
        <path id={pathId} d={portraitTextArcPath()} />
      </defs>
      {entry.level === null ? null : (
        <text {...font} textAnchor="end" className="fill-text">
          <textPath href={`#${pathId}`} startOffset={portraitTextOffsetPercent('left')}>{`Lv.${entry.level}`}</textPath>
        </text>
      )}
      <text {...font} textAnchor={entry.level === null ? 'middle' : 'start'} className="fill-text">
        <textPath href={`#${pathId}`} startOffset={entry.level === null ? '50%' : portraitTextOffsetPercent('right')}>
          {entry.name}
        </textPath>
      </text>
    </>
  )
}

/** 칸의 이름. 앱처럼 레벨 · 이름 · 링 차례다 */
function slotLabel(entry: CharacterRailEntry): string {
  const rings = entry.rings.map((ring) => `${ring.label} ${ring.completed}/${ring.total}`).join(' · ')
  return `${entry.level === null ? '' : `Lv.${entry.level} `}${entry.name}${rings === '' ? '' : `, ${rings}`}`
}

/**
 * 초상화 레일의 칸 하나. 앱 `CharacterPortrait` 의 `rail` 칸과 같은 치수(`packages/tokens/portrait-metrics`)로 얼굴 둘레에 링을, 얼굴 아래
 * 호에 레벨과 이름을 그린다. 고르지 않은 칸은 흐린다. 칸 전체가 고르는 버튼이다.
 *
 * @example <CharacterRailSlot entry={entry} selected={entry.key === selectedKey} onSelect={() => select(entry.key)} />
 */
export function CharacterRailSlot({ entry, selected, onSelect }: { readonly entry: CharacterRailEntry; readonly selected: boolean; readonly onSelect: () => void }) {
  return (
    <li className="relative shrink-0" style={{ width: slotW, height: slotH, opacity: selected ? 1 : SELECTED_DIM_OPACITY }}>
      <button type="button" aria-pressed={selected} aria-label={slotLabel(entry)} onClick={onSelect} className="absolute inset-0 rounded-[14px]" />
      <span className="pointer-events-none absolute" style={{ top: centerY - faceSize / 2, left: (slotW - faceSize) / 2 }}>
        <CharacterFace imageUrl={entry.imageUrl} name={entry.name} size={faceSize} unavailable={entry.unavailable === true} />
      </span>
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible" width={slotW} height={slotH} viewBox={`0 0 ${slotW} ${slotH}`}>
        <Rings entry={entry} selected={selected} />
        <Caption entry={entry} />
      </svg>
    </li>
  )
}

/**
 * 레일 칸을 옆으로 늘어놓는 목록. 넘치면 옆으로 밀고 스크롤 막대는 숨긴다. 좁은 폭에서는 본문 양옆 16 까지 넓혀 칸이 화면 끝에서 들어오고
 * 나간다. 앱 레일의 안쪽 여백 16 과 같다.
 *
 * @example <CharacterRailList label="캐릭터">{cards}</CharacterRailList>
 */
export function CharacterRailList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      className="flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] phone:-mx-4 phone:px-4 [&::-webkit-scrollbar]:hidden"
      style={{ gap: PORTRAIT_RAIL.gap }}
    >
      {children}
    </ul>
  )
}

/**
 * 추적 캐릭터(공유 탭은 메이플 ID)를 옆으로 늘어놓고 하나를 고르는 초상화 레일. 앱 `CharacterRail` 과 같은 칸을 웹 색으로 그린다.
 *
 * @example <CharacterRail label="캐릭터" entries={entries} selectedKey={selected} onSelect={select} />
 */
export function CharacterRail({
  label,
  entries,
  selectedKey,
  onSelect,
}: {
  readonly label: string
  readonly entries: readonly CharacterRailEntry[]
  readonly selectedKey: string | null
  readonly onSelect: (key: string) => void
}) {
  return (
    <CharacterRailList label={label}>
      {entries.map((entry) => (
        <CharacterRailSlot key={entry.key} entry={entry} selected={entry.key === selectedKey} onSelect={() => onSelect(entry.key)} />
      ))}
    </CharacterRailList>
  )
}
