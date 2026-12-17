import type { NoticeBlock } from '@maple-routine/core/types/notice'

import { groupNoticeBlocks } from '../../features/notices/notice-detail'
import { isWebLink } from '../../features/notices/notice-open'

/**
 * 앱 공지 상세의 본문. 소제목 · 글 · 그림 · 링크 · 표를 위에서 아래로 쌓는다.
 *
 * 그림은 창 안 폭의 절반(332)으로 두 장씩 나란히 놓고, 넓은 표는 표만 가로로 밀린다. 링크와 그림은 웹 주소일 때만 그린다.
 * 서버가 준 주소를 그대로 넣기 때문이다.
 *
 * @example <NoticeBlocks blocks={notice.blocks} />
 */
export function NoticeBlocks({ blocks }: { readonly blocks: readonly NoticeBlock[] }) {
  return (
    <div className="flex flex-col gap-3">
      {groupNoticeBlocks(blocks).map((row, index) => {
        const key = `${row.kind}-${index}`
        if (row.kind === 'images') {
          return (
            <div key={key} className="flex items-start gap-3">
              {row.srcs.filter(isWebLink).map((src, srcIndex) => (
                // 운영자가 올린 그림이라 빌드 때 줄일 수 없다. 같은 그림이 한 줄에 두 번 올 수 있어 자리를 열쇠에 섞는다.
                <img key={`${srcIndex}-${src}`} src={src} alt="" className="h-auto w-[332px] rounded-[10px] object-contain" loading="lazy" />
              ))}
            </div>
          )
        }
        return <Block key={key} block={row.block} />
      })}
    </div>
  )
}

function Block({ block }: { readonly block: Exclude<NoticeBlock, { type: 'image' }> }) {
  switch (block.type) {
    case 'heading':
      return <h3 className="text-base font-bold text-text">{block.text}</h3>
    case 'text':
      return <p className="text-sm whitespace-pre-line text-text">{block.text}</p>
    case 'link':
      return isWebLink(block.href) ? (
        <a
          href={block.href}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start text-sm font-semibold text-accent-ink underline underline-offset-2"
        >
          {block.text}
        </a>
      ) : (
        <p className="text-sm text-text">{block.text}</p>
      )
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="text-xs text-text">
            <tbody>
              {block.rows.map((row, rowIndex) => (
                // 표 줄에는 id 가 없고, 같은 글의 줄이 거듭 나올 수 있어 자리로 가른다.
                <tr key={rowIndex} className="odd:bg-field">
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-2.5 py-1.5 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}
