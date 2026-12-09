import { SETTLEMENT_BANNER_DETAIL_TODAY, SETTLEMENT_BANNER_TITLE } from '@maple-routine/core/features/settlement/banner-text'

import type { Cards } from '../../card'
import { CheckCircle2Icon, ClockIcon } from '../../parts/atoms/Icon'
import { InfoStrip } from '../../parts/molecules/InfoStrip'

const noop = (): void => undefined

export const cards: Cards = {
  InfoStrip: {
    height: 170,
    render: () => (
      <div className="flex w-[390px] flex-col gap-6">
        <InfoStrip
          testID="settlement-banner"
          tone="settlement"
          icon={ClockIcon}
          title={SETTLEMENT_BANNER_TITLE}
          detail={SETTLEMENT_BANNER_DETAIL_TODAY}
          infoLabel="결산이 무엇인지 보기"
          onPressInfo={noop}
          closeLabel="결산 안내 닫기"
          onClose={noop}
        />
        <InfoStrip
          testID="manual-completion-banner"
          tone="primary"
          icon={CheckCircle2Icon}
          title="직접 완료할 수 있는 보스가 있어요."
          detail="넥슨이 완료를 주지 않는 보스를 직접 기록할 수 있습니다."
          infoLabel="직접 완료가 무엇인지 보기"
          onPressInfo={noop}
          closeLabel="직접 완료 안내 닫기"
          onClose={noop}
        />
      </div>
    ),
  },
}
