/** 데모 화면 가운데 today · 더보기 */
import type { ReactNode } from 'react'
import { NavigationContext, type NavigationProp, type ParamListBase } from '@react-navigation/native'

import { useMaspi } from '@maple-routine/core/features/market/query'
import { useNotices } from '@maple-routine/core/features/notice/notice-query'
import { demoToday } from '@maple-routine/core/features/tutorial/demo/today'
import { NOTICE_KINDS } from '@maple-routine/core/types/notice'

import { SettingsView } from '../../settings/SettingsScreen'
import { TodayView } from '../../today/TodayScreen'
import { DemoPage } from './DemoPage'
import { noop } from './demo-props'

/** 튜토리얼 층은 앱의 내비게이션 밖에 있다. today 의 위젯이 이동할 곳을 찾다가 던지지 않도록 움직이지 않는 것을 준다 */
const STILL_NAVIGATION = {
  navigate: noop,
  getParent: noop,
  isFocused: () => true,
  addListener: () => noop,
} as unknown as NavigationProp<ParamListBase>

function Still({ children }: { children: ReactNode }): React.JSX.Element {
  return <NavigationContext.Provider value={STILL_NAVIGATION}>{children}</NavigationContext.Provider>
}

export function TodayDemo({ now }: { now: Date }): React.JSX.Element {
  const maspi = useMaspi()
  return (
    <DemoPage page="Today">
      <Still>
        <TodayView faq={null} fetchedAt={now.toISOString()} data={demoToday(now, maspi)} />
      </Still>
    </DemoPage>
  )
}

/** 소식은 사람마다 다르지 않아 받아 둔 것을 그대로 보여 준다 */
export function MoreDemo(): React.JSX.Element {
  const notices = useNotices(NOTICE_KINDS)
  return (
    <DemoPage page="Settings">
      <SettingsView
        faq={null}
        notices={notices}
        onOpenSettings={noop}
        onOpenNotice={noop}
        onOpenNotices={noop}
        onOpenTutorials={noop}
        onOpenReleaseNotes={noop}
        onOpenContact={noop}
      />
    </DemoPage>
  )
}
