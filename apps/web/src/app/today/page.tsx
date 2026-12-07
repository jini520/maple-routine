import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { TodayHost } from './today-host'

export const metadata: Metadata = { title: menuTitle('/today') }

/** today. 로그인한 사람의 첫 페이지다. 본문은 브라우저의 기록을 읽어 그린다 */
export default function TodayPage() {
  return <TodayHost />
}
