import { faqSheetOf, faqsTable } from '@maple-routine/core/lib/faq/faqs'

import { FaqModal } from '../../../src/components/organisms/FaqModal'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  FaqModal: {
    height: 640,
    render: () => {
      const faq = faqSheetOf(faqsTable.get(), 'inventory')
      return faq === null ? null : <FaqModal faq={faq} onClose={noop} />
    },
  },
} satisfies Cards
