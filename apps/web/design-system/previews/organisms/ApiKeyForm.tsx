import { ApiKeyForm } from '../../../src/components/organisms/ApiKeyForm'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  ApiKeyForm: {
    height: 210,
    render: () => (
      <div className="w-[436px]">
        <ApiKeyForm submitting={false} onSubmit={noop} />
      </div>
    ),
  },
} satisfies Cards
