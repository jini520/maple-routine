import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { pageMetadata, toolDescription } from '../../../navigation/seo'
import { BossProfitCalculatorHost } from './boss-profit-calculator-host'

export const metadata: Metadata = pageMetadata('/utility/boss-profit-calculator', menuTitle('/utility/boss-profit-calculator'), toolDescription('bossProfit'))

/** 주간 보스 수입 계산기. 유틸리티라 로그인 없이 열고, 본문은 로그인한 뒤에 선다 */
export default function BossProfitCalculatorPage() {
  return <BossProfitCalculatorHost />
}
