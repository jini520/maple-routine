import { SPLASH_LEAF_PATH, SPLASH_LEAF_VIEW_BOX } from '@maple-routine/tokens/splash-leaf'
import { WORDMARK_EM_HEIGHT, WORDMARK_GLYPHS, WORDMARK_UNITS_PER_EM } from '@maple-routine/tokens/splash-wordmark'

/** 이름 글자 크기. 잎 높이(117%)와 획 윤곽선(em 의 1000 분의 18)은 앱 스플래시와 같아야 두 화면의 이름이 같은 글자로 보인다 */
const NAME_PX = 34
const LEAF_PX = Math.round(NAME_PX * 1.17)
const WORDMARK_STROKE_UNITS = 18

const GLYPH_OFFSETS = WORDMARK_GLYPHS.map((_, index) =>
  WORDMARK_GLYPHS.slice(0, index).reduce((sum, glyph) => sum + glyph.advance, 0),
)
const WORDMARK_ADVANCE = WORDMARK_GLYPHS.reduce((sum, glyph) => sum + glyph.advance, 0)

/**
 * 로그인 창 머리의 잎과 이름 묶음. 앱 로그인 화면의 `NameLockup` 과 같은 그림이다. 이름은 서체 윤곽을 그린 그림이라 글자 계단을 따르지
 * 않는다.
 *
 * @example
 * <NameLockup />
 */
export function NameLockup() {
  return (
    <div role="img" aria-label="메이플 루틴" className="flex items-center gap-1.5">
      <svg
        width={(LEAF_PX * 127) / 130}
        height={LEAF_PX}
        viewBox={SPLASH_LEAF_VIEW_BOX}
        className="text-accent"
        aria-hidden="true"
      >
        <path d={SPLASH_LEAF_PATH} fill="currentColor" />
      </svg>
      <svg
        width={(NAME_PX * WORDMARK_ADVANCE) / WORDMARK_UNITS_PER_EM}
        height={NAME_PX}
        viewBox={`0 0 ${WORDMARK_ADVANCE} ${WORDMARK_EM_HEIGHT}`}
        className="text-text"
        aria-hidden="true"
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
    </div>
  )
}
