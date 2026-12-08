import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { MVP_GRADE_EDIT_COPY } from '@maple-routine/core/features/mvp-grade/settings-copy'
import { mvpBenefitText } from '@maple-routine/core/lib/mvp/grades'

import { ModalActions } from '../../../src/components/molecules/ModalActions'
import { MvpGradeGrid } from '../../../src/components/molecules/MvpGrade'
import { StartDateRow } from '../../../src/components/organisms/MvpGradeCards'
import { WebModal } from '../../../src/components/organisms/WebModal'
import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'

const noop = () => undefined

const TODAY = '2026-12-08'

export const cards = {
  WebModal: {
    height: 460,
    render: () => (
      <WebModal title={MVP_GRADE_EDIT_COPY.change.title} width={480} onClose={noop} footer={<ModalActions action={{ label: '저장', onClick: noop }} />}>
        <div className="flex flex-col gap-3">
          <StartDateRow label="시작일" dateKey={TODAY} min={historyFloorDateKey(TODAY)} max={TODAY} onChange={noop} />
          <MvpGradeGrid selected={DEMO_MVP_GRADE} onSelect={noop} />
          <p className="px-1 text-xs text-text-muted">{mvpBenefitText(DEMO_MVP_GRADE)}</p>
          <p className="px-1 text-xs text-text-muted">{MVP_GRADE_EDIT_COPY.change.description}</p>
        </div>
      </WebModal>
    ),
  },
} satisfies Cards
