import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { MoreHost } from './more-host'

export const metadata: Metadata = pageMetadata('/settings', menuTitle('/settings'))

/** 더보기. 소식 · 배너와 튜토리얼 · 개발 노트 · 문의다. 로그인 없이 연다 */
export default function SettingsPage() {
  return <MoreHost />
}
