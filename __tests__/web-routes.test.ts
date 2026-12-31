// 웹 페이지 주소 검사
//
// 검사는 셋이다.
//
//   1. 웹 페이지(`apps/web/src/app/**/page.tsx`)의 주소는 앱 경로 표(`ROUTE_TABLE`)에 있는 `path` 다. 같은 화면을 앱과 웹이 같은 이름으로 부르게 한다
//   2. 웹 메뉴(`WEB_MENU`)가 가리키는 주소마다 페이지가 있다
//   3. 루트에 남겨 둔 주소와 겹치지 않는다. 이미 나간 바이너리와 스토어 등록정보가 그 주소를 부른다
//   4. 검색에 내보내는 주소(사이트맵)는 로그인 없이 여는 페이지 전부다
//   5. 사용 로그는 웹 페이지를 앱 경로 표의 같은 주소에 있는 라우트 이름으로 적는다. 관리 화면이 같은 화면을 앱과 한 줄로 센다
//   6. 화면 종류는 모든 페이지에 적혀 있고, 앱 경로 표의 같은 주소와 같다. 빠진 페이지는 종류가 없어 서버에서 받는 때의 규칙에서 빠진다
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { ROUTE_TABLE } from '../apps/mobile/src/navigation/routes'
import { WEB_MENU } from '../apps/web/src/navigation/menu'
import { SCREEN_KINDS, screenKindOfPath } from '../apps/web/src/navigation/screen-kinds'
import { USAGE_SCREENS } from '../apps/web/src/navigation/usage-screens'
import { POST_LIST_PATHS, POST_ROUTES } from '../apps/web/src/navigation/post-paths'
import { INDEXED_PATHS, excludedFromSearch } from '../apps/web/src/navigation/seo'
import type { ScreenKind } from '../packages/core/features/screen-kind/kind'

const APP_DIR = join(__dirname, '..', 'apps', 'web', 'src', 'app')

/**
 * 앱 경로 표에 없어도 되는 웹 주소와 그 화면 종류. `/` 는 웹의 비로그인 홈이고, 넥슨 로그인에서 돌아오는 주소는 웹에만 있다. 공지 · 개발
 * 노트 · FAQ 의 글 주소와 FAQ 목록은 웹만 글마다 HTML 을 굽는 주소이고, 더보기와 같이 읽기만 하는 페이지다
 */
const WEB_ONLY = new Map<string, ScreenKind>([
  ['/', 'entry'],
  ['/auth/nexon', 'entry'],
  ['/settings/faq', 'other'],
  ...POST_ROUTES.map((route): [string, ScreenKind] => [route, 'other']),
])

/** 앱 박스 nginx 가 웹보다 먼저 받는 주소와, 웹에 없으면 안내 사이트 폴더에서 내는 주소. 서버 API · 그림 · OTA 파일과 안내 사이트다 */
const RESERVED = ['/v1', '/assets', '/ota/files', '/privacy', '/support', '/api-key', '/app-ads.txt', '/images']

/** App Router 의 페이지 주소. `(묶음)` 폴더는 주소에 들지 않고 `_` 로 시작하는 폴더는 페이지가 아니다 */
function pagePaths(dir: string, segments: string[] = []): string[] {
  const own = existsSync(join(dir, 'page.tsx')) ? [`/${segments.join('/')}`] : []
  const nested = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_') && entry.name !== '__tests__')
    .flatMap((entry) => {
      const grouped = entry.name.startsWith('(') && entry.name.endsWith(')')
      return pagePaths(join(dir, entry.name), grouped ? segments : [...segments, entry.name])
    })
  return [...own, ...nested]
}

const pages = pagePaths(APP_DIR)
const menuPaths = WEB_MENU.flatMap((group) => [group.path, ...group.subs.map((sub) => sub.path)])

describe('웹 페이지 주소', () => {
  it('페이지를 실제로 찾았다', () => {
    expect(pages).toContain('/')
    expect(pages.length).toBeGreaterThan(5)
  })

  it('웹에만 있는 주소 밖의 페이지는 앱 경로 표의 path 를 쓴다', () => {
    const appPaths = new Set(ROUTE_TABLE.map((row) => row.path))
    expect(pages.filter((path) => !WEB_ONLY.has(path) && !appPaths.has(path))).toEqual([])
  })

  it('메뉴가 가리키는 주소마다 페이지가 있다', () => {
    expect(menuPaths.filter((path) => !pages.includes(path))).toEqual([])
  })

  it('루트에 남겨 둔 주소를 쓰지 않는다', () => {
    const taken = pages.filter((path) => RESERVED.some((reserved) => path === reserved || path.startsWith(`${reserved}/`)))
    expect(taken).toEqual([])
  })

  it('검색에 내보내는 주소는 로그인 없이 여는 페이지 전부다', () => {
    const open = pages.filter((path) => !excludedFromSearch(path))
    expect([...INDEXED_PATHS, ...POST_LIST_PATHS, ...POST_ROUTES].sort()).toEqual(open.sort())
    expect(open).not.toContain('/today')
    expect(open).not.toContain('/auth/nexon')
  })

  it('사용 로그 화면 이름은 웹에만 있는 주소 밖의 모든 페이지에 있고, 앱 경로 표의 같은 주소의 라우트 이름이다', () => {
    const appRoutes = new Map(ROUTE_TABLE.map((row) => [row.path, row.target.route]))
    const expected = pages.filter((path) => !WEB_ONLY.has(path)).map((path) => [path, appRoutes.get(path)])
    expect([...USAGE_SCREENS].sort()).toEqual(expected.sort())
  })

  it('화면 종류는 모든 페이지에 있고, 앱 경로 표의 같은 주소의 종류다. 웹에만 있는 주소는 위 표의 종류다', () => {
    const appKinds = new Map(ROUTE_TABLE.map((row) => [row.path, row.screenKind]))
    const expected = pages.map((path) => [path, WEB_ONLY.get(path) ?? appKinds.get(path)])
    expect([...SCREEN_KINDS].sort()).toEqual(expected.sort())
  })

  // 정적으로 구운 페이지는 주소 끝에 `/` 가 붙어 열리기도 한다.
  it('주소 끝의 `/` 는 떼고 찾고, 페이지가 없는 주소는 종류가 없다', () => {
    expect([screenKindOfPath('/content/'), screenKindOfPath('/'), screenKindOfPath('/no-such-page')]).toEqual(['record', 'entry', null])
  })

  it('글 주소는 글마다의 주소도 그 페이지의 종류다', () => {
    expect(['/settings/notices/notice-1', '/settings/release-notes/1.1.0/', '/settings/faq/today'].map(screenKindOfPath)).toEqual(['other', 'other', 'other'])
  })
})
