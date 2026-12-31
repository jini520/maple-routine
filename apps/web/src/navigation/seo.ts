/**
 * 검색엔진과 공유 미리보기가 읽는 페이지 정보. 대표 주소는 `www` 없는 주소이고, `www` 는 앱 박스 nginx 가 같은 경로의 이 주소로 넘긴다.
 */
import type { Metadata } from 'next'

import { APP_STORE_URL, PLAY_STORE_URL } from '@maple-routine/core/constants/links'
import { TOOL_CARDS, type ToolCardId } from '@maple-routine/core/constants/tool-cards'

import { NEXON_RETURN_PATH, requiresSignIn } from './access'

/** 웹의 대표 주소 */
export const SITE_ORIGIN = 'https://mapleroutine.store'

/** 제목 뒤와 공유 미리보기에 붙는 사이트 이름 */
export const SITE_NAME = '메이플 루틴'

/**
 * 검색에 내보내는 페이지. 로그인 없이 여는 페이지 가운데 공지 · 개발 노트 · 자주 묻는 질문(`post-paths.ts`) 밖의 전부이고, 사이트맵이 이 차례로
 * 적는다. 그 세 페이지는 사이트맵이 빌드할 때 받은 글마다의 주소를 더한다
 */
export const INDEXED_PATHS = [
  '/',
  '/utility',
  '/utility/maspi',
  '/utility/item-split',
  '/utility/boss-profit-calculator',
  '/settings',
] as const

/** 모든 페이지가 같이 쓰는 공유 미리보기 칸. 그림은 안내 사이트 문서 페이지도 쓴다 */
export const SHARED_OPEN_GRAPH = {
  type: 'website',
  siteName: SITE_NAME,
  locale: 'ko_KR',
  images: [{ url: '/og.png', width: 1200, height: 630, alt: '메이플루틴 앱 화면' }],
} satisfies NonNullable<Metadata['openGraph']>

/** 루트 속성의 소유 확인 값. 루트가 안내 사이트였을 때 첫 화면에 두었던 값이다 */
export const SEARCH_VERIFICATION = {
  google: 'q3LGuCS3zHBpgjDmb4SMeeBx9WNuC_oaBp8iRDzkDU4',
  other: { 'naver-site-verification': '85d3bd631bef4497e95839cd12d23e89b1cd7c79' },
} as const

/** 홈의 검색 결과 제목 · 설명과 공유 미리보기 문구. 안내 사이트 첫 화면에 쓰던 문구다 */
const HOME_TEXT = {
  title: '메이플루틴 - 메이플스토리 스케줄러 & 보스 수익 · 지출 자동 기록',
  description:
    '메이플스토리 OPEN API 로 보스 처치와 스타포스 · 큐브 기록을 불러와 결정석 수입과 강화 지출을 자동으로 기록하는 앱. 파티 분배 계산, 파티 스케줄, 사냥 수입, 공지 · 썬데이 메이플 알림까지.',
  shareTitle: '메이플루틴 - 메이플스토리 수입 · 지출 자동 기록',
  shareDescription: '보스 결정석 수입과 스타포스 · 큐브 지출을 자동으로 기록하고, 파티 분배까지 계산해요.',
} as const

/** App Store 의 앱 id. 아이폰 Safari 가 이 값으로 위쪽에 App Store 배너를 띄운다 */
const APP_STORE_ID = '6797579391'

/** 검색에서 뺄 주소인가. 로그인해야 쓰는 페이지는 비로그인으로 열면 홈으로 보내져 읽을 본문이 없고, 넥슨 로그인에서 돌아오는 주소는 길목이다 */
export function excludedFromSearch(path: string): boolean {
  return requiresSignIn(path) || path === NEXON_RETURN_PATH
}

/** 유틸리티 카드의 설명 두 줄을 한 문장으로 이은 것. 도구 페이지의 검색 결과 설명이다 */
export function toolDescription(id: ToolCardId): string {
  return TOOL_CARDS[id].description.join(' ')
}

/**
 * 페이지 정보. 대표 주소와 공유 미리보기를 달고, 검색에서 뺄 페이지는 `noindex` 다.
 *
 * @param path 페이지 주소
 * @param title 제목. 레이아웃이 뒤에 사이트 이름을 붙인다
 * @param description 검색 결과와 공유 미리보기의 설명
 * @param canonical 대표 주소. 다른 주소의 글을 그대로 펴는 페이지(공지 · 개발 노트 · 자주 묻는 질문의 목록 주소)가 그 글의 주소를 준다
 * @example export const metadata: Metadata = pageMetadata('/utility/maspi', menuTitle('/utility/maspi'), toolDescription('maspi'))
 * @example pageMetadata(NOTICE_LIST_PATH, 'NOTICE', undefined, noticePath(latest.id))
 */
export function pageMetadata(path: string, title: string | null, description?: string, canonical = path): Metadata {
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { ...SHARED_OPEN_GRAPH, url: canonical, title: title === null ? SITE_NAME : `${title} · ${SITE_NAME}`, description },
    ...(excludedFromSearch(path) ? { robots: { index: false, follow: false } } : {}),
  }
}

/** 홈의 페이지 정보. 제목에 사이트 이름을 붙이지 않고 App Store 배너를 단다 */
export function homeMetadata(): Metadata {
  const base = pageMetadata('/', null, HOME_TEXT.description)
  return {
    ...base,
    title: { absolute: HOME_TEXT.title },
    openGraph: { ...base.openGraph, title: HOME_TEXT.shareTitle, description: HOME_TEXT.shareDescription },
    itunes: { appId: APP_STORE_ID },
  }
}

/** 홈에 굽는 앱 소개(구조화 데이터). 분류와 가격은 App Store 등록 정보의 값이고, 평점은 스토어에서 계속 바뀌어 넣지 않는다 */
export const HOME_STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: SITE_NAME,
      alternateName: '메이플루틴',
      inLanguage: 'ko-KR',
    },
    {
      '@type': 'MobileApplication',
      '@id': `${SITE_ORIGIN}/#app`,
      name: '메이플루틴',
      alternateName: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
      description:
        '메이플스토리 OPEN API 로 보스 처치와 강화 기록을 불러와 결정석 수입과 강화 지출을 자동으로 기록하는 메이플스토리 스케줄러 · 가계부 앱',
      operatingSystem: 'iOS, Android',
      applicationCategory: 'UtilitiesApplication',
      inLanguage: 'ko',
      image: `${SITE_ORIGIN}/icon.png`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
      sameAs: [APP_STORE_URL, PLAY_STORE_URL],
    },
  ],
} as const
