import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { mvpAskCopyOf } from '@maple-routine/core/features/mvp-grade/ask-copy'

import { MvpPickCard } from '../../../src/components/organisms/MvpGradeCards'
import { OnboardingWaitWindow, OnboardingWindow } from '../../../src/components/organisms/OnboardingWindow'
import type { Cards } from '../../card'
import { DEMO_MAPLE_ID, DEMO_MVP_GRADE, DEMO_SECOND_MAPLE_ID, demoMvpAccount } from '../../demo'

const noop = () => undefined

const TODAY = '2026-12-08'

/** 데모 메이플 ID 의 카드 값. 대표 캐릭터는 core 가 고르고, 두 ID 모두 블랙이다 */
const PICK_COPY = mvpAskCopyOf('select', 'pick')

export const cards = {
  OnboardingWindow: {
    height: 840,
    render: () => (
      <OnboardingWindow
        width={480}
        title={PICK_COPY.title}
        description={PICK_COPY.description}
        onBack={noop}
        onOpenFaq={noop}
        action={{ label: '다음', onClick: noop }}
      >
        <div className="flex flex-col gap-4">
          {[DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].map(demoMvpAccount).map((account) => (
            <MvpPickCard
              key={account.accountId}
              account={account}
              grade={DEMO_MVP_GRADE}
              onGrade={noop}
              start={TODAY}
              startLabel="적용 시작일"
              floorDate={historyFloorDateKey(TODAY)}
              today={TODAY}
              onStart={noop}
            />
          ))}
        </div>
      </OnboardingWindow>
    ),
  },
  OnboardingWaitWindow: {
    height: 820,
    width: 800,
    render: () => <OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />,
  },
} satisfies Cards
