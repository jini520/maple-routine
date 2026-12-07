import { AURORA_TEXT } from '@maple-routine/tokens/aurora'
import type { CSSProperties, ReactNode } from 'react'

/** 라이트는 같은 색상의 짙은 값이다. 파스텔을 밝은 판 위에 그대로 쓰면 글자 대비가 모자란다 */
const GRADIENTS = {
  '--aurora-text-light': `linear-gradient(90deg, ${AURORA_TEXT.light.join(', ')})`,
  '--aurora-text-dark': `linear-gradient(90deg, ${AURORA_TEXT.dark.join(', ')})`,
} as CSSProperties

/**
 * 오로라 그라디언트로 칠한 글자. 고가 드롭이 있는 카드의 금액과 `+N` 이 쓰는 부품. 앱의 `AuroraText` 와 같은 색이다.
 *
 * @example <AuroraText className="text-sm font-bold tabular-nums">{amount}</AuroraText>
 */
export function AuroraText({ className, children }: { readonly className: string; readonly children: ReactNode }) {
  return (
    <span
      data-aurora-text=""
      className={`bg-clip-text text-transparent [background-image:var(--aurora-text-light)] dark:[background-image:var(--aurora-text-dark)] ${className}`}
      style={GRADIENTS}
    >
      {children}
    </span>
  )
}
