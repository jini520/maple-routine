import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { pageMetadata, toolDescription } from '../../../navigation/seo'
import { ItemSplitHost } from './item-split-host'

export const metadata: Metadata = pageMetadata('/utility/item-split', menuTitle('/utility/item-split'), toolDescription('itemSplit'))

/** 판매 분배금 계산기. 로그인 없이 연다 */
export default function ItemSplitPage() {
  return <ItemSplitHost />
}
