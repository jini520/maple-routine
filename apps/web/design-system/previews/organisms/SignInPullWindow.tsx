import { SignInPullWindow } from '../../../src/components/organisms/SignInPullWindow'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  SignInPullWindow: {
    height: 520,
    render: () => <SignInPullWindow state={{ phase: 'login', method: 'nexon', received: {}, total: null }} onRetry={noop} onClose={noop} />,
  },
} satisfies Cards
