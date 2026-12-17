import type { Cards } from '../../card'
import { MegaphoneIcon } from '../../parts/atoms/Icon'
import { ModalHeader } from '../../parts/molecules/ModalHeader'

export const cards: Cards = {
  ModalHeader: {
    height: 150,
    render: () => (
      <div className="flex w-[300px] flex-col gap-6">
        <ModalHeader icon={MegaphoneIcon} tone="primary" title="시트 제목" description="제목 아래 설명" />
        <ModalHeader bare tone="primary" title="시트 제목" description="제목 아래 설명" />
      </div>
    ),
  },
}
