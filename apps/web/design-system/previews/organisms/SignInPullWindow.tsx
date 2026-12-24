import { SignInPullWindow } from '../../../src/components/organisms/SignInPullWindow'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  SignInPullWindow: {
    height: 270,
    render: () => <SignInPullWindow state={{ phase: 'pulling', method: 'nexon' }} onRetry={noop} onClose={noop} />,
  },
} satisfies Cards
