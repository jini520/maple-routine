import { AURORA, HOLO_METAL } from '@maple-routine/tokens/aurora'
import type { CSSProperties } from 'react'

/** 금속 띠 한 주기(px) 안의 색 자리. 어두운색 → 중간색 → 밝은색 → 중간색 → 어두운색이다 */
const METAL_STOPS = [0, 110, 200, 290, 400, 430]
/** 오로라 띠는 한 색에 40px 씩 아래에서 위로 반복한다. 처음 색으로 돌아와야 이음매가 안 보인다 */
const AURORA_BAND = 40
const AURORA_LOOP = [AURORA.mint, AURORA.cyan, AURORA.sky, AURORA.cobalt, AURORA.lilac, AURORA.violet, AURORA.pink, AURORA.mint]

function metalGradient(colors: readonly string[]): string {
  return `repeating-linear-gradient(133deg, ${colors.map((color, index) => `${color} ${METAL_STOPS[index]}px`).join(', ')})`
}

/** 띠의 색. 금속은 테마마다 다르다. 어두운 금속색을 밝은 판에 겹치면 판이 탁해진다 */
const GRADIENTS = {
  '--holo-metal-light': metalGradient(HOLO_METAL.light),
  '--holo-metal-dark': metalGradient(HOLO_METAL.dark),
  '--holo-aurora': `repeating-linear-gradient(0deg, ${AURORA_LOOP.map((color, index) => `${color} ${index * AURORA_BAND}px`).join(', ')})`,
} as CSSProperties

/** 카드와 줄의 세기. 줄은 카드보다 약해 카드와 줄의 위계를 지킨다 */
const STRENGTH = { card: 'opacity-15', row: 'opacity-[0.09]' } as const

/**
 * 고가 드롭 카드 · 보스 줄의 오로라 금속빛. 앱의 `HologramSheen` 과 같은 두 띠(은색 금속 · 오로라 색)를 겹쳐 엇갈려 흐르게 한다.
 *
 * 부모의 바탕과 내용 사이에 둔다. 부모는 `relative` 이고 모서리를 둥글린다. 띠는 움직이는 거리만큼 판 밖으로 넓혀 그려 가장자리가 비지
 * 않는다. 움직임 줄이기를 켠 사용자에게는 서 있는 빛이다.
 *
 * @example <div className="relative rounded-[16px] bg-panel"><HologramSheen variant="card" /><div className="relative">…</div></div>
 */
export function HologramSheen({ variant }: { readonly variant: keyof typeof STRENGTH }) {
  return (
    // 라이트는 판을 곱해 띠의 결만 남기고, 다크는 더해 띠가 빛난다. 앱과 같다.
    <span
      aria-hidden="true"
      data-sheen={variant}
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] mix-blend-multiply dark:mix-blend-screen"
      style={GRADIENTS}
    >
      <span className={`absolute inset-0 isolate ${STRENGTH[variant]}`}>
        <span className="absolute -inset-[160px] [background-image:var(--holo-metal-light)] motion-safe:animate-holo-metal dark:[background-image:var(--holo-metal-dark)]" />
        {/* 금속 띠의 밝기 위에 오로라의 색조와 채도를 얹는다 */}
        <span className="absolute -inset-[160px] [background-image:var(--holo-aurora)] mix-blend-color motion-safe:animate-holo-aurora" />
      </span>
    </span>
  )
}
