// 웹 설정. 행이 부르는 일(로그아웃 · 데이터 삭제 · 스케줄 관리 방법 바꾸기 · 캐릭터 저장)은 앱과 같은 core 가 하고 그쪽 시험이 본다.
// 여기서는 웹이 정한 것을 본다. 로그인 전 더보기의 톱니, 읽기 전의 캐릭터 수, 창의 `적용` · `저장` 이 바뀐 것이 없을 때 꺼지는지,
// 테마 칸의 그림 색, 데이터 삭제 창의 처음 상태, 캐릭터 관리 창의 두 열, MVP 등급 묻는 창의 처음 화면, MVP 등급 창의 읽기 상태와
// 이력 타임라인, 기록 시작일의 카드와 두 창이다.
import type { DataStartChoiceRange } from '@maple-routine/core/features/cashbook/range'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import type { MvpAsk } from '@maple-routine/core/features/mvp-grade/ask'
import type { MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { LOADING_FEED } from '../../../features/notices/notice-feed'
import { AppSettingsBody } from '../../templates/AppSettingsBody'
import { MoreBody } from '../../templates/MoreBody'
import { ClearDataModal } from '../AccountConfirms'
import { DataStartAskModal, DataStartSettingsModal } from '../DataStartDateModals'
import { CharacterManageModal } from '../CharacterManageModal'
import { MvpAskModal } from '../MvpAskModal'
import { MvpGradeEditModal, MvpGradeHistoryModal, MvpGradeListModal } from '../MvpGradeSettingsModals'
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
      dataStartLabel="2025년 2월 27일 (목)"
      onOpenDataStart={noop}
      onOpenAccounts={noop}
      onOpenCharacters={noop}
      onOpenBosses={noop}
      onOpenTrackingMode={noop}
      onOpenTheme={noop}
      onOpenMvpGrade={noop}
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
        releaseNotes={[]}
        contactDeviceLine="웹"
        onOpenDetail={noop}
        onOpenList={noop}
        onOpenReleaseNotes={noop}
        onSignInForSettings={noop}
      />,
    )

    expect(markup).not.toContain('href="/settings/app"')
    expect(buttonTagWith(markup, 'lucide-settings')).toContain('aria-label="설정"')
  })
})

