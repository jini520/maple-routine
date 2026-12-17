import { KeyLostRecordModal } from '../../../src/components/organisms/KeyLostRecordModal'
import type { Cards } from '../../card'
import { DEMO_SECOND_MAPLE_ID } from '../../demo'

const noop = () => undefined

export const cards = {
  KeyLostRecordModal: {
    height: 360,
    render: () => <KeyLostRecordModal mapleId={DEMO_SECOND_MAPLE_ID} onClose={noop} />,
  },
} satisfies Cards
