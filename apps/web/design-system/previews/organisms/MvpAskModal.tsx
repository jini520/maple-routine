
import { MvpAskModal } from '../../../src/components/organisms/MvpAskModal'
import type { Cards } from '../../card'
import { DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, demoMvpAccount } from '../../demo'

const noop = () => undefined

const TODAY = '2026-12-08'

const ACCOUNT_IDS = [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID]

export const cards = {
  MvpAskModal: {
    height: 720,
    render: () => (
      <MvpAskModal
        ask={{ kind: 'weekly', accountIds: ACCOUNT_IDS }}
        accounts={ACCOUNT_IDS.map(demoMvpAccount)}
        weeklyOff={false}
        today={TODAY}
        busy={false}
        onDone={noop}
      />
    ),
  },
} satisfies Cards
