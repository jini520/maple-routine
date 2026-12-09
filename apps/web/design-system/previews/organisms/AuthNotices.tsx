import { deletionDateText } from '@maple-routine/core/features/auth/account-deletion'

import {
  AccountDeletionNotice,
  ApiKeyIssueNotice,
  DevelopmentStageKeyNotice,
  RateLimitNotice,
  UnsyncedRecordsNotice,
} from '../../../src/components/organisms/AuthNotices'
import type { Cards } from '../../card'

const noop = () => undefined

/** 2026년 12월 8일에 계정 삭제를 요청한 30일 뒤 */
const DELETES_AT = new Date(2027, 0, 7)

export const cards = {
  DevelopmentStageKeyNotice: {
    height: 440,
    render: () => <DevelopmentStageKeyNotice onClose={noop} />,
  },
  UnsyncedRecordsNotice: {
    height: 390,
    render: () => <UnsyncedRecordsNotice count={3} onAnswer={noop} />,
  },
  ApiKeyIssueNotice: {
    height: 300,
    render: () => <ApiKeyIssueNotice issue={{ kind: 'invalid', destination: 'accounts' }} onConfirm={noop} />,
  },
  RateLimitNotice: {
    height: 460,
    render: () => <RateLimitNotice attempt={1} canEnterOtherKey onRetry={noop} onEnterOtherKey={noop} />,
  },
  AccountDeletionNotice: {
    height: 370,
    render: () => <AccountDeletionNotice dateText={deletionDateText(DELETES_AT)} busy={false} onCancelDeletion={noop} onSignOut={noop} />,
  },
} satisfies Cards
