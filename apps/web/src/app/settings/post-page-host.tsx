'use client'

import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import { faqSheetOf, type FaqSheetKey } from '@maple-routine/core/lib/faq/faqs'
import { useMemo, type ComponentProps } from 'react'

import { PostPageBody } from '../../components/templates/PostPageBody'

/**
 * 공지 · 개발 노트 · 자주 묻는 질문 페이지의 배선. 제목 줄의 물음표는 앱의 같은 화면의 FAQ 묶음이고, 사이트를 연 뒤 받은 FAQ 표에서 읽는다.
 * `faqKey` 가 `null` 이면 물음표가 없다. 자주 묻는 질문 페이지가 그렇다.
 *
 * @example <PostPageHost faqKey="settings-notices" title="NOTICE" … />
 */
export function PostPageHost({ faqKey, ...body }: Omit<ComponentProps<typeof PostPageBody>, 'faq'> & { readonly faqKey: FaqSheetKey | null }) {
  const table = useGameTable('faqs')
  const faq = useMemo(() => (faqKey === null ? null : faqSheetOf(table, faqKey)), [table, faqKey])
  return <PostPageBody faq={faq} {...body} />
}
