import type { ToolCardId } from '@maple-routine/core/constants/tool-cards'

import { ToolCard } from '../molecules/ToolCard'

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
      <div className="grid grid-cols-3 gap-4 mid:grid-cols-2 phone:grid-cols-1">
        {ORDER.map((id) => (
          <ToolCard key={id} id={id} />
        ))}
      </div>
    </section>
  )
}
