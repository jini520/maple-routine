import type { ReactNode } from 'react'

/**
 * 설정의 창 안에서 행 묶음 위에 서는 제목 줄. 굵은 14 를 안쪽 4 들여 쓴다.
 *
 * @example <SectionTitle>앱 정보</SectionTitle>
 */
export function SectionTitle({ children }: { readonly children: ReactNode }) {
  return <h2 className="px-1 text-sm font-bold text-text">{children}</h2>
}
