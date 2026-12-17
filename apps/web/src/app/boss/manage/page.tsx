import type { Metadata } from 'next'

import { menuTitle } from '../../../navigation/menu'
import { pageMetadata } from '../../../navigation/seo'
import { BossManagePageHost } from './boss-manage-page-host'

export const metadata: Metadata = pageMetadata('/boss/manage', menuTitle('/boss/manage'))

/** 보스 관리. 본문은 브라우저의 기록과 넥슨 조회를 읽어 그린다 */
export default function BossManagePage() {
  return <BossManagePageHost />
}
