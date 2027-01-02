import { MAINTENANCE_BANNER_DETAIL, MAINTENANCE_BANNER_TITLE } from '@maple-routine/core/features/nexon-maintenance/copy'
import { Wrench } from 'lucide-react'

import { InfoStrip } from '../../../src/components/molecules/InfoStrip'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  InfoStrip: {
    height: 90,
    width: 832,
    render: () => (
      <InfoStrip
        icon={Wrench}
        title={MAINTENANCE_BANNER_TITLE.game}
        detail={MAINTENANCE_BANNER_DETAIL}
        infoLabel="점검이 무엇인지 보기"
        onInfo={noop}
        closeLabel="점검 안내 닫기"
        onClose={noop}
      />
    ),
  },
} satisfies Cards
