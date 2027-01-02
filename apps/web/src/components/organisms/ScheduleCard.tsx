'use client'

import { AlertTriangle, type LucideIcon } from 'lucide-react'
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import type { FrameKind } from '../../frame/frame-boot'
import { useFrame } from '../../frame/use-frame'
import { BOARD_GAP, BOARD_PADDING, TILE_GAP, boardWidthOf, scheduleLinesOf, type ScheduleBoard } from '../../lib/schedule-lines'
import { useElementWidth } from '../../lib/use-element-width'
import { IconBadge } from '../atoms/IconBadge'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { CharacterFace } from '../molecules/CharacterFace'

/**
 * 묶음 제목 줄. 이름과 그 옆의 수(스케줄러는 `끝낸 수/센 수`, 관리는 `추적 n/m`)이고, 끝에 배지를 둘 수 있다.
 *
 * @example <GroupHeader label="그란디스" count="6/8" />
 */
export function GroupHeader({
  label,
  count,
  trailing = null,
}: {
  readonly label: string
  readonly count: string | null
  /** 줄 끝의 배지. 보스 스케줄러 `주간` 의 시즌 배지다 */
  readonly trailing?: ReactNode
}) {
  return (
    <h3 className="flex items-center gap-1.5 pl-0.5">
      <span className="text-xs font-bold text-text">{label}</span>
      {count === null ? null : <span className="text-xs text-text-muted tabular-nums">{count}</span>}
      {trailing === null ? null : <span className="ml-auto">{trailing}</span>}
    </h3>
  )
}

/**
 * 카드 안의 안내. 아이콘 원 40 과 제목 · 설명을 옅은 칸에 가로로 둔다. 목록이 비었거나 캐릭터를 조회할 수 없을 때 목록 자리에 선다.
 *
 * @example <CardNotice icon={ListChecks} title="추적할 일일 컨텐츠가 없습니다" description="컨텐츠 관리에서 매일 챙길 항목을 골라주세요" />
 */
export function CardNotice({
  icon,
  tone = 'accent',
  title,
  description,
}: {
  readonly icon: LucideIcon
  readonly tone?: 'accent' | 'rise' | 'muted'
  readonly title: string
  readonly description: string
}) {
  return (
    <div className="flex items-center gap-[11px] rounded-2xl bg-field px-3.5 py-4">
      <IconBadge icon={icon} tone={tone} size={40} />
      <div className="flex min-w-0 flex-col">
        <p className="text-sm font-bold text-text">{title}</p>
        <p className="text-xs text-text-muted">{description}</p>
      </div>
    </div>
  )
}

/**
 * 넥슨이 조회하지 못하는 캐릭터의 안내. 그 캐릭터의 목록은 빈 것이 아니라 모르는 것이라 빈 안내 대신 이것이 선다. 앱과 같은 글이다.
 *
 * @example {unavailable ? <CharacterUnavailableNotice /> : <ContentGroups … />}
 */
export function CharacterUnavailableNotice() {
  return (
    <CardNotice
      icon={AlertTriangle}
      tone="rise"
      title="이 캐릭터는 조회할 수 없습니다"
      description="넥슨 API가 이 캐릭터를 더 이상 조회하지 못합니다. 캐릭터 관리에서 추적을 해제하거나 다른 캐릭터로 바꿔주세요."
    />
  )
}

/** 캐릭터 카드 머리의 값 */
export interface CharacterCardHeadView {
  readonly name: string
  readonly level: number | null
  readonly imageUrl: string | null
  readonly worldKey: string | null
  readonly unavailable: boolean
}

/** 캐릭터 카드의 머리. 얼굴 44 와 월드 · 이름, 아래에 레벨이다 */
export function CharacterCardHead({
  name,
  level,
  imageUrl,
  worldKey,
  unavailable,
}: CharacterCardHeadView) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <CharacterFace imageUrl={imageUrl} name={name} size={44} overFrame mirrored unavailable={unavailable} />
      <div className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-[3px]">
          <WorldEmblem worldKey={worldKey} height={15} width={14} />
          <span className="truncate text-sm font-bold text-text">{name}</span>
        </span>
        {level === null ? null : <span className="text-xs text-text-subtle">{`Lv.${level}`}</span>}
      </div>
    </div>
  )
}

