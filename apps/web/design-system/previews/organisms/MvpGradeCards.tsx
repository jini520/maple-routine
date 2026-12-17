import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { MVP_BULK_APPLY_CHECK, mvpAskStartLabelOf } from '@maple-routine/core/features/mvp-grade/ask-copy'

import {
  MvpAccountIdentity,
  MvpCheckRow,
  MvpConfirmCard,
  MvpPickCard,
  MvpWeeklyOffRow,
  StartDateRow,
} from '../../../src/components/organisms/MvpGradeCards'
import type { Cards } from '../../card'
import { DEMO_MAPLE_ID, DEMO_MVP_GRADE, DEMO_SECOND_MAPLE_ID, demoMvpAccount } from '../../demo'

const noop = () => undefined

const TODAY = '2026-12-08'

/** 데모 메이플 ID 의 카드 값. 대표 캐릭터는 core 가 고르고, 두 ID 모두 블랙이다 */
const MAIN = demoMvpAccount(DEMO_MAPLE_ID)
const SECOND = demoMvpAccount(DEMO_SECOND_MAPLE_ID)

export const cards = {
  MvpAccountIdentity: {
    height: 150,
    render: () => (
      <div className="flex w-[436px] flex-col gap-4">
        <MvpAccountIdentity
          account={MAIN}
          trailing={
            <button type="button" onClick={noop} className="shrink-0 py-1 text-xs font-bold text-accent-ink hover:underline">
              변경
            </button>
          }
        />
        <MvpAccountIdentity account={SECOND} />
        <MvpAccountIdentity account={{ ...SECOND, summary: null, portraitUrl: null }} />
      </div>
    ),
  },
  StartDateRow: {
    height: 110,
    render: () => (
      <div className="flex w-[436px] flex-col gap-3">
        <StartDateRow label={mvpAskStartLabelOf('select')} dateKey={TODAY} min={historyFloorDateKey(TODAY)} max={TODAY} onChange={noop} />
        <StartDateRow label="시작일" dateKey={TODAY} min={historyFloorDateKey(TODAY)} max={TODAY} onChange={noop} />
      </div>
    ),
  },
  MvpPickCard: {
    height: 500,
    render: () => (
      <div className="flex w-[436px] flex-col gap-4">
        <MvpPickCard
          account={MAIN}
          grade={DEMO_MVP_GRADE}
          onGrade={noop}
          start={TODAY}
          startLabel={mvpAskStartLabelOf('select')}
          floorDate={historyFloorDateKey(TODAY)}
          today={TODAY}
          onStart={noop}
        />
        <MvpPickCard
          account={SECOND}
          grade={DEMO_MVP_GRADE}
          onGrade={noop}
          start={null}
          startLabel={mvpAskStartLabelOf('weekly')}
          floorDate={historyFloorDateKey(TODAY)}
          today={TODAY}
          onStart={noop}
        />
      </div>
    ),
  },
  MvpConfirmCard: {
    height: 340,
    render: () => (
      <div className="flex w-[436px] flex-col gap-3">
        <MvpConfirmCard account={MAIN} grade={DEMO_MVP_GRADE} start={TODAY} startLabel={mvpAskStartLabelOf('select')} />
        <MvpConfirmCard account={SECOND} grade={DEMO_MVP_GRADE} start={null} startLabel={mvpAskStartLabelOf('weekly')} />
      </div>
    ),
  },
  MvpCheckRow: {
    height: 140,
    render: () => (
      <div className="flex w-[436px] flex-col gap-3">
        <MvpCheckRow label={MVP_BULK_APPLY_CHECK.label} hint={MVP_BULK_APPLY_CHECK.hint} checked onChange={noop} />
        <MvpCheckRow label={MVP_BULK_APPLY_CHECK.label} hint={MVP_BULK_APPLY_CHECK.hint} checked={false} onChange={noop} />
      </div>
    ),
  },
  MvpWeeklyOffRow: {
    height: 120,
    render: () => (
      <div className="flex w-[436px] flex-col gap-3">
        <MvpWeeklyOffRow checked={false} onChange={noop} />
        <MvpWeeklyOffRow checked onChange={noop} />
      </div>
    ),
  },
} satisfies Cards
