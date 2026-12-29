import { GUIDE_URL } from '@maple-routine/core/constants/links'

import { ModalActions, ModalSecondaryLine } from '../../../src/components/molecules/ModalActions'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  ModalSecondaryLine: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-6">
        <ModalSecondaryLine secondary={{ label: '취소', onClick: noop }} />
        <ModalSecondaryLine secondary={{ label: '삭제', onClick: noop, danger: true }} />
        <ModalSecondaryLine secondary={{ label: '삭제', onClick: noop, danger: true, busy: true }} />
        <ModalSecondaryLine secondary={{ label: '발급 방법 자세히 보기', href: GUIDE_URL }} />
      </div>
    ),
  },
  ModalActions: {
    height: 496,
    render: () => (
      <div className="flex w-[436px] flex-col gap-6">
        <ModalActions action={{ label: '적용', onClick: noop }} />
        <ModalActions action={{ label: '적용', onClick: noop }} secondary={{ label: '취소', onClick: noop }} />
        <ModalActions action={{ label: '취소', onClick: noop }} secondary={{ label: '삭제', onClick: noop, danger: true }} />
        <ModalActions action={{ label: '적용', onClick: noop, busy: true, disabled: true }} secondary={{ label: '취소', onClick: noop, disabled: true }} />
        <ModalActions action={{ label: '취소', onClick: noop, disabled: true }} secondary={{ label: '삭제', onClick: noop, danger: true, busy: true, disabled: true }} />
      </div>
    ),
  },
} satisfies Cards