describe('설정', () => {
  // 읽기 전의 0개는 캐릭터가 없다는 말로 읽힌다.
  it('추적 캐릭터 수를 읽기 전에는 캐릭터 관리에 값이 없다', () => {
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

describe('기록 시작일', () => {
  it('앱 데이터 묶음의 첫 카드가 지금 시작일을 연도와 함께 보인다', () => {
    const markup = settings(6)
    const row = markup.indexOf('기록 시작일')

    expect(row).toBeGreaterThan(markup.indexOf('앱 데이터'))
    expect(row).toBeLessThan(markup.indexOf('앱 정보 및 계정'))
    expect(markup.slice(row)).toContain('2025년 2월 27일 (목)')
  })

  // 고른 날이 지금 시작일과 같으면 바꿀 것이 없다. 스케줄 관리 방법 창과 같다.
  it('설정 창은 늦추면 숨긴다고 알리고, 고른 날이 지금 시작일이면 적용이 꺼진다', () => {
    const range = { min: '2025-02-27', max: '2026-09-17' }
    const markup = html(
      <DataStartSettingsModal
        current="2026-09-03"
        selected="2026-09-03"
        range={range}
        onAskRange={async () => true}
        onSelect={noop}
        onApply={async () => {}}
        onClose={noop}
      />,
    )

    expect(markup).toContain('날짜를 늦추면 그 앞에 불러온 기록을 숨겨요. 지우지 않아서 다시 앞당기면 보여요.')
    expect(markup).toContain('2026년 9월 3일 (목)')
    expect(buttonTagWith(markup, '적용')).toContain('disabled=""')
  })

  it('업데이트 뒤 창은 온보딩과 같은 제목 · 설명에 확인 하나다', () => {
    const ask = (range: DataStartChoiceRange | null, failed: boolean) =>
      html(
        <DataStartAskModal
          selected="2025-02-27"
          range={range}
          failed={failed}
          onAskRange={async () => true}
          onSelect={noop}
          busy={false}
          onConfirm={noop}
        />,
      )
    const markup = ask({ min: '2025-02-27', max: '2026-09-17' }, false)

    expect(markup).toContain('기록을 시작할 날짜를 골라 주세요')
    expect(markup).toContain('보스 처치 기록은 최근 2주 치만 불러올 수 있어요.')
    expect(markup).toContain('>확인<')
    expect(markup).not.toContain('취소')
    // 고를 수 있는 날을 읽는 동안에는 꺼지고, 받지 못했으면 기본값으로 넘어갈 수 있다.
    expect(buttonTagWith(ask(null, false), '확인')).toContain('disabled=""')
    expect(buttonTagWith(ask(null, true), '확인')).not.toContain('disabled=""')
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

/** 고른 캐릭터 하나 · 후보 없는 메이플 ID 하나의 캐릭터 관리 */
function manageOf(overrides: Partial<CharacterManageController> = {}): CharacterManageController {
  return {
    accounts: [],
    accountGroups: {},
    inactiveMapleIds: new Set(),
    deactivatedBySave: [],
    portraitByAccountId: {},
    selectedAccountId: null,
    isAccountsLoading: true,
    accountsError: null,
    accountsCredentialType: 'key',
    selectedOcids: ['ocid-a'],
    selectedViews: [{ ocid: 'ocid-a', name: '아델', level: 298, jobClass: '아델', worldKey: null, imageUrl: null, unavailable: false }],
    representativeOcid: 'ocid-a',
    candidates: [],
    selectableCount: 0,
    isRosterLoading: false,
    rosterError: null,
    isDirty: false,
    selectAccount: noop,
    addCharacter: noop,
    replaceSelection: noop,
    removeCharacter: noop,
    moveCharacter: noop,
    setRepresentative: noop,
    retryAccounts: noop,
    retryRoster: noop,
    ...overrides,
  }
}

const FAQ: FaqSheetContent = { title: '캐릭터 관리', items: [{ question: '어떤 캐릭터를 골라야 하나요?', answer: [{ kind: 'paragraph', text: '관리할 캐릭터를 고른다.' }] }] }

describe('캐릭터 관리 창', () => {
  // 온보딩 캐릭터 설정과 같은 일을 하는 창이라 같은 두 열이어야 한다. 다르면 어느 쪽이 맞는지 헷갈린다.
  it('온보딩과 같은 두 열이고 제목 옆에 FAQ 물음표가 선다', () => {
    const markup = html(<CharacterManageModal manage={manageOf()} faq={FAQ} onSave={noop} onClose={noop} />)

    expect(markup).toContain('w-[720px]')
    expect(markup).toContain('aria-label="선택된 캐릭터"')
    expect(markup).toContain('aria-label="자주 묻는 질문"')
  })

  it('바꾼 것이 없거나 고른 캐릭터가 없으면 저장이 꺼진다', () => {
    const save = (manage: CharacterManageController) =>
      buttonTagWith(html(<CharacterManageModal manage={manage} faq={null} onSave={noop} onClose={noop} />), '저장</')

    expect(save(manageOf())).toContain('disabled=""')
    expect(save(manageOf({ isDirty: true, selectedOcids: [], selectedViews: [] }))).toContain('disabled=""')
    expect(save(manageOf({ isDirty: true }))).not.toContain('disabled=""')
  })
})

describe('MVP 등급 묻는 창', () => {
  const accounts: MvpAskAccount[] = [{ accountId: 'id-1', summary: null, portraitUrl: null, currentGrade: 'gold' }]
  const askWindow = (ask: MvpAsk) =>
    html(<MvpAskModal ask={ask} accounts={accounts} weeklyOff={false} today="2026-12-03" busy={false} onDone={noop} />)

  // 답을 받아야 끝나는 흐름이다. 닫으면 등급이 정해지지 않은 채 같은 물음이 다음에 다시 선다.
  it('X 가 없는 480 창이다', () => {
    const markup = askWindow({ kind: 'newId', accountIds: ['id-1'], bulk: false })

    expect(markup).toContain('w-[480px]')
    expect(markup).not.toContain('aria-label="닫기"')
  })

  // 480 창에 카드 둘을 나란히 두거나 등급 칸 옆에 혜택을 두면 칸이 좁아 글이 잘린다.
  it('확인 카드는 한 열로 쌓고, 고르기 카드는 등급 칸이 카드 폭을 채운다', () => {
    expect(askWindow({ kind: 'weekly', accountIds: ['id-1'] })).not.toContain('grid-cols-2')
    expect(askWindow({ kind: 'select', accountIds: ['id-1'], bulk: false })).not.toContain('w-[332px]')
  })

  it('주간 확인은 확인 화면부터, 처음 고르는 흐름은 고르기 화면부터 선다', () => {
    const weekly = askWindow({ kind: 'weekly', accountIds: ['id-1'] })
    const select = askWindow({ kind: 'select', accountIds: ['id-1'], bulk: false })

    expect(weekly).toContain('이번 주 MVP 등급이 맞나요?')
    expect(weekly).not.toContain('role="radiogroup"')
    expect(buttonTagWith(weekly, '수정</')).not.toContain('disabled=""')
    expect(select).toContain('role="radiogroup"')
    expect(select).toContain('다음</')
  })

  it('새 메이플 ID 는 방금 등록한 ID 를 묻는 말로 묻는다', () => {
    expect(askWindow({ kind: 'newId', accountIds: ['id-1'], bulk: false })).toContain('새 메이플 ID의 MVP 등급을 알려주세요')
    expect(askWindow({ kind: 'select', accountIds: ['id-1'], bulk: false })).not.toContain('새 메이플 ID')
  })

  // 주간 확인은 바꾼 ID 만 시작일을 받는다. 바꾸지 않은 ID 에 시작일이 서면 그날부터 이력이 새로 생긴 것처럼 읽힌다.
  it('주간 확인에서 바꾸지 않은 ID 에는 시작일 줄이 없다', () => {
    expect(askWindow({ kind: 'weekly', accountIds: ['id-1'] })).not.toContain('적용 시작일')
    expect(askWindow({ kind: 'select', accountIds: ['id-1'], bulk: false })).toContain('적용 시작일')
  })
})

describe('MVP 등급 창', () => {
  const list = (status: 'loading' | 'ready' | 'failed', weeklyOff = false) =>
    html(
      <MvpGradeListModal
        status={status}
        accounts={[{ accountId: 'a', summary: null, portraitUrl: null, history: [{ startDate: '2026-06-04', grade: 'black' }] }]}
        weeklyOff={weeklyOff}
        faq={null}
        onRetry={noop}
        onChange={noop}
        onOpenHistory={noop}
        onWeeklyCheck={noop}
        onClose={noop}
      />,
    )

  // 실패를 빈 목록으로 보이면 메이플 ID 가 없는 것처럼 읽힌다.
  it('읽기 전에는 불러오는 중, 읽지 못하면 다시 시도이고 둘 다 ID 카드가 없다', () => {
    expect(list('loading')).toContain('불러오고 있어요')
    expect(list('failed')).toContain('다시 시도')
    for (const markup of [list('loading'), list('failed')]) expect(markup).not.toContain('이력 1건 보기')
    expect(list('ready')).toContain('이력 1건 보기')
  })

  it('매주 등급 확인 스위치는 저장된 직접 바꾸기의 반대다', () => {
    expect(buttonTagWith(list('ready', true), '매주 등급 확인')).toContain('aria-checked="false"')
    expect(buttonTagWith(list('ready', false), '매주 등급 확인')).toContain('aria-checked="true"')
  })
})

describe('MVP 등급 이력 창', () => {
  const account: MvpGradeAccountView = {
    accountId: 'a',
    summary: null,
    portraitUrl: null,
    history: [
      { startDate: '2025-11-20', grade: 'gold' },
      { startDate: '2026-01-08', grade: 'diamond' },
      { startDate: '2026-06-04', grade: 'black' },
    ],
  }
  const markup = html(<MvpGradeHistoryModal account={account} faq={null} onChange={noop} onEdit={noop} onClose={noop} />)
  const timeline = markup.slice(markup.indexOf('이력 3건'))

  it('최근 기록이 맨 위이고 해가 바뀌는 자리에 연도 줄이 한 번씩 선다', () => {
    expect(timeline.indexOf('>2026<')).toBeLessThan(timeline.indexOf('>2025<'))
    expect(timeline.match(/>2026</g)).toHaveLength(1)
    expect(timeline.indexOf('6월 4일')).toBeLessThan(timeline.indexOf('1월 8일'))
  })

  it('지금 칩은 맨 위 줄에만 서고, 아래로 잇는 선은 마지막 줄에 없다', () => {
    expect(timeline.match(/>지금</g)).toHaveLength(1)
    expect(timeline.match(/-bottom-\[14px\]/g)).toHaveLength(2)
  })
})

describe('등급 변경 창', () => {
  const edit = (onDelete?: () => void) =>
    html(
      <MvpGradeEditModal
        kind={onDelete === undefined ? 'change' : 'edit'}
        date="2026-06-04"
        min="2025-12-01"
        max="2026-12-01"
        initialGrade="black"
        onSave={async () => {}}
        onDelete={onDelete}
        onClose={noop}
      />,
    )

  it('기록 고치기에만 이 기록 지우기가 선다', () => {
    expect(edit()).not.toContain('이 기록 지우기')
    expect(edit(noop)).toContain('이 기록 지우기')
  })
})
