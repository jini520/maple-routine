import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { UtilityHomeHost } from './utility-home-host'

export const metadata: Metadata = pageMetadata('/utility', menuTitle('/utility'))

/** 유틸리티 홈. 도구 카드 셋이다 */
export default function UtilityPage() {
  return <UtilityHomeHost />
}
