import { NexonLoginButton } from '../../../src/components/molecules/NexonLoginButton'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  NexonLoginButton: {
    height: 160,
    render: () => (
      <div className="flex w-[436px] flex-col items-center gap-4">
        <NexonLoginButton onClick={noop} className="h-[46px] w-[342px]" />
        <NexonLoginButton onClick={noop} className="aspect-[712/96] w-full" />
      </div>
    ),
  },
} satisfies Cards