/**
 * 판 안의 묶음 줄. 묶음을 가로로 놓고, 남은 폭에 들지 않는 묶음은 다음 줄로 내린다. 가로로 넘기면 마우스 휠로 볼 수 없고 오른쪽
 * 묶음이 잘려 보인다. `stacked` 면 남은 폭과 관계없이 묶음마다 다른 줄이다. 좁은 폭에서는 늘 위아래로 쌓는다.
 *
 * @example <TileGroups>{groups.map((group) => <TileGroup … />)}</TileGroups>
 * @example <TileGroups stacked>{sections.map((section) => <TileGroup … />)}</TileGroups>
 */
export function TileGroups({ stacked = false, children }: { readonly stacked?: boolean; readonly children: ReactNode }) {
  return <div className={`flex ${stacked ? 'flex-col items-start' : 'flex-wrap'} gap-x-5 gap-y-3 phone:gap-y-4`}>{children}</div>
}

/** 중간 폭의 타일 폭 */
const TILE_W = 136
/** 왼쪽 머리 칸 136 과 묶음 사이 16 */
const SIDE_HEAD = 152
/** 머리를 왼쪽에 두는 가장 좁은 판 폭. 창 폭 800 에서 본문 양옆 24 를 뺀 값이다 */
const SIDE_HEAD_MIN_BOARD = 752
/** 넓은 폭 본문의 가장 큰 폭. 판 목록의 폭을 재기 전에도 이것으로 그린다 */
const WIDE_BODY = 1200

/** 판의 짜임. 머리가 왼쪽 136 칸(`side`)인지 판 맨 위 한 줄(`top`)인지와, 묶음 한 줄에 드는 타일 수 · 타일 폭이다 */
export interface BoardLayout {
  readonly head: 'side' | 'top'
  readonly tilesPerRow: number
  readonly tileWidth: number
}

/** 넓은 폭 본문 1200 을 판 둘이 반씩 나눈 짜임. 판 목록 밖의 판과 묶음이 쓴다 */
const HALF_BOARD: BoardLayout = { head: 'top', tilesPerRow: 4, tileWidth: 134 }

/**
 * 중간 폭에서 판 폭으로 정한 판의 짜임. 판 폭 752 부터 머리가 왼쪽이고, 폭 136 타일이 묶음 자리(판 폭에서 안쪽 여백과 왼쪽 머리를 뺀 폭)에
 * 드는 만큼이다. 넓은 폭의 짜임은 판 목록이 정한다(`ScheduleCards`).
 *
 * @example boardLayoutOf(772) // { head: 'side', tilesPerRow: 4, tileWidth: 136 }
 */
export function boardLayoutOf(boardWidth: number): BoardLayout {
  // 잰 폭이 751.98 처럼 나오면 머리가 위로 올라간다.
  const width = Math.round(boardWidth)
  const head = width >= SIDE_HEAD_MIN_BOARD ? 'side' : 'top'
  const space = width - BOARD_PADDING - (head === 'side' ? SIDE_HEAD : 0)
  return { head, tilesPerRow: Math.max(1, Math.floor((space + TILE_GAP) / (TILE_W + TILE_GAP))), tileWidth: TILE_W }
}

/**
 * 묶음의 열 수. 한 줄에 다 들면 타일 수다. 넘치면 넓은 폭은 한 줄에 드는 수라 왼쪽부터 가득 차고, 그 밖의 폭은 줄 수(타일 수를 한 줄에
 * 드는 수로 나눠 올린 값)로 나눠 올린 값이라 고르게 나뉘고 앞 줄이 길다.
 *
 * @example columnsOf(6, 4, 'wide') // 4
 * @example columnsOf(6, 4, 'mid') // 3
 */
export function columnsOf(count: number, tilesPerRow: number, frame: FrameKind): number {
  if (count <= tilesPerRow) return Math.max(1, count)
  return frame === 'wide' ? tilesPerRow : Math.ceil(count / Math.ceil(count / tilesPerRow))
}

/** 판의 짜임. 넓은 폭은 판 목록이 판에, 모든 폭에서 판이 묶음에 넘긴다 */
const BoardLayoutContext = createContext(HALF_BOARD)

/**
 * 묶음 하나. 제목 줄 아래 타일을 판의 묶음 자리에 드는 만큼 한 줄로 놓고, 넘치면 줄을 늘린다(`columnsOf`). 좁은 폭에서는
 * 앱 폰처럼 화면 폭을 채워 한 줄에 둘씩 놓는다.
 *
 * @example <TileGroup label="그란디스" count="6/8" tiles={items.map((item) => <ScheduleTile … />)} />
 */
