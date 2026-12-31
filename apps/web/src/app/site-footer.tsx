'use client'

import { WebFooter } from '../components/organisms/WebFooter'
import { useNoticeModal } from './site-notice-modals'

/** 모든 페이지의 footer. `개발 노트` 가 더보기와 같은 창을 연다 */
export function SiteFooter() {
  const { openReleaseNotes } = useNoticeModal()
  return <WebFooter onOpenReleaseNotes={() => openReleaseNotes(null)} />
}
