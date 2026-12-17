import { LandingFeatures } from '../../../src/components/organisms/LandingFeatures'
import type { Cards } from '../../card'

export const cards = {
  LandingFeatures: {
    height: 340,
    width: 1232,
    render: () => <LandingFeatures />,
  },
} satisfies Cards
