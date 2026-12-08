import { API_KEY_FORM_TITLES } from '@maple-routine/core/features/auth/api-key-titles'

import { ApiKeyForm } from '../../../src/components/organisms/ApiKeyForm'
import { ApiKeyWindow } from '../../../src/components/organisms/ApiKeyWindow'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  ApiKeyWindow: {
    height: 350,
    render: () => <ApiKeyWindow title={API_KEY_FORM_TITLES.replace} form={<ApiKeyForm submitting={false} onSubmit={noop} />} onClose={noop} />,
  },
} satisfies Cards
