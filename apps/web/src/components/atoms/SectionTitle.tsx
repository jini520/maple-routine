import type { ReactNode } from 'react'

/**
 * 더보기 · 설정 카드 위의 제목 줄. 굵은 16 글자 하나다.
 *
 * @example <SectionTitle>가이드 및 문의</SectionTitle>
 */
export function SectionTitle({ children }: { readonly children: ReactNode }) {
  return <h2 className="text-base font-bold text-text">{children}</h2>
}
