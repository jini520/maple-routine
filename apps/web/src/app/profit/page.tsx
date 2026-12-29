import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { ProfitHost } from './profit-host'

export const metadata: Metadata = pageMetadata('/profit', menuTitle('/profit'))

/** 보스 수입. 본문은 브라우저의 기록과 넥슨 조회를 읽어 그린다 */
export default function ProfitPage() {
  return <ProfitHost />
}
