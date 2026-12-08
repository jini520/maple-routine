import { NexonFinishingWindow, SignInWindow } from '../../../src/components/organisms/SignInWindow'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  SignInWindow: {
    height: 560,
    render: () => (
      <SignInWindow
        step="login"
        nexonLoginEnabled
        onOpenFaq={noop}
        onClose={noop}
        onBack={noop}
        onNexonLogin={noop}
        onStartWithApiKey={noop}
        onContinueWithApiKey={noop}
        apiKeyForm={null}
      />
    ),
  },
  NexonFinishingWindow: {
    height: 560,
    render: () => <NexonFinishingWindow />,
  },
} satisfies Cards
