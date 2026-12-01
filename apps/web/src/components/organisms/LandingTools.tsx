import {
  TOOL_CARD_DARK_STOPS,
  TOOL_CARD_LIGHT_DESCRIPTION_OPACITY,
  TOOL_CARDS,
  type ToolCard,
  type ToolCardId,
} from '@maple-routine/core/constants/tool-cards'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties } from 'react'

/** 카드에서의 그림 자리. 그림마다 비율이 달라 도구마다 따로 맞춘다 */
interface ToolArt {
  readonly src: string
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** 도구 하나. 카드의 이름 · 설명 · 색은 앱과 함께 쓰는 core 의 카드다 */
interface LandingTool {
  readonly card: ToolCard
  readonly href: string
  readonly art: ToolArt
  /** 다크에서 동그란 화살표의 바탕. 다크 카드는 반투명을 겹치지 않고 불투명한 색으로 칠한다 */
  readonly darkOpen: string
}

const TOOLS = {
  maspi: {
    card: TOOL_CARDS.maspi,
    href: '/utility/maspi',
    art: { src: '/landing/tool-maspi.webp', left: 198, top: 11, width: 180, height: 159 },
    darkOpen: '#293E3B',
  },
  itemSplit: {
    card: TOOL_CARDS.itemSplit,
    href: '/utility/item-split',
    art: { src: '/landing/tool-split.webp', left: 222.67, top: 19, width: 148, height: 138 },
    darkOpen: '#373349',
  },
  bossProfit: {
    card: TOOL_CARDS.bossProfit,
    href: '/utility/boss-profit-calculator',
    art: { src: '/landing/tool-boss.webp', left: 194.33, top: 15, width: 195, height: 146 },
    darkOpen: '#423B29',
  },
} as const satisfies Record<ToolCardId, LandingTool>

/** 카드를 늘어놓는 차례 */
const ORDER = ['maspi', 'itemSplit', 'bossProfit'] as const satisfies readonly ToolCardId[]

/**
 * 비로그인 홈의 유틸리티 카드 셋. 누르면 그 도구 페이지로 간다.
 *
 * @example <LandingTools />
 */
export function LandingTools() {
  return (
    <section aria-labelledby="landing-tools-title" className="flex flex-col gap-[13px]">
      <h2 id="landing-tools-title" className="text-base font-bold text-text">
        유틸리티
      </h2>
      <div className="grid grid-cols-3 gap-4">
        {ORDER.map((id) => (
          <ToolCardLink key={id} tool={TOOLS[id]} />
        ))}
      </div>
    </section>
  )
}

/** `#RRGGBB` 에 불투명도를 붙인 `rgba()` */
function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

/**
 * 도구 카드 하나. 라이트는 선형 그라데이션 · 오른쪽 위 흰 빛 · 그림자, 다크는 불투명한 방사 그라데이션 하나다.
 *
 * 라이트 · 다크를 한 요소의 CSS 변수로 두고 `dark:` 로 바꾼다. 테마는 첫 그림 전에 문서에 걸리므로 구운 HTML 에서 고르면 저장된 테마와
 * 다른 카드가 잠깐 보인다.
 */
function ToolCardLink({ tool }: { readonly tool: LandingTool }) {
  const { card, art } = tool
  const darkStops = card.dark.backdrop.map((color, index) => `${color} ${TOOL_CARD_DARK_STOPS[index]}%`).join(', ')
  const colors = {
    '--tool-light-backdrop': `linear-gradient(149deg, ${card.light.backdrop[0]} 0%, ${card.light.backdrop[1]} 71.429%)`,
    '--tool-dark-backdrop': `radial-gradient(ellipse 440px 320px at 274.33px 88px, ${darkStops})`,
    '--tool-light-shadow': `0 8px 24px -6px ${rgba(card.light.ink, 0.1)}`,
    '--tool-light-ink': card.light.ink,
    '--tool-dark-ink': card.dark.ink,
    '--tool-light-description': rgba(card.light.ink, TOOL_CARD_LIGHT_DESCRIPTION_OPACITY),
    '--tool-dark-description': card.dark.description,
    '--tool-light-open-shadow': `0 2px 6px ${rgba(card.light.ink, 0.1)}`,
    '--tool-dark-open': tool.darkOpen,
  } as CSSProperties

  return (
    <Link
      href={tool.href}
      style={colors}
      className="relative block h-[176px] overflow-hidden rounded-[24px] [background-image:var(--tool-light-backdrop)] [box-shadow:var(--tool-light-shadow)] dark:[background-image:var(--tool-dark-backdrop)] dark:[box-shadow:none]"
    >
      <span
        aria-hidden="true"
        className="absolute top-[-12px] left-[174.33px] size-[200px] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.95),rgba(255,255,255,0))] dark:hidden"
      />
      <img
        src={art.src}
        alt=""
        className="absolute"
        style={{ left: art.left, top: art.top, width: art.width, height: art.height }}
      />
      <span className="absolute top-6 left-6 flex items-center gap-1.5">
        <span className="text-base font-bold text-(--tool-light-ink) dark:text-(--tool-dark-ink)">{card.name}</span>
        {card.beta ? (
          <span className="rounded-full bg-accent-soft px-2 py-[3px] text-chip-sm font-bold text-accent-ink">beta</span>
        ) : null}
      </span>
      <span className="absolute top-[54px] left-6 text-sm text-(--tool-light-description) dark:text-(--tool-dark-description)">
        {card.description[0]}
        <br />
        {card.description[1]}
      </span>
      <span
        aria-hidden="true"
        className="absolute top-[116px] left-6 flex size-9 items-center justify-center rounded-full bg-[rgba(255,255,255,0.9)] text-(--tool-light-ink) [box-shadow:var(--tool-light-open-shadow)] dark:bg-(--tool-dark-open) dark:text-(--tool-dark-ink) dark:[box-shadow:none]"
      >
        <ArrowRight size={18} strokeWidth={2} />
      </span>
    </Link>
  )
}
