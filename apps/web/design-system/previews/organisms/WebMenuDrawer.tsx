import { WebMenuDrawer } from '../../../src/components/organisms/WebMenuDrawer'
import type { Cards } from '../../card'

const noop = () => {}

export const cards = {
  WebMenuDrawer: {
    height: 780,
    render: () => <WebMenuDrawer pathname="/cashbook" signedIn onClose={noop} onSignInPress={noop} />,
  },
} satisfies Cards
