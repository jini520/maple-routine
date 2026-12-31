/**
 * 공지 · 자주 묻는 질문 페이지에 굽는 글. 빌드 앞에서 `scripts/fetch-posts.mjs` 가 서버에서 받아 적은 `.posts/posts.json` 을 읽는다. 레이아웃 ·
 * 페이지 · 사이트맵이 함께 읽는다.
 *
 * 파일이 없거나 계약을 어긴 값이 있으면 빈 목록이 아니라 오류로 빌드를 멈춘다. `pnpm deploy:web` 은 `--delete` 로 올려서, 글 없이 구운
 * 웹을 올리면 운영의 글 페이지가 지워지기 때문이다.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { parseFaqs } from '@maple-routine/core/lib/faq/faqs'
import { parseNotice } from '@maple-routine/core/server/notices'
import type { Notice } from '@maple-routine/core/types/notice'

import { faqPostsOf, type FaqPost } from './faq-posts'

/** 받아 둔 글 */
export interface Posts {
  /** 최근 앱 공지. 최근순이다 */
  readonly notices: readonly Notice[]
  readonly faqs: readonly FaqPost[]
}

/** `fetch-posts.mjs` 가 적은 값을 core 의 계약으로 읽은 글. 어긴 공지나 표가 있으면 던진다 */
export function postsOf(raw: unknown): Posts {
  const { notices, faqs } = (raw ?? {}) as { notices?: unknown; faqs?: unknown }
  if (!Array.isArray(notices)) throw new Error('받아 둔 공지가 없습니다')
  const parsed = notices.map((value) => {
    const notice = parseNotice(value)
    if (notice === null) throw new Error('받아 둔 공지가 계약을 어겼습니다')
    return notice
  })
  const table = parseFaqs(faqs)
  if (table === null) throw new Error('받아 둔 자주 묻는 질문 표가 계약을 어겼습니다')
  return { notices: parsed, faqs: faqPostsOf(table) }
}

let pending: Promise<Posts> | null = null

/** 받아 둔 글. 한 프로세스에서 파일을 한 번만 읽는다 */
function posts(): Promise<Posts> {
  pending ??= readFile(join(process.cwd(), '.posts', 'posts.json'), 'utf8').then(
    (text) => postsOf(JSON.parse(text)),
    () => {
      throw new Error('받아 둔 글이 없습니다. apps/web 에서 node scripts/fetch-posts.mjs 를 먼저 돌린다')
    },
  )
  return pending
}

/** @example const notices = await noticePosts() */
export async function noticePosts(): Promise<readonly Notice[]> {
  return (await posts()).notices
}

/** @example const sheets = await faqPosts() */
export async function faqPosts(): Promise<readonly FaqPost[]> {
  return (await posts()).faqs
}
