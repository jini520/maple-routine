/**
 * 튜토리얼 페이지의 캔버스 화면. 페이지마다 가이드를 볼지 묻는 첫 화면과, 그 뒤의 동작을 순서대로 그린다. 배선(`tutorial-layer.tsx`)처럼 데모
 * 화면에서 가리킬 요소를 재어 튜토리얼 한 장면을 얹는다. 첫 화면의 뒤에는 내 페이지 대신 데모 화면을 둔다. 문구와 순서와 데모는 앱과 웹이
 * 함께 쓰는 core 의 것이다. 캔버스 파일 수를 줄이려고 줄 하나에 동작 여럿을 나란히 놓고, 튜토리얼 여럿을 캔버스 화면 하나에 묶는다
 */
import { maspiOptions } from '@maple-routine/core/features/market/query'
import { demoNowOf } from '@maple-routine/core/features/tutorial/demo/characters'
import { TUTORIAL_EXIT_ROW, TUTORIAL_GROUP } from '@maple-routine/core/features/tutorial/placement'
import {
  TUTORIAL_LIST,
  tutorialIntroOf,
  tutorialMovesOf,
  type TutorialIntro,
  type TutorialMove,
  type TutorialPage,
} from '@maple-routine/core/features/tutorial/steps'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { demoAnchorElements, scrollerOf, seenSpanOf } from '../../src/app/tutorial/demo/demo-anchors'
import { DemoScreen } from '../../src/app/tutorial/demo/demo-screen'
import type { FrameKind } from '../../src/frame/frame-boot'
import { TutorialExit, TutorialIntroBubble, TutorialScene, type TutorialMark } from '../../src/components/organisms/TutorialScene'
import { NoticeFeedContext } from '../../src/features/notices/NoticeFeedProvider'
import { ADELE } from '../demo'
import { DEMO_NOTICE_FEED } from '../notices'
import { MASPI, noop, SCENE_NOW } from './frame'
import { BOARD_GAP, FRAME_SCREENS, narrowScene, type Board, type CanvasPage, type Scene } from './layout'

/** 서버에서 받은 것으로 치는 시세 지수 */
const MARKET = new QueryClient({ defaultOptions: { queries: { enabled: false } } })
MARKET.setQueryData(maspiOptions().queryKey, { etag: null, body: MASPI })

const FIGURE = { name: ADELE.name, imageUrl: ADELE.imageUrl }
const NOW = demoNowOf(new Date(SCENE_NOW))
/** 배선이 화면 위아래에서 가려진 것으로 보는 높이 */
const COVERED = { top: TUTORIAL_EXIT_ROW + 8, bottom: 96 } as const
/** 다시 재는 사이와 횟수. 늦게 온 그림이 가리킬 곳의 위치를 바꾼다. 뒤에 있는 탭은 그려지지 않아 프레임으로 센다 */
const REMEASURE = { everyMs: 300, times: 20 } as const

interface Size {
  readonly width: number
  readonly height: number
}

/** 넓음의 장면 하나. 캔버스 화면의 가로 한도 안에 테마 둘이 셋씩 들어간다 */
const WIDE_SCREEN: Size = { width: 1024, height: 768 }

/** 한 줄에 놓는 동작의 수 */
const COLUMNS = { wide: 3, mid: 4, phone: 9 } as const

/** 튜토리얼의 첫 화면, 또는 동작 하나와 그 튜토리얼의 동작 전부 */
interface Shot {
  readonly intro?: TutorialIntro
  readonly move: TutorialMove
  readonly moves: readonly TutorialMove[]
}

/** 첫 화면. 뒤에 1단계의 데모 화면을 둔다 */
function introShot(page: TutorialPage, layout: 'wide' | 'narrow'): Shot {
  const moves = tutorialMovesOf(page, layout)
  return { intro: tutorialIntroOf(page, layout), move: moves[0]!, moves }
}