export function TileGroup({
  label,
  count,
  trailing = null,
  tiles,
}: {
  readonly label: string
  readonly count: string | null
  readonly trailing?: ReactNode
  readonly tiles: readonly ReactNode[]
}) {
  const { tilesPerRow, tileWidth } = useContext(BoardLayoutContext)
  const frame = useFrame()
  if (frame === 'phone') {
    return (
      <section className="flex w-full flex-col gap-2">
        <GroupHeader label={label} count={count} trailing={trailing} />
        <div className="grid auto-rows-[74px] grid-cols-2 gap-2">{tiles}</div>
      </section>
    )
  }
  return (
    <section className="flex shrink-0 flex-col gap-1.5">
      <GroupHeader label={label} count={count} trailing={trailing} />
      <div className="grid auto-rows-[74px] gap-2" style={{ gridTemplateColumns: `repeat(${columnsOf(tiles.length, tilesPerRow, frame)}, ${tileWidth}px)` }}>
        {tiles}
      </div>
    </section>
  )
}

/** 중간 폭의 판 폭. 재기 전과 넓은 폭에서는 `null` 이다. 0 은 페이지가 가려진 동안의 폭이라 세지 않고 전의 폭을 둔다 */
function useBoardWidth(board: RefObject<HTMLElement | null>, wide: boolean): number | null {
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const element = board.current
    if (element === null || wide) return
    const measure = () => {
      const measured = element.getBoundingClientRect().width
      if (measured > 0) setWidth(measured)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [board, wide])
  return wide ? null : width
}

/** 판 하나가 설 자리. 가로는 본문 왼쪽에서 잰 px 이고, 세로는 격자의 행이다 */
interface BoardPlace {
  readonly left: number
  readonly right: number
  readonly row: number
  readonly rowSpan: number
  readonly layout: BoardLayout
}

/** 줄 나누기를 판마다의 자리로 편다. 판을 쌓은 줄은 쌓은 수만큼 행을 쓰고, 그 줄의 다른 판은 그 행을 모두 차지한다 */
function placesOf(boards: readonly ScheduleBoard[], width: number): readonly BoardPlace[] {
  const places: BoardPlace[] = []
  let row = 1
  for (const { columns, tileWidth, stack } of scheduleLinesOf(boards, width)) {
    let start = 0
    columns.forEach((tilesPerRow, index) => {
      const end = start + boardWidthOf(tilesPerRow, tileWidth)
      // 줄마다 따로 더한 끝은 소수점 아래에서 어긋난다. 그대로 두면 폭이 0 에 가까운 격자 칸이 생긴다.
      const [left, right] = [Math.round(start), Math.round(end)]
      const layout: BoardLayout = { head: 'top', tilesPerRow, tileWidth }
      if (stack > 1 && index === columns.length - 1) {
        for (let offset = 0; offset < stack; offset++) places.push({ left, right, row: row + offset, rowSpan: 1, layout })
      } else {
        places.push({ left, right, row, rowSpan: stack, layout })
      }
      start = end + BOARD_GAP
    })
    row += stack
  }
  return places
}

/**
 * 판 목록. 넓은 폭은 받은 차례대로 놓고 판의 폭을 타일 수에 맞춘다(`scheduleLinesOf`). 그 밖의 폭은 하나씩 쌓는다.
 *
 * 줄마다 감싸지 않고 격자 하나에 모든 판을 놓는다. 감싸면 줄이 바뀔 때 판이 새로 만들어져, 닫힌 관리 창이 초점을 돌려줄 버튼이 사라진다.
 *
 * @param groupsOf 판의 묶음마다의 타일 수. 안내나 머리만 선 판은 빈 목록이다
 * @example <ScheduleCards cards={cards} groupsOf={(card) => card.groups.map((group) => group.length)}>{(card) => <ScheduleCard … />}</ScheduleCards>
 */
