import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { ContentHost } from './content-host'

export const metadata: Metadata = pageMetadata('/content', menuTitle('/content'))

/** 컨텐츠 스케줄러. 본문은 브라우저의 기록과 넥슨 조회를 읽어 그린다 */
export default function ContentPage() {
  return <ContentHost />
}
