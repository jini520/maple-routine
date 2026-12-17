import type { Metadata } from 'next'

import { HOME_STRUCTURED_DATA, homeMetadata } from '../navigation/seo'
import { HomeHost } from './home-host'

export const metadata: Metadata = homeMetadata()

/** 비로그인 홈. 앱 소개(구조화 데이터)를 HTML 에 구워 검색엔진이 읽게 하고, 본문은 브라우저에서 그린다 */
export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(HOME_STRUCTURED_DATA) }} />
      <HomeHost />
    </>
  )
}
