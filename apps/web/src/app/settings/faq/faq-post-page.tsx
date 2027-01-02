import { FaqItems } from '../../../components/molecules/FaqItems'
import type { FaqPost } from '../../../features/posts/faq-posts'
import { FAQ_LIST_PATH, faqPath } from '../../../navigation/post-paths'
import { PostPageHost } from '../post-page-host'

/**
 * 자주 묻는 질문 페이지. 문항이 있는 묶음의 목록과 `sheet` 한 묶음의 질문과 답이다. 질문과 답은 FAQ 창과 같은 부품이다. 이 페이지 자체가
 * 자주 묻는 질문이라 제목 줄에 물음표가 없다.
 *
 * @example <FaqPostPage sheets={sheets} sheet={sheets[0]} mode="list" />
 */
export function FaqPostPage({ sheets, sheet, mode }: { readonly sheets: readonly FaqPost[]; readonly sheet: FaqPost; readonly mode: 'list' | 'post' }) {
  return (
    <PostPageHost
      title="자주 묻는 질문"
      faqKey={null}
      listHref={FAQ_LIST_PATH}
      rows={sheets.map(({ key, title }) => ({ href: faqPath(key), title }))}
      selectedHref={faqPath(sheet.key)}
      mode={mode}
      postTitle={sheet.title}
    >
      <FaqItems items={sheet.items} />
    </PostPageHost>
  )
}
