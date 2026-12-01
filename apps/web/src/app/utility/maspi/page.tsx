import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { MaspiHost } from './maspi-host'

export const metadata: Metadata = { title: menuTitle('/utility/maspi') }

/** MASPI. 로그인 없이 연다 */
export default function MaspiPage() {
  return <MaspiHost />
}
