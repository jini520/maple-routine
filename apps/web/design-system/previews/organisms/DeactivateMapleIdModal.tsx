import { DeactivateMapleIdModal } from '../../../src/components/organisms/DeactivateMapleIdModal'
import type { Cards } from '../../card'
import { DEMO_SECOND_MAPLE_ID } from '../../demo'
import { MANAGE } from './CharacterSetupColumns'

const noop = () => undefined

export const cards = {
  DeactivateMapleIdModal: {
    height: 420,
    render: () => (
      <DeactivateMapleIdModal
        accounts={MANAGE.accounts.filter((account) => account.accountId === DEMO_SECOND_MAPLE_ID)}
        portraitByAccountId={MANAGE.portraitByAccountId}
        onSave={noop}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
