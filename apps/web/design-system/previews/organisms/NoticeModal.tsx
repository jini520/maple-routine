import { GUIDE_URL } from '@maple-routine/core/constants/links'
import { KeyRound } from 'lucide-react'

import { InsetRow } from '../../../src/components/molecules/InsetRow'
import { NoticeModal } from '../../../src/components/organisms/NoticeModal'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  NoticeModal: {
    height: 480,
    render: () => (
      <NoticeModal
        icon={KeyRound}
        tone="accent"
        title="이 키로는 연결할 수 없습니다"
        description="넥슨 오픈 API에서 단계를 ‘서비스 단계’로 골라 키를 새로 발급받은 뒤 입력해주세요."
        content={
          <>
            <InsetRow label="넣으신 키" value="개발 단계" />
            <InsetRow label="필요한 키" value="서비스 단계" valueClassName="font-bold text-accent-ink" />
          </>
        }
        action={{ label: '다시 입력하기', onClick: noop }}
        secondary={{ label: '발급 방법 자세히 보기', href: GUIDE_URL }}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
