import { LoadingWindow } from '../../../src/components/organisms/LoadingWindow'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'

export const cards = {
  LoadingWindow: {
    height: 260,
    render: () => <LoadingWindow title="체크리스트를 불러오고 있어요" done={2} total={DEMO_CHARACTERS.length} />,
  },
} satisfies Cards
