import type { Metadata } from 'next'

import { pageMetadata } from '../../../navigation/seo'
import { SettingsHost } from './settings-host'

export const metadata: Metadata = pageMetadata('/settings/app', '설정')

/** 설정. 로그인해야 연다. 행마다의 지금 값을 보이고 설정의 창을 연다 */
export default function AppSettingsPage() {
  return <SettingsHost />
}
