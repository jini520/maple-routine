'use client'

import { formatIndex, formatIndexArrow, toneOf, trendOf } from '@maple-routine/core/features/market/format'
import type { MaspiResponse } from '@maple-routine/core/server/market'
import Link from 'next/link'

import { useElementWidth } from '../../lib/use-element-width'
import { TONE_TEXT } from '../../lib/market-tone'
import { SparkLine } from '../atoms/SparkLine'

/** 처음 재기 전의 꺾은선 폭. 폭 390 의 카드에서 숫자 칸을 뺀 폭이다 */
const LINE_FALLBACK_WIDTH = 190

/**
 * 좁은 폭 today 의 MASPI 카드. 다른 위젯과 같은 판에 제목 `MASPI` · `beta`, 왼쪽에 종가와 전일 대비, 오른쪽에 최근 30일 꺾은선이다. 꺾은선
 * 색은 30일 흐름, 화살표 색은 그날 등락이라 두 색이 엇갈리는 날이 있다. 받은 값이 없으면 `0.00` 과 평평한 회색 선이다. 누르면 MASPI
 * 페이지로 간다. 넓은 · 중간 폭은 상단 공지 줄의 MASPI 칩이 이 일을 한다.
 *
 * @example <MaspiWidget maspi={view.maspi} />
 */
export function MaspiWidget({ maspi }: { readonly maspi: MaspiResponse | null }) {
  const values = maspi?.series.map((point) => point.value) ?? []
  const change = maspi?.change ?? null
  const [lineRef, lineWidth] = useElementWidth<HTMLSpanElement>(LINE_FALLBACK_WIDTH)
  return (
    <section aria-label="MASPI" className="rounded-[24px] bg-panel">
      <Link href="/utility/maspi" aria-label="MASPI 보기" className="flex flex-col gap-[11px] rounded-[24px] px-[19px] pt-[18px] pb-[19px] hover:bg-field">
        <span className="flex items-center gap-1.5">
          <h2 className="text-xs font-bold text-text-muted">MASPI</h2>
          <span className="rounded-full bg-accent-soft px-[5px] text-xs font-bold text-accent-ink">beta</span>
        </span>
        <span className="flex items-center gap-4">
          <span className="flex shrink-0 flex-col tabular-nums">
            <span className="text-2xl font-bold text-text">{formatIndex(maspi?.close ?? null)}</span>
            <span className={`text-xs font-bold ${TONE_TEXT[toneOf(change)]}`}>{formatIndexArrow(change)}</span>
          </span>
          <span ref={lineRef} className="min-w-0 flex-1 overflow-hidden">
            <SparkLine values={values} width={lineWidth} height={48} strokeWidth={2} inset={5} fillOpacity={0.12} endDotRadius={3} className={TONE_TEXT[trendOf(values)]} />
          </span>
        </span>
      </Link>
    </section>
  )
}
