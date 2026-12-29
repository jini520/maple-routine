import type { FaqSheetContent } from '@maple-routine/core/types/faq'

import { CharacterManageModal } from '../../../src/components/organisms/CharacterManageModal'
import type { Cards } from '../../card'
import { MANAGE } from './CharacterSetupColumns'

const noop = () => undefined

/** 제목 옆 물음표를 세우는 FAQ. 카드는 창만 그려 문항은 열지 않는다 */
const FAQ: FaqSheetContent = { title: '캐릭터 관리', items: [] }

export const cards = {
  CharacterManageModal: {
    height: 720,
    render: () => <CharacterManageModal manage={MANAGE} faq={FAQ} onSave={noop} onClose={noop} />,
  },
} satisfies Cards
