// 웹 설정. 행이 부르는 일(로그아웃 · 데이터 삭제 · 스케줄 관리 방법 바꾸기)은 앱과 같은 core 가 하고 그쪽 시험이 본다. 여기서는 웹이
// 정한 것을 본다. 로그인 전 더보기의 톱니, 읽기 전의 캐릭터 수 배지, 창의 `적용` 이 바뀐 것이 없을 때 꺼지는지, 테마 칸의 그림 색,
// 데이터 삭제 창의 처음 상태다.
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { LOADING_FEED } from '../../../features/notices/notice-feed'
import { AppSettingsBody } from '../../templates/AppSettingsBody'
import { MoreBody } from '../../templates/MoreBody'
import { ClearDataModal } from '../AccountConfirms'
import { ThemeModal } from '../ThemeModal'
import { TrackingModeModal } from '../TrackingModeModal'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

/** 글자 `label` 이 든 단추 하나의 여는 태그 */
function buttonTagWith(markup: string, label: string): string {
  const end = markup.indexOf(label)
  if (end < 0) throw new Error(`${label} 이 없다`)
  const start = markup.lastIndexOf('<button', end)
  return markup.slice(start, markup.indexOf('>', start) + 1)
}

function settings(characterCount: number | null): string {
  return html(
    <AppSettingsBody
      faq={null}
      characterCount={characterCount}
      trackingLabel="자동"
      themeLabel="라이트"
      version="0.1.0"
      onOpenTrackingMode={noop}
      onOpenTheme={noop}
      onOpenAbout={noop}
    />,
  )
}

describe('더보기의 톱니', () => {
  // 설정은 로그인해야 여는 주소다. 링크로 두면 비로그인 홈으로 쫓겨난 뒤에야 로그인 창이 뜬다.
  it('로그인 전에는 설정으로 가는 링크가 아니라 로그인 창을 여는 단추다', () => {
    const markup = html(
      <MoreBody
        faq={null}
        feed={LOADING_FEED}
        onOpenDetail={noop}
        onOpenList={noop}
        onOpenReleaseNotes={noop}
        onOpenContact={noop}
        onSignInForSettings={noop}
      />,
    )

    expect(markup).not.toContain('href="/settings/app"')
    expect(buttonTagWith(markup, 'lucide-settings')).toContain('aria-label="설정"')
  })
})

describe('설정', () => {
  // 읽기 전의 0개는 캐릭터가 없다는 말로 읽힌다.
  it('추적 캐릭터 수를 읽기 전에는 캐릭터 관리에 배지가 없다', () => {
    expect(settings(null)).not.toMatch(/\d+개/)
    expect(settings(6)).toContain('6개')
  })

  it('제목 줄의 ← 는 더보기로 간다', () => {
    expect(settings(6)).toMatch(/<a [^>]*href="\/settings"[^>]*aria-label="뒤로"|<a [^>]*aria-label="뒤로"[^>]*href="\/settings"/)
  })
})

describe('테마 창', () => {
  it('고른 테마와 오버 프레임이 지금과 같으면 적용이 꺼진다', () => {
    const markup = html(<ThemeModal current="dark" overFrame onApply={noop} onClose={noop} />)

    expect(buttonTagWith(markup, '적용')).toContain('disabled=""')
  })

  // 칸의 그림이 지금 문서 색을 따르면 다크에서 라이트 칸도 어둡게 그려진다.
  it('칸의 그림은 지금 테마와 상관없이 그 테마의 색이다', () => {
    const markup = html(<ThemeModal current="dark" overFrame onApply={noop} onClose={noop} />)
    const light = markup.slice(markup.indexOf('aria-label="라이트"'), markup.indexOf('aria-label="다크"'))
    const dark = markup.slice(markup.indexOf('aria-label="다크"'))

    expect(light).toContain('bg-theme-preview-light-bg')
    expect(light).not.toContain('theme-preview-dark')
    expect(dark).toContain('bg-theme-preview-dark-bg')
    expect(dark).not.toContain('theme-preview-light')
  })
})

describe('스케줄 관리 방법 창', () => {
  it('지금 방법을 고른 채 열리고 적용이 꺼져 있다', () => {
    const markup = html(<TrackingModeModal mode="manual" onApply={async () => {}} onClose={noop} />)

    const checked = markup.slice(markup.indexOf('aria-checked="true"'))

    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1)
    expect(checked.slice(0, checked.indexOf('</button>'))).toContain('수동')
    expect(buttonTagWith(markup, '적용')).toContain('disabled=""')
  })
})

describe('데이터 삭제 창', () => {
  // 열고 바로 누른 한 번에 아무것도 지워지지 않아야 한다. 지우는 것은 되살릴 수 없다.
  it('아무것도 고르지 않은 채 열리고 고르기 전에는 삭제가 꺼진다', () => {
    const markup = html(<ClearDataModal counts={null} busy={false} onConfirm={noop} onClose={noop} />)

    expect(markup.match(/role="checkbox"/g)).toHaveLength(5)
    expect(markup).not.toContain('aria-checked="true"')
    expect(buttonTagWith(markup, '삭제</')).toContain('disabled=""')
  })
})
