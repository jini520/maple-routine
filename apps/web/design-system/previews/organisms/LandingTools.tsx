import { LandingTools } from '../../../src/components/organisms/LandingTools'
import type { Cards } from '../../card'

export const cards = {
  LandingTools: {
    height: 250,
    width: 1232,
    render: () => <LandingTools />,
  },
} satisfies Cards
