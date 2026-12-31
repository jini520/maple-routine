/** 데모 화면 가운데 today · 더보기 */
import { useMaspi } from '@maple-routine/core/features/market/query'
import { demoToday } from '@maple-routine/core/features/tutorial/demo/today'

import { MoreBody } from '../../../components/templates/MoreBody'
import { TodayBody } from '../../../components/templates/TodayBody'
import { useLatestReleaseNotes, useNoticeFeed } from '../../../features/notices/NoticeFeedProvider'
import { DemoPage } from './demo-page'
import { noop } from './demo-props'

export function TodayDemo({ now }: { readonly now: Date }) {
  const view = demoToday(now, useMaspi())
  return (
    <DemoPage pathname="/today">
      <TodayBody view={view} fetchedAt={now.toISOString()} party={view.nextParty} partyNowMs={now.getTime()} onOpenMotion={noop} onSelectSharedMapleId={noop} />
    </DemoPage>
  )
}

/** 소식은 사람마다 다르지 않아 받아 둔 것을 그대로 보여 준다 */
export function MoreDemo() {
  const feed = useNoticeFeed()
  const releaseNotes = useLatestReleaseNotes()
  return (
    <DemoPage pathname="/settings">
      <MoreBody
        faq={null}
        feed={feed}
        releaseNotes={releaseNotes}
        contactDeviceLine="웹"
        onOpenDetail={noop}
        onOpenList={noop}
        onPlayTutorial={noop}
        onOpenReleaseNotes={noop}
      />
    </DemoPage>
  )
}
