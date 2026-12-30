import { SETTLEMENT_BANNER_DETAIL_TODAY } from '@maple-routine/core/features/settlement/banner-text'

import { StatusStrips } from '../../../src/components/organisms/StatusStrips'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  StatusStrips: {
    height: 160,
    width: 832,
    render: () => (
      <StatusStrips settlement={{ detail: SETTLEMENT_BANNER_DETAIL_TODAY, onClose: noop }} maintenance={{ scope: 'game', onClose: noop }} />
    ),
  },
} satisfies Cards
