import { Spinner } from '../../../src/components/atoms/Spinner'
import { ModalFrame } from '../../../src/components/organisms/ModalFrame'
import type { Cards } from '../../card'

export const cards = {
  ModalFrame: {
    height: 540,
    render: () => (
      <ModalFrame width={480} label="넥슨 로그인을 마무리하고 있어요" className="h-[424px] items-center justify-center gap-3 rounded-[28px] p-[22px]">
        <Spinner size={24} />
        <p className="text-sm text-text-muted">넥슨 로그인을 마무리하고 있어요</p>
      </ModalFrame>
    ),
  },
} satisfies Cards