/** 층의 왼쪽 위에서 잰 가리킬 요소. 스크롤 영역 밖이면 가운데로 굴린다. 캔버스가 판을 키우고 줄여 그려서 화면에서 잰 값을 판의 배수로 나눈다 */
function measureIn(layer: HTMLElement, { anchor }: TutorialMove): TutorialMark | null {
  const element = demoAnchorElements(layer.querySelector<HTMLElement>('[data-tutorial-demo]')!, anchor)[0]
  if (element === undefined || layer.offsetWidth === 0) return null
  const outer = layer.getBoundingClientRect()
  const scale = outer.width / layer.offsetWidth
  const inLayer = ({ top, bottom }: { readonly top: number; readonly bottom: number }) => ({
    top: (top - outer.top) / scale,
    bottom: (bottom - outer.top) / scale,
  })
  const scroller = scrollerOf(element)
  let span = inLayer(element.getBoundingClientRect())
  if (scroller !== null) {
    const clip = inLayer(seenSpanOf(scroller))
    const seen = { top: Math.max(COVERED.top, clip.top), bottom: Math.min(layer.offsetHeight - COVERED.bottom, clip.bottom) }
    if (span.top < seen.top || span.bottom > seen.bottom) {
      scroller.scrollTop += (span.top + span.bottom - clip.top - clip.bottom) / 2
      span = inLayer(element.getBoundingClientRect())
    }
    span = { top: Math.max(span.top, clip.top), bottom: Math.min(span.bottom, clip.bottom) }
  }
  const { left, width } = element.getBoundingClientRect()
  const dialog = element.closest('[role=dialog]')?.getBoundingClientRect()
  return {
    ...(dialog === undefined ? {} : { frame: { left: (dialog.left - outer.left) / scale, top: (dialog.top - outer.top) / scale, width: dialog.width / scale, height: dialog.height / scale } }),
    left: (left - outer.left) / scale,
    top: span.top,
    width: width / scale,
    height: span.bottom - span.top,
    radius: Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
  }
}

const isSame = (a: TutorialMark, b: TutorialMark): boolean =>
  a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height && a.radius === b.radius

/** 데모 화면 위에 튜토리얼 동작 하나를 얹은 상자. 글꼴을 다 실은 뒤 재서, 말풍선의 높이가 나중에 바뀌지 않는다 */
function Shown({ intro, move, moves, size }: Shot & { readonly size: Size }): React.JSX.Element {
  const layer = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<TutorialMark | null>(null)
  useEffect(() => {
    let frame = 0
    let stopped = false
    const measure = () => {
      const found = layer.current === null ? null : measureIn(layer.current, move)
      if (found !== null) setRect((before) => (before !== null && isSame(before, found) ? before : found))
    }
    void document.fonts?.ready.then(() => {
      if (stopped) return
      let left: number = REMEASURE.times
      let due = 0
      const tick = (now: number): void => {
        if (now >= due) {
          measure()
          due = now + REMEASURE.everyMs
          left -= 1
        }
        if (left > 0) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
    }
  }, [move])
  const steps = [...new Set(moves.map(({ step }) => step))]
  return (
    <div
      ref={layer}
      data-tutorial-layer=""
      className="relative shrink-0 overflow-hidden bg-bg"
      // 화면에 붙는 창이 이 상자를 기준으로 서고, 창의 높이도 이 상자에서 센다.
      style={{ ...size, transform: 'translateZ(0)', '--canvas-vh': `${size.height / 100}px` } as CSSProperties}
    >
      <QueryClientProvider client={MARKET}>
        <NoticeFeedContext.Provider value={DEMO_NOTICE_FEED}>
          <DemoScreen scene={move.scene} now={NOW} size={size} moves={false} />
        </NoticeFeedContext.Provider>
      </QueryClientProvider>
      {intro === undefined ? null : (
        <div className="absolute inset-0 flex items-center justify-center bg-scrim/55" style={{ paddingInline: TUTORIAL_GROUP.edge }}>
          <TutorialIntroBubble intro={intro} figure={FIGURE} onDecline={noop} onAccept={noop} />
        </div>
      )}
      {intro !== undefined || rect === null ? null : (
        <TutorialScene
          move={move}
          step={steps.indexOf(move.step)}
          count={steps.length}
          hasNext={moves.some(({ step, advance }) => step === move.step && advance === 'look')}
          isLast={move === moves.at(-1)}
          rect={rect}
          screen={{ ...size, safeTop: COVERED.top }}
          open={false}
          figure={FIGURE}
          moves={false}
          onSkip={noop}
          onNext={noop}
          onPress={noop}
        />
      )}
      {intro === undefined ? <TutorialExit onExit={noop} /> : null}
    </div>
  )
}

/** 동작 여럿을 나란히 놓은 줄 */
function strip(name: string, shots: readonly Shot[], frame: FrameKind): Scene {
  const size = frame === 'wide' ? WIDE_SCREEN : FRAME_SCREENS[frame]
  const width = COLUMNS[frame] * (size.width + BOARD_GAP) - BOARD_GAP
  const render = () => (
    <div className="canvas-page">
      <div className="flex bg-[#f4f4f5]" style={{ gap: BOARD_GAP, height: size.height }}>
        {shots.map((shot) => (
          <Shown key={shot.intro?.label ?? `${shot.move.step}-${shot.move.action}`} {...shot} size={size} />
        ))}
      </div>
    </div>
  )
  return frame === 'wide' ? { name, width, height: size.height, render } : narrowScene(frame, name, render, { width })
}

function chunksOf<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size))
}

