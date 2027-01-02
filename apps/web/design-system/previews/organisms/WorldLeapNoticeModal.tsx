import { WorldLeapNoticeModal } from '../../../src/components/organisms/WorldLeapNoticeModal'
import type { Cards } from '../../card'
import { ADELE, KANG_EUNHO } from '../../demo'

const noop = () => undefined

export const cards = {
  WorldLeapNoticeModal: {
    height: 480,
    render: () => (
      <WorldLeapNoticeModal
        notices={[KANG_EUNHO, ADELE].map((who) => ({
          kind: 'confirmed',
          from: { ...who, ocid: `challengers-${who.ocid}`, world: '챌린저스', worldKey: 'challengers' },
          to: who,
        }))}
        busy={false}
        onConfirm={noop}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
