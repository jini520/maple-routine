import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { pageMetadata, toolDescription } from '../../../navigation/seo'
import { MaspiHost } from './maspi-host'

export const metadata: Metadata = pageMetadata('/utility/maspi', menuTitle('/utility/maspi'), toolDescription('maspi'))

/** MASPI. 로그인 없이 연다 */
export default function MaspiPage() {
  return <MaspiHost />
}
