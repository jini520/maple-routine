import { faqSheetOf, faqsTable } from '@maple-routine/core/lib/faq/faqs'

import { FaqItems } from '../../../src/components/molecules/FaqItems'
import type { Cards } from '../../card'

export const cards = {
  FaqItems: {
    height: 520,
    render: () => {
      const faq = faqSheetOf(faqsTable.get(), 'inventory')
      return faq === null ? null : (
        <div className="w-[676px]">
          <FaqItems items={faq.items} />
        </div>
      )
    },
  },
} satisfies Cards
