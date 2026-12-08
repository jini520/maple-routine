import { WORDMARK_EM_HEIGHT, WORDMARK_GLYPHS, WORDMARK_UNITS_PER_EM } from '@maple-routine/tokens/splash-wordmark'

/** 획 윤곽선 두께(em 의 1000 분의 18). 앱 스플래시와 같아야 같은 굵기의 글자로 보인다 */
const WORDMARK_STROKE_UNITS = 18

const GLYPH_OFFSETS = WORDMARK_GLYPHS.map((_, index) =>
  WORDMARK_GLYPHS.slice(0, index).reduce((sum, glyph) => sum + glyph.advance, 0),
)
const WORDMARK_ADVANCE = WORDMARK_GLYPHS.reduce((sum, glyph) => sum + glyph.advance, 0)

export interface WordmarkProps {
  /** 글자 상자(em)의 높이(px). 폭은 글자 폭의 합에서 따라 나온다 */
  readonly height: number
  readonly className?: string
}

/**
 * 앱 스플래시와 같은 메이플스토리 서체로 그린 `메이플 루틴` 글자 그림. 서체 윤곽을 그린 그림이라 글자 계단을 따르지 않고, 읽는 이름은
 * 감싼 쪽이 준다. 색은 `currentColor` 다.
 *
 * @example
 * <Wordmark height={18} className="text-text" />
 */
export function Wordmark({ height, className }: WordmarkProps) {
  return (
    <svg
      width={(height * WORDMARK_ADVANCE) / WORDMARK_UNITS_PER_EM}
      height={height}
      viewBox={`0 0 ${WORDMARK_ADVANCE} ${WORDMARK_EM_HEIGHT}`}
      className={`shrink-0 ${className ?? ''}`}
      aria-hidden="true"
      focusable="false"
    >
      {WORDMARK_GLYPHS.map((glyph, index) =>
        glyph.path === '' ? null : (
          <path
            key={glyph.char}
            d={glyph.path}
            transform={`translate(${GLYPH_OFFSETS[index]} 0)`}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={WORDMARK_STROKE_UNITS}
            strokeLinejoin="round"
          />
        ),
      )}
    </svg>
  )
}
