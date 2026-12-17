import { LandingBody } from '../../../src/components/templates/LandingBody'
import { LOADING_FEED } from '../../../src/features/notices/notice-feed'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  LandingBody: {
    height: 1760,
    width: 1200,
    render: () => <LandingBody feed={LOADING_FEED} onOpenDetail={noop} onOpenList={noop} onSignInPress={noop} />,
  },
} satisfies Cards
