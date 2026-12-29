import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { StatsHost } from './stats-host'

export const metadata: Metadata = pageMetadata('/stats', menuTitle('/stats'))

/** 통계. 본문은 브라우저의 기록과 넥슨 조회를 읽어 그린다 */
export default function StatsPage() {
  return <StatsHost />
}
