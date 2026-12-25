/**
 * 튜토리얼 페이지의 캔버스 화면. 페이지마다 처음 들어왔을 때 서는 단계를 순서대로 그린다. 화면은 각 페이지 정의가 내보낸 장면이고, 그 위에
 * 배선(`tutorial-layer.tsx`)처럼 가리킬 요소를 재어 튜토리얼 한 단계를 얹는다. 문구와 순서는 앱과 웹이 함께 쓰는 core 의 표에서 읽는다. 캔버스 파일
 * 수를 줄이려고 두 튜토리얼씩 캔버스 화면 하나에 묶는다
 */
import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import { tutorialStepsOf, tutorialTopicsOf, type TutorialAnchor, type TutorialPage, type TutorialStep } from '@maple-routine/core/features/tutorial/steps'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { TutorialScene, type TutorialMark } from '../../src/components/organisms/TutorialScene'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE } from '../demo'
import { ProfitPage, WEEKLY } from './boss-profit'
import { TUTORIAL_SCENES as BOSS } from './boss-scheduler'
import { TUTORIAL_SCENES as CASHBOOK } from './cashbook'
import { noop } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
import { TUTORIAL_SCENES as PARTY } from './party-appointments'
import { TUTORIAL_SCENES as UTILITY } from './utility'

const FIGURE = { name: ADELE.name, imageUrl: ADELE.imageUrl, motion: DEFAULT_FIGURE_MOTION }
/** 배선이 화면 위에서 가려진 것으로 보는 높이 */
const COVERED_TOP = 8
/** 다시 재는 사이와 횟수. 단추를 눌러 여는 창과 늦게 온 그림이 가리킬 곳의 위치를 바꾼다. 뒤에 있는 탭은 그려지지 않아 프레임으로 센다 */
const REMEASURE = { everyMs: 300, times: 20 } as const

interface Measured {
  readonly rect: TutorialMark
  readonly screen: { readonly width: number; readonly height: number; readonly safeTop: number }
}

/** 층의 왼쪽 위에서 잰 가리킬 요소. 캔버스가 판을 키우고 줄여 그려서 화면에서 잰 값을 판의 배수로 나눈다 */
function measureIn(layer: HTMLElement, anchor: TutorialAnchor): Measured | null {
  const element = layer.parentElement?.querySelector<HTMLElement>(`[data-tutorial="${anchor}"]`) ?? null
  if (element === null) return null
  const outer = layer.getBoundingClientRect()
  const inner = element.getBoundingClientRect()
  const scale = layer.offsetWidth === 0 ? 1 : outer.width / layer.offsetWidth
  return {
    rect: {
      left: (inner.left - outer.left) / scale,
      top: (inner.top - outer.top) / scale,
      width: inner.width / scale,
      height: inner.height / scale,
      radius: Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
    },
    screen: { width: layer.offsetWidth, height: layer.offsetHeight, safeTop: COVERED_TOP },
  }
}

/** 장면 위에 튜토리얼 한 단계를 얹은 상자. 글꼴을 다 실은 뒤 재서, 말풍선의 높이가 나중에 바뀌지 않는다 */
function Guided({ step, index, count, children }: { readonly step: TutorialStep; readonly index: number; readonly count: number; readonly children: ReactNode }): React.JSX.Element {
  const layer = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState<Measured | null>(null)
  useEffect(() => {
    let frame = 0
    let stopped = false
    const measure = () => {
      if (layer.current !== null) setMeasured(measureIn(layer.current, step.anchor))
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
  }, [step.anchor])
  return (
    <>
      {children}
      <div ref={layer} data-tutorial-layer="" className="pointer-events-none fixed inset-0 z-[58] overflow-hidden">
        {measured === null ? null : (
          <TutorialScene step={step} index={index} count={count} {...measured} open={step.advance === 'press'} figure={FIGURE} moves={false} onSkip={noop} onNext={noop} />
        )}
      </div>
    </>
  )
}

/**
 * 튜토리얼 하나의 단계 전부
 * @param scenes 단계마다의 화면. 마지막 화면은 남은 단계가 함께 쓴다
 * @param omit 그 폭에서 배선이 빼는 단계
 */
function steps(page: TutorialPage, scenes: readonly Pick<Scene, 'render' | 'images'>[], omit: readonly TutorialAnchor[] = [], phone = false): Scene[] {
  const all = tutorialStepsOf(page, tutorialTopicsOf(page), omit)
  return all.map((step, index) => {
    const scene = scenes[index] ?? scenes[scenes.length - 1]!
    const name = `${index + 1}. ${step.title}`
    const render = (theme: WebTheme) => (
      <Guided step={step} index={index} count={all.length}>
        {scene.render(theme)}
      </Guided>
    )
    return phone ? narrowScene('phone', name, render, { images: scene.images }) : { name, width: PAGE_WIDTH, height: VIEWPORT_HEIGHT, images: scene.images, render }
  })
}

const PROFIT: Scene['render'] = (theme) => <ProfitPage theme={theme} view={WEEKLY} />
const PROFIT_FOLDED: Scene['render'] = (theme) => <ProfitPage theme={theme} view={{ ...WEEKLY, folded: true }} />

/** 묶은 캔버스 화면에서 어느 페이지의 단계인지 알리는 이름을 앞에 단 장면 */
function named(title: string, scenes: readonly Scene[]): Scene[] {
  return scenes.map((scene) => ({ ...scene, name: `${title} ${scene.name}` }))
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id: `web-tutorial-${id}`, title: `튜토리얼 · ${title}`, themes: ['light', 'dark'], items }
}

export const page: CanvasPage = {
  name: 'Web/튜토리얼',
  rows: [
    [
      board('boss', '보스 수입 · 보스 관리', [
        ...named('보스 수입', steps('boss-profit', [{ render: PROFIT }], ['boss-profit-card'])),
        ...named('보스 관리', steps('boss-manage', [{ render: BOSS.manage }])),
      ]),
      board('calculator-party', '계산기 · 파티 스케줄', [
        ...named('계산기', steps('calculator', [{ render: UTILITY.calculator }], ['calculator-menu'])),
        ...named('파티 스케줄', steps('party-schedule', [{ render: PARTY.list }, { render: PARTY.menu }, { render: PARTY.add }, { render: PARTY.undecided }])),
        ...steps('party-time', [{ render: PARTY.saved }]).map((scene) => ({ ...scene, name: '파티 스케줄 · 파티를 저장한 뒤' })),
      ]),
      board('hunt-phone', '사냥 수입 · 좁은 폭의 보스 수입', [
        ...named('사냥 수입', steps('hunt-income', [CASHBOOK.hunt])),
        ...named('좁은 폭의 보스 수입', steps('boss-profit', [{ render: PROFIT_FOLDED }, { render: PROFIT }], [], true)),
      ]),
    ],
  ],
}
