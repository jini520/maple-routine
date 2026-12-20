import { HuntLootSaleForm } from '../../../src/components/organisms/HuntLootSaleForm'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'

const noop = () => undefined
const saved = () => Promise.resolve()
const unread = () => Promise.resolve(null)

const DATE_KEY = '2026-12-08'

export const cards = {
  HuntLootSaleForm: {
    height: 480,
    width: 1008,
    render: () => (
      <div className="flex items-start gap-4">
        {(['hunt_loot_sale', 'sol_erda_fragment'] as const).map((category) => (
          <div key={category} className="flex w-[480px] flex-col rounded-[28px] bg-panel pt-[22px]">
            <HuntLootSaleForm
              category={category}
              dateKey={DATE_KEY}
              characters={DEMO_CHARACTERS}
              loadFragmentStorage={unread}
              loadHuntCoreStorage={unread}
              onSave={saved}
              onSaveMany={saved}
              onClose={noop}
            />
          </div>
        ))}
      </div>
    ),
  },
} satisfies Cards
