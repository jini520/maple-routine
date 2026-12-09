import { LandingHero } from '../../../src/components/organisms/LandingHero'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  LandingHero: {
    height: 612,
    width: 1232,
    render: () => <LandingHero onSignInPress={noop} />,
  },
} satisfies Cards
