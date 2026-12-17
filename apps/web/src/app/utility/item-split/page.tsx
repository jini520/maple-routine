import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { ItemSplitHost } from './item-split-host'

export const metadata: Metadata = { title: menuTitle('/utility/item-split') }

/** 판매 분배금 계산기. 로그인 없이 연다 */
export default function ItemSplitPage() {
  return <ItemSplitHost />
}