/** 튜토리얼 일곱의 첫 화면. 한 줄에 놓는 수만큼씩 끊는다 */
function introScenes(phone: boolean): Scene[] {
  const frame = phone ? 'phone' : 'wide'
  return chunksOf(TUTORIAL_LIST, COLUMNS[frame]).map((row) =>
    strip(`첫 화면 · ${row.map(({ label }) => label).join(' · ')}`, row.map(({ page }) => introShot(page, phone ? 'narrow' : 'wide')), frame),
  )
}

/** 넓음의 튜토리얼 하나. 줄마다 한 단계이고, 한 줄에 다 놓지 못하는 단계는 다음 줄로 넘긴다 */
function wideScenes(title: string, page: TutorialPage): Scene[] {
  const moves = tutorialMovesOf(page, 'wide')
  const steps = [...new Set(moves.map(({ step }) => step))]
  return steps.flatMap((step, order) => {
    const inStep = moves.filter((move) => move.step === step)
    return chunksOf(inStep, COLUMNS.wide).map((row, line) => {
      const first = line * COLUMNS.wide + 1
      return strip(`${title} ${order + 1}. ${inStep[0]!.title} · ${first}–${first + row.length - 1}`, row.map((move) => ({ move, moves })), 'wide')
    })
  })
}

/** 좁은 폭의 튜토리얼 하나. 단계를 가르지 않고 이어 놓는다 */
function phoneScenes(title: string, page: TutorialPage): Scene[] {
  const moves = tutorialMovesOf(page, 'narrow')
  return chunksOf(moves, COLUMNS.phone).map((row, line) => {
    const first = line * COLUMNS.phone + 1
    return strip(`${title} · ${first}–${first + row.length - 1}`, row.map((move) => ({ move, moves })), 'phone')
  })
}

/** 중간 폭의 동작 가운데 넓은 폭과 다른 것. 나머지는 넓은 폭과 같은 문구라 그리지 않는다 */
function midScenes(title: string, page: TutorialPage): Scene[] {
  const wide = tutorialMovesOf(page, 'wide')
  const moves = tutorialMovesOf(page, 'mid')
  const own = moves.filter((move) => !wide.some((each) => each.step === move.step && each.action === move.action && each.title === move.title && each.text === move.text))
  return chunksOf(own, COLUMNS.mid).map((row) => strip(`${title} · 넓은 폭과 다른 동작`, row.map((move) => ({ move, moves })), 'mid'))
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id: `web-tutorial-${id}`, title: `튜토리얼 · ${title}`, themes: ['light', 'dark'], items }
}

export const page: CanvasPage = {
  name: 'Web/튜토리얼',
  rows: [
    [
      board('intro-calculator', '첫 화면 · 계산기', [...introScenes(false), ...wideScenes('계산기', 'calculator')]),
      board('today', 'today', wideScenes('today', 'today')),
      board('manage-accounts', '보스 관리 · 계정 관리', [...wideScenes('보스 관리', 'boss-manage'), ...wideScenes('계정 관리', 'accounts')]),
      board('boss', '보스 수입', wideScenes('보스 수입', 'boss-profit')),
      board('party', '파티 스케줄', wideScenes('파티 스케줄', 'party-schedule')),
      board('hunt', '사냥 수입', wideScenes('사냥 수입', 'hunt-income')),
      board('phone', '좁은 폭 390 · 첫 화면 · today · 보스 관리 · 보스 수입', [
        ...introScenes(true),
        ...phoneScenes('today', 'today'),
        ...phoneScenes('보스 관리', 'boss-manage'),
        ...phoneScenes('보스 수입', 'boss-profit'),
      ]),
      board('phone-more', '좁은 폭 390 · 계산기 · 파티 스케줄 · 사냥 수입 · 계정 관리', [
        ...phoneScenes('계산기', 'calculator'),
        ...phoneScenes('파티 스케줄', 'party-schedule'),
        ...phoneScenes('사냥 수입', 'hunt-income'),
        ...phoneScenes('계정 관리', 'accounts'),
      ]),
      board('mid', '중간 폭 820 · 넓은 폭과 다른 동작', TUTORIAL_LIST.flatMap(({ label, page }) => midScenes(label, page))),
    ],
  ],
}
