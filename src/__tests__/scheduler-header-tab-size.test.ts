// 스케줄러 그룹의 머리 탭 크기 가드.
//
// 보스 스케줄러와 컨텐츠 스케줄러는 스케줄러 그룹의 하위 탭이라 바로 오가고, 컨텐츠 관리는 컨텐츠 스케줄러에서 연다. 세 화면의
// 머리 탭 크기가 다르면 오갈 때마다 탭이 커졌다 작아진다. 크기는 화면마다 `size` 로 따로 적혀 있어서, 한 화면만 바꾸고
// 나머지를 두고 가도 아무 테스트도 안 깨진다. 그래서 소스에서 머리(`trailing`) 탭의 크기를 읽어 견준다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const APP = join(__dirname, '..', 'app')

const SCREENS = [
  join(APP, 'boss-scheduler', 'BossScreen.tsx'),
  join(APP, 'content-scheduler', 'ContentScreen.tsx'),
  join(APP, 'content-scheduler', 'ContentManageScreen.tsx'),
]

/** 머리 `trailing` 안 첫 `Segment` 의 크기. 없으면 `null` */
function headerTabSize(source: string): string | null {
  const start = source.indexOf('trailing={')
  if (start < 0) return null
  return /<Segment\b[^>]*?\bsize="(\w+)"/.exec(source.slice(start))?.[1] ?? null
}

describe('스케줄러 그룹의 머리 탭 크기', () => {
  const found = SCREENS.map((path) => ({
    name: path.slice(APP.length + 1),
    size: headerTabSize(readFileSync(path, 'utf8')),
  }))

  it.each(found)('$name 은 머리에 크기를 적은 탭이 있다', ({ size }) => {
    expect(size).not.toBeNull()
  })

  it('세 화면이 같은 크기다', () => {
    expect(new Set(found.map((one) => one.size)).size).toBe(1)
  })
})
