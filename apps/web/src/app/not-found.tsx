import { SearchX } from 'lucide-react'
import type { Metadata } from 'next'

import { EmptyState } from '../components/molecules/EmptyState'

export const metadata: Metadata = { title: '페이지를 찾을 수 없습니다' }

/**
 * 없는 주소의 페이지. 빈 목록 판이 본문(`PageFrame` 의 `main`)의 남는 높이를 채워 바닥글 위까지 찬다. 상단 바 높이와 맨 위 광고 자리가
 * 빌드와 폭 구간마다 달라 높이 값을 여기에 적지 않는다
 */
export default function NotFound() {
  return (
    <div className="grid flex-1 phone:px-4">
      <EmptyState icon={SearchX} title="페이지를 찾을 수 없습니다" action={{ label: '홈으로', href: '/' }} />
    </div>
  )
}
