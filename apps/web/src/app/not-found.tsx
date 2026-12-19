import { SearchX } from 'lucide-react'
import type { Metadata } from 'next'

import { EmptyState } from '../components/molecules/EmptyState'

export const metadata: Metadata = { title: '페이지를 찾을 수 없습니다' }

/**
 * 없는 주소의 페이지. 빈 목록 판이 본문(`PageFrame` 의 `main`)의 최소 높이를 물려받아 바닥글 위까지 찬다. 광고 자리가 있는 빌드와 없는
 * 빌드는 본문 최소 높이가 달라 값을 여기에 다시 적지 않는다
 */
export default function NotFound() {
  return (
    <div className="grid min-h-[inherit]">
      <EmptyState icon={SearchX} title="페이지를 찾을 수 없습니다" action={{ label: '홈으로', href: '/' }} />
    </div>
  )
}
