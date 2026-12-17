import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { pageMetadata } from '../../../navigation/seo'
import { TradesHost } from './trades-host'

export const metadata: Metadata = pageMetadata('/cashbook/trades', menuTitle('/cashbook/trades'))

/** 거래 내역. 본문은 브라우저의 기록을 읽어 그린다 */
export default function TradeHistoryPage() {
  return <TradesHost />
}
