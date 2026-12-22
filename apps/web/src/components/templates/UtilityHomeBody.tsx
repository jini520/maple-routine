import type { ToolCardId } from '@maple-routine/core/constants/tool-cards'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'

import { ToolCard } from '../molecules/ToolCard'
import { PageTitleRow } from '../organisms/PageTitleRow'

/** 분류와 그 도구. 앱 유틸리티 탭과 같은 차례다. MASPI 는 시세를 보는 도구라 금액을 따지는 두 계산기와 분류가 다르다 */
const GROUPS = [
  { title: '데이터', tools: ['maspi'] },
  { title: '계산기', tools: ['itemSplit', 'bossProfit'] },
] as const satisfies readonly { readonly title: string; readonly tools: readonly ToolCardId[] }[]

/**
 * 분류가 차지하는 칸 수와 그 안의 열. Tailwind 가 클래스를 찾도록 이름을 통째로 적는다. 좁은 폭은 모든 분류가 한 열이다. 중간 폭은 두 열
 * 격자라 두 칸을 쓰는 `계산기` 가 다음 줄로 내려간다
 */
const SPAN_CLASS = {
  1: 'col-span-1 grid-cols-1',
  2: 'col-span-2 grid-cols-2 phone:col-span-1 phone:grid-cols-1',
  3: 'col-span-3 grid-cols-3 phone:col-span-1 phone:grid-cols-1',
} as const

/**
 * 유틸리티 홈의 본문. 제목 줄 아래에 `데이터` · `계산기` 분류를 한 줄에 놓고, 분류 이름 아래에 도구 카드를 3칸 격자의 한 칸씩 놓는다.
 * 중간 폭은 2칸 격자, 좁은 폭은 한 열이다. 카드 높이 176 은 그대로다.
 *
 * @example <UtilityHomeBody faq={useFaqSheet('utility')} />
 */
export function UtilityHomeBody({ faq }: { readonly faq: FaqSheetContent | null }) {
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title="유틸리티" faq={faq} />
      <div className="grid grid-cols-3 gap-4 mid:grid-cols-2 phone:grid-cols-1">
        {GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title} className={`${SPAN_CLASS[group.tools.length]} grid gap-x-4 gap-y-2`}>
            <h2 className="col-span-full text-sm font-bold text-text">{group.title}</h2>
            {group.tools.map((id) => (
              <ToolCard key={id} id={id} />
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
