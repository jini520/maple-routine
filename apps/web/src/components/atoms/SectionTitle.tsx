import type { ReactNode } from 'react'

const SIZES = { sm: 'px-1 text-sm font-bold text-text', md: 'text-base font-bold text-text' } as const

/**
 * 더보기 · 설정 카드 위의 제목 줄. 설정 페이지와 창은 굵은 14(`sm`)를 안쪽 4 들여 쓰고, 더보기는 소식 세 칸 제목과 같은 굵은 16(`md`)이다.
 *
 * @example <SectionTitle>스케줄</SectionTitle>
 * @example <SectionTitle size="md">가이드 및 문의</SectionTitle>
 */
export function SectionTitle({ size = 'sm', children }: { readonly size?: keyof typeof SIZES; readonly children: ReactNode }) {
  return <h2 className={SIZES[size]}>{children}</h2>
}
