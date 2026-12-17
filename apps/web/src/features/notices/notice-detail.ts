/**
 * 앱 공지 상세 창이 그릴 본문을 고르는 순수 함수.
 *
 * 창은 목록에서 받은 공지로 먼저 열리고, 본문 블록은 그 뒤에 따로 받는다. 받는 동안과 받지 못했을 때도 목록의 평문(`body`)이
 * 있으면 그것을 그려 빈 창을 보이지 않는다.
 */
import type { NoticeBlock, NoticeLookup } from '@maple-routine/core/types/notice'

/** 상세 조회의 진행. 받기 전이면 `loading` */
export type DetailLookup = { readonly status: 'loading' } | NoticeLookup

export type DetailBody =
  | { readonly kind: 'blocks'; readonly blocks: readonly NoticeBlock[] }
  | { readonly kind: 'text'; readonly text: string }
  /** 그릴 본문이 없을 때의 안내 */
  | { readonly kind: 'message'; readonly text: string }

/**
 * @param body 목록에서 받은 평문
 * @example detailBody(notice.body, lookup)
 */
export function detailBody(body: string, lookup: DetailLookup): DetailBody {
  if (lookup.status === 'missing') return { kind: 'message', text: '공지를 찾을 수 없습니다' }
  if (lookup.status === 'found') {
    const { blocks } = lookup.notice
    if (blocks !== undefined && blocks.length > 0) return { kind: 'blocks', blocks }
    if (lookup.notice.body !== '') return { kind: 'text', text: lookup.notice.body }
  }
  if (body !== '') return { kind: 'text', text: body }
  return { kind: 'message', text: lookup.status === 'failed' ? '본문을 받지 못했습니다' : '본문을 받는 중이에요' }
}

/** 상세 본문의 한 줄. 이어진 그림은 두 장씩 한 줄에 놓는다 */
export type BlockRow =
  | { readonly kind: 'block'; readonly block: Exclude<NoticeBlock, { type: 'image' }> }
  | { readonly kind: 'images'; readonly srcs: readonly string[] }

/**
 * 본문 블록을 그릴 줄로 묶는다. 이어진 그림은 두 장씩 한 줄이고, 홀수면 마지막 줄에 한 장이다.
 *
 * 운영자 공지의 그림은 대개 앱 화면 캡처라 창 폭을 다 채우면 한 장이 화면보다 커진다. 그래서 창 폭의 절반으로 나란히 놓는다.
 */
export function groupNoticeBlocks(blocks: readonly NoticeBlock[]): BlockRow[] {
  const rows: BlockRow[] = []
  for (const block of blocks) {
    if (block.type !== 'image') {
      rows.push({ kind: 'block', block })
      continue
    }
    const last = rows.at(-1)
    if (last?.kind === 'images' && last.srcs.length < 2) {
      rows[rows.length - 1] = { kind: 'images', srcs: [...last.srcs, block.src] }
    } else {
      rows.push({ kind: 'images', srcs: [block.src] })
    }
  }
  return rows
}
