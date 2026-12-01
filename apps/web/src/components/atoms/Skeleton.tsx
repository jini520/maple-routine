import type { CSSProperties } from 'react'

/**
 * 조회 중 자리를 잡는 `field` 막대. 값이 들어올 자리와 같은 치수로 서는 것이 이 부품의 전부라 크기 · 모서리는 부르는 쪽이 준다. 앱
 * `Skeleton` 과 같은 펄스이고 모션 줄이기를 켜면 멈춘다. 회색을 자리마다 고르면 갈리고, 갈린 회색은 다른 뜻으로 읽힌다.
 *
 * @example <Skeleton className="h-6 w-32" />
 */
export function Skeleton({ className = '', style }: { readonly className?: string; readonly style?: CSSProperties }) {
  return <span aria-hidden="true" className={`block bg-field motion-safe:animate-skeleton-pulse ${className}`} style={style} />
}
