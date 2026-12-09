import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'

import { IconButton } from '../../../src/components/atoms/IconButton'
import { ModalBackButton } from '../../../src/components/atoms/ModalBackButton'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  ModalBackButton: {
    height: 150,
    render: () => (
      <div className="flex flex-col items-start gap-3">
        <ModalBackButton onClick={noop} />
        <div className="flex w-[400px] items-center gap-1.5 rounded-[28px] bg-panel p-[22px]">
          <ModalBackButton onClick={noop} />
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-text">{inventoryItemNameOf('cursed_spellbook_selection_box')}</h2>
          <IconButton label="닫기" icon="x" onClick={noop} />
        </div>
      </div>
    ),
  },
} satisfies Cards
