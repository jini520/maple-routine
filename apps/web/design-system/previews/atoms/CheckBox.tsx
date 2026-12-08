import { CheckBox } from '../../../src/components/atoms/CheckBox'
import type { Cards } from '../../card'

export const cards = {
  CheckBox: {
    height: 120,
    render: () => (
      <div className="flex flex-col items-start gap-3">
        <div className="flex items-center gap-3">
          <CheckBox checked />
          <CheckBox checked={false} />
          <CheckBox checked size={22} />
          <CheckBox checked={false} size={22} />
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-media-surface p-3">
          <CheckBox checked onMedia />
          <CheckBox checked={false} onMedia />
          <CheckBox checked size={22} onMedia />
          <CheckBox checked={false} size={22} onMedia />
        </div>
      </div>
    ),
  },
} satisfies Cards
