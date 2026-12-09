import type { Cards } from '../../card'
import { DateSelect } from '../../parts/molecules/DateSelect'

/** 데모 날짜. 오늘에 기대지 않게 날을 박아 둔다 */
const DATE_KEY = '2025-11-24'

export const cards: Cards = {
  DateSelect: {
    height: 120,
    render: () => (
      <div className="flex flex-col gap-6">
        {[false, true].map((readOnly) => (
          <div key={String(readOnly)} className="flex flex-row items-center gap-6">
            {[false, true].map((placeholder) => (
              <DateSelect
                key={String(placeholder)}
                dateKey={DATE_KEY}
                label="잡은 날"
                readOnly={readOnly}
                placeholder={placeholder}
                onPress={() => undefined}
              />
            ))}
          </div>
        ))}
      </div>
    ),
  },
}