export function ScheduleCards<Card extends { readonly key: string }>({
  cards,
  groupsOf,
  stacked = false,
  children,
}: {
  readonly cards: readonly Card[]
  readonly groupsOf: (card: Card) => readonly number[]
  /** 묶음을 `<TileGroups stacked>` 로 놓는지 */
  readonly stacked?: boolean
  readonly children: (card: Card) => ReactNode
}) {
  const [list, width] = useElementWidth<HTMLDivElement>(WIDE_BODY)
  const wide = useFrame() === 'wide'
  const places = wide ? placesOf(cards.map((card) => ({ groups: groupsOf(card), stacked })), width) : null
  const edges = places === null ? [] : [...new Set(places.flatMap(({ left, right }) => [left, right]))].sort((a, b) => a - b)
  return (
    <div
      ref={list}
      className="grid grid-cols-1 gap-y-4"
      style={places === null ? undefined : { gridTemplateColumns: edges.slice(1).map((edge, index) => `minmax(0, ${edge - edges[index]}fr)`).join(' ') }}
    >
      {cards.map((card, index) => {
        const place = places?.[index]
        return (
          <div
            key={card.key}
            className="grid min-w-0 grid-cols-1"
            style={
              place === undefined
                ? undefined
                : { gridColumn: `${edges.indexOf(place.left) + 1} / ${edges.indexOf(place.right) + 1}`, gridRow: `${place.row} / span ${place.rowSpan}` }
            }
          >
            <BoardLayoutContext.Provider value={place?.layout ?? HALF_BOARD}>{children(card)}</BoardLayoutContext.Provider>
          </div>
        )
      })}
    </div>
  )
}

/**
 * 스케줄러 페이지(컨텐츠 · 보스)의 판 하나. 맨 위 한 줄의 왼쪽에 캐릭터나 메이플 ID 의 머리, 오른쪽 끝에 관리 버튼을 두고, 그 아래에 묶음
 * 줄이나 안내를 판 폭 가득 놓는다. 한 줄의 타일 수와 타일 폭은 판 목록이 넘긴다. 중간 폭은 제 폭을 재서 정하고(`boardLayoutOf`), 752 이상이면
 * (창 폭 800 부터) 왼쪽 136 칸에 머리와 그 아래 관리 버튼을, 오른쪽에 묶음을 둔다.
 *
 * 관리 버튼은 `onManage` 를 줄 때만 선다. 컨텐츠 스케줄러는 수동 추적에서만 준다. 자동 추적은 게임의 스케줄러 등록을 그대로 보여 고를 것이
 * 없다. 보스 스케줄러는 두 모드 모두 준다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이다.
 *
 * @example <ScheduleCard head={<CharacterCardHead … />} manageLabel="컨텐츠 관리" onManage={manual ? open : undefined}><ContentGroups … /></ScheduleCard>
 */
export function ScheduleCard({
  head,
  manageLabel,
  onManage,
  children,
}: {
  readonly head: ReactNode
  readonly manageLabel: string
  readonly onManage?: () => void
  readonly children: ReactNode
}) {
  const board = useRef<HTMLElement>(null)
  const placed = useContext(BoardLayoutContext)
  const measured = useBoardWidth(board, useFrame() === 'wide')
  const layout = measured === null ? placed : boardLayoutOf(measured)
  if (layout.head === 'top') {
    return (
      <article ref={board} className="flex flex-col gap-3 rounded-[24px] bg-panel p-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">{head}</div>
          {onManage === undefined ? null : (
            <button
              type="button"
              onClick={onManage}
              className="shrink-0 rounded-full px-[11px] py-1.5 text-xs font-semibold text-text-muted hover:bg-hover hover:text-text"
            >
              {manageLabel}
            </button>
          )}
        </div>
        <BoardLayoutContext.Provider value={layout}>
          <div className="min-w-0">{children}</div>
        </BoardLayoutContext.Provider>
      </article>
    )
  }
  return (
    <article ref={board} className="flex items-start gap-4 rounded-[24px] bg-panel p-4">
      <div className="flex w-[136px] shrink-0 flex-col items-start gap-3 pt-1">
        <div className="w-full min-w-0">{head}</div>
        {onManage === undefined ? null : (
          <button
            type="button"
            onClick={onManage}
            className="-ml-[11px] rounded-full px-[11px] py-1.5 text-xs font-semibold text-text-muted hover:bg-hover hover:text-text"
          >
            {manageLabel}
          </button>
        )}
      </div>
      <BoardLayoutContext.Provider value={layout}>
        <div className="min-w-0 flex-1">{children}</div>
      </BoardLayoutContext.Provider>
    </article>
  )
}
