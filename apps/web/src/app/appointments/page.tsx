import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { AppointmentsHost } from './appointments-host'

export const metadata: Metadata = pageMetadata('/appointments', menuTitle('/appointments'))

/** 파티 스케줄. 본문은 브라우저의 기록을 읽어 그린다 */
export default function AppointmentsPage() {
  return <AppointmentsHost />
}
