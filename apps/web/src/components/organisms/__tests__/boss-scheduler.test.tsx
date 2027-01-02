// 웹 보스 스케줄러. 앱과 같은 목록 계산(core `boss-cards` · `manage-list`)을 캐릭터마다의 판과 720 관리 창에 펼칠 때 웹에서 정한
// 것을 본다. 판의 묶음 차례, 보스 타일의 인원 큰 숫자 · `마감` 글자 · 완료 `CLEAR` · 난이도 배지 크기, 판의 세 가지 안내, 관리 창의 고른
// 수 배지 · 흐린 줄 · 자동 모드의 `모든 보스 보기`, 파티 인원 창의 분배 방식마다 서는 줄, 관리 창이 스토어 · 쿼리 없이 배선이 넘긴 값으로
// 그리는 것과, 보스 관리 페이지의 왼쪽 캐릭터 카드 · 오른쪽 판 · 상태별 본문이다.
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { assetFilesTable } from '@maple-routine/core/lib/assets/asset-files'
import type { PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Switch } from '../../atoms/Switch'
import { BossSchedulerBody, type BossCardBodyView, type BossRowView, type BossSchedulerState } from '../../templates/BossSchedulerBody'
import { BossManageBody, type BossManagePageState } from '../../templates/BossManageBody'
import { BossManageModal, BossManageWindow, type BossManageRowView, type BossManageSectionView, type BossManageSource } from '../BossManageModal'
import { PartySizeModal } from '../PartySizeModal'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

const HEAD = { name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false }
const EQUAL: PartyShares = { myShare: null, sharesTotal: null, splitFeePercent: null, excluded: false }
const NO_SHARES: BossPartyShareColumns = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }

function body(state: BossSchedulerState): string {
  return html(<BossSchedulerBody faq={null} caption="12:34:56 기준" filter="all" onSelectFilter={noop} state={state} onManage={noop} onEditBoss={noop} />)
}

function card(cardBody: BossCardBodyView): BossSchedulerState {
  return { kind: 'cards', cards: [{ key: 'a', head: HEAD, body: cardBody }] }
}

/** 주간 묶음 하나에 넣어 그린 보스 타일들 */
function tiles(rows: readonly Partial<BossRowView>[]): string {
  return body(
    card({
      kind: 'list',
      sections: [
        {
          cycle: 'weekly',
          label: '주간',
          count: '0/12',
          season: null,
          rows: rows.map((row, index) => ({
            key: `boss-${index}`,
            name: '스우',
            difficulty: 'hard',
            portraitAssetId: null,
            partySize: undefined,
            status: null,
            editable: true,
            ...row,
          })),
        },
      ],
    }),
  )
}

describe('보스 타일', () => {
  it('인원은 둘부터 사람 아이콘과 큰 숫자 · `인` 으로 선다. 혼자는 세지 않는다', () => {
    expect(tiles([{ partySize: 2 }])).toMatch(/text-base font-bold[^"]*">2<\/span><span class="[^"]*text-11[^"]*">인<\/span>/)
    expect(tiles([{ partySize: 1 }])).not.toContain('>인</span>')
  })

  it('마감은 `CLEAR` 없는 흐린 글자이고, 인원과 함께면 인원 왼쪽이다. 초록으로 칠하면 잡은 것으로 읽힌다', () => {
    const markup = tiles([{ status: 'closed', partySize: 3 }])
    expect(markup).toContain('마감')
    expect(markup).not.toContain('CLEAR')
    expect(markup.indexOf('마감')).toBeLessThan(markup.indexOf('>3</span>'))
  })

  it('완료는 왼쪽 위에 `완료` 로 읽히는 Kalam `CLEAR` 를 두고 그림을 14%, 글자를 45% 로 흐린다. 완료 아닌 타일은 표시가 없고 그림을 흐리지 않으며, 오른쪽 위 인원 뒤에 그늘을 깐다', () => {
    const fixture = assetFilesTable.get()
    const sha = 'f'.repeat(64)
    const tile = { id: 'cut:boss_portrait_tile:lotus-art', file: `${sha}.webp`, sha256: sha, sizeBytes: 10, width: 408, height: 222 }
    assetFilesTable.set({ updatedAt: 't', files: [], webFiles: [tile] })
    const artClass = (markup: string) => /<span aria-hidden="true" class="([^"]*)" style="background-image/.exec(markup)?.[1]
    try {
      const complete = tiles([{ status: 'complete', portraitAssetId: 'lotus-art' }])
      expect(complete).toMatch(/<span role="img" aria-label="완료" class="[^"]*font-clear[^"]*text-media-clear[^"]*">CLEAR<\/span>/)
      expect(complete).toContain('opacity-45')
      expect(artClass(complete)).toContain('opacity-[.14]')
      const open = tiles([{ status: null, portraitAssetId: 'lotus-art' }])
      expect(open).not.toContain('CLEAR')
      expect(open).not.toContain('opacity-45')
      expect(artClass(open)).toBe('absolute inset-0')
      expect(open).toMatch(/<span aria-hidden="true" class="absolute inset-0" style="background:radial-gradient\(ellipse 90px 46px at 100% 0%/)
    } finally {
      assetFilesTable.set(fixture)
    }
  })

  it('난이도 배지는 가장 작은 `xs` 이고 이름은 넘치면 말줄임표다', () => {
    const markup = tiles([{}])
    expect(markup).toContain('text-chip-xs')
    expect(markup).toContain('truncate')
  })

  // 카드 줄의 280 × 56 그림을 타일에 덮으면 가운데만 보여 얼굴을 옮길 수 없다. 관리 화면에서 타일 모양으로 맞춘 그림을 깐다.
  it('타일은 서버가 타일 모양으로 자른 그림을 깔고, 카드 줄 그림은 쓰지 않는다', () => {
    const fixture = assetFilesTable.get()
    const sha = (seed: string) => seed.repeat(64)
    const asset = (id: string, seed: string) => ({ id, file: `${sha(seed)}.webp`, sha256: sha(seed), sizeBytes: 10, width: 408, height: 222 })
    assetFilesTable.set({ updatedAt: 't', files: [asset('cut:boss_portrait:lotus-art', 'b')], webFiles: [asset('cut:boss_portrait_tile:lotus-art', 'f')] })
    try {
      const markup = tiles([{ portraitAssetId: 'lotus-art' }])
      expect(markup).toContain(`${sha('f')}.webp`)
      expect(markup).not.toContain(`${sha('b')}.webp`)
    } finally {
      assetFilesTable.set(fixture)
    }
  })

  it('보스 표에 없는 보스의 타일은 누를 수 없다. 파티 설정을 저장할 key 가 없다', () => {
    const markup = tiles([{ name: '알 수 없는 보스', editable: false }])
    expect(markup).toContain('disabled=""')
    expect(markup).not.toContain('파티 설정')
  })
})

describe('본문', () => {
  it('카드가 있으면 전체 · 솔로 · 파티 필터가 서고, 캐릭터가 없으면 필터 없이 고르러 가는 안내다', () => {
    expect(body(card({ kind: 'pending' }))).toContain('role="radiogroup"')
    const empty = body({ kind: 'no-characters' })
    expect(empty).toContain('캐릭터 선택하기</button>')
    expect(empty).not.toContain('role="radiogroup"')
  })

  it('조회할 수 없는 캐릭터는 빈 안내가 아니라 조회 불가 안내다. 목록은 빈 것이 아니라 모르는 것이다', () => {
    const markup = body(card({ kind: 'unavailable' }))
    expect(markup).not.toContain('추적할 보스가 없습니다')
    expect(markup).toContain('보스 관리')
  })

  it('판의 묶음은 core 가 준 월간 · 주간 차례이고, 주간 타일이 적어도 월간 옆이 아니라 다른 줄이다', () => {
    const row: BossRowView = { key: 'row', name: '스우', difficulty: 'hard', portraitAssetId: null, partySize: undefined, status: null, editable: true }
    const markup = body(
      card({
        kind: 'list',
        sections: [
          { cycle: 'monthly', label: '월간', count: null, season: null, rows: [{ ...row, key: 'black-mage', name: '검은 마법사' }] },
          { cycle: 'weekly', label: '주간', count: '0/12', season: null, rows: [row] },
        ],
      }),
    )
    expect(markup.indexOf('>월간</span>')).toBeGreaterThan(-1)
    expect(markup.indexOf('>월간</span>')).toBeLessThan(markup.indexOf('>주간</span>'))
    expect(markup).not.toContain('flex-wrap')
  })

  it('주간 제목 끝에 처치 수와 시즌 배지가 선다', () => {
    const markup = body(
      card({
        kind: 'list',
        sections: [
          {
            cycle: 'weekly',
            label: '주간',
            count: '3/12',
            season: 'incomplete',
            rows: [{ key: 'lotus-hard', name: '스우', difficulty: 'hard', portraitAssetId: null, partySize: undefined, status: null, editable: true }],
          },
        ],
      }),
    )
    expect(markup).toContain('3/12')
    expect(markup).toContain('season 미완료')
    expect(markup.indexOf('3/12')).toBeLessThan(markup.indexOf('season 미완료'))
  })
})

function manageRow(overrides: Partial<BossManageRowView> = {}): BossManageRowView {
  return {
    key: 'lotus',
    name: '스우',
    portraitAssetId: null,
    tracked: true,
    dimmed: false,
    difficulty: 'hard',
    difficulties: ['normal', 'hard', 'extreme'],
    party: { partySize: 1, crystal: EQUAL },
    ...overrides,
  }
}

function manage(sections: readonly BossManageSectionView[], showAll: { on: boolean; onToggle: () => void } | null = null, canSave = false): string {
  return html(
    <BossManageWindow
      head={HEAD}
      showAll={showAll}
      sections={sections}
      onToggle={noop}
      onSelectDifficulty={noop}
      onEditParty={noop}
      canSave={canSave}
      saving={false}
      onSave={noop}
      onClose={noop}
    />,
  )
}

describe('보스 관리 창', () => {
  it('수동 모드 주간 제목에 고른 수가 서고, 다 고른 뒤의 꺼진 주간 줄은 흐리다', () => {
    const markup = manage([
      {
        cycle: 'weekly',
        label: '주간',
        count: '12/12',
        rows: [manageRow(), manageRow({ key: 'lucid', name: '루시드', tracked: false, difficulty: null, dimmed: true })],
      },
    ])
    expect(markup).toContain('12/12')
    expect(markup.match(/[" ]opacity-40/g)).toHaveLength(1)
    expect(markup).toContain('aria-checked="false" aria-label="루시드"')
  })

  it('꺼진 줄에는 난이도 고르개와 파티 요약이 없다', () => {
    const markup = manage([{ cycle: 'weekly', label: '주간', count: '0/12', rows: [manageRow({ tracked: false, difficulty: null })] }])
    expect(markup).not.toContain('스우 난이도')
    expect(markup).not.toContain('스우 파티 인원과 비율 변경')
  })

  it('자동 모드는 체크 없이 줄마다 고르개 · 파티 요약이 서고, 대상 캐릭터 오른쪽에 `모든 보스 보기` 스위치가 선다', () => {
    const markup = manage([{ cycle: 'weekly', label: '주간', count: null, rows: [manageRow({ tracked: undefined })] }], { on: false, onToggle: noop })
    expect(markup).toContain('role="switch" aria-checked="false"')
    expect(markup).toContain('모든 보스 보기')
    expect(markup).not.toContain('role="checkbox"')
    // 파티 요약이 줄의 오른쪽에 붙어서 연필이 배지의 왼쪽(안쪽)이다
    const party = /<button[^>]*aria-label="스우 파티 인원과 비율 변경"[^>]*>(.*?)<\/button>/.exec(markup)?.[1]
    expect(party).toMatch(/lucide-pencil.*(솔로|파티)/)
  })

  it('수동 모드에는 `모든 보스 보기` 가 없다', () => {
    expect(manage([{ cycle: 'weekly', label: '주간', count: '1/12', rows: [manageRow()] }])).not.toContain('모든 보스 보기')
  })

  it('바꾼 것이 없으면 `저장` 이 꺼져 있다', () => {
    const save = (markup: string) => /<button[^>]*>(?:(?!<button).)*저장<\/span><\/button>/s.exec(markup)?.[0] ?? ''
    expect(save(manage([], null, false))).toContain('disabled=""')
    expect(save(manage([], null, true))).not.toContain('disabled=""')
  })
})

function partyModal(shares: BossPartyShareColumns, selectable = false): string {
  return html(
    <PartySizeModal
      bossKey="lotus"
      bossName="스우"
      difficulties={['normal', 'hard', 'extreme']}
      difficulty="hard"
      partySize={2}
      maxPartySize={6}
      shares={shares}
      onSelectDifficulty={selectable ? noop : undefined}
      onApply={noop}
      onClose={noop}
    />,
  )
}

describe('파티 인원 창', () => {
  it('기본은 최대 인원 배지와 인원 스테퍼다', () => {
    const markup = partyModal(NO_SHARES)
    expect(markup).toContain('최대 6명')
    expect(markup).toContain('스우 파티원 수')
    expect(markup).not.toContain('결정석 내 몫')
  })

  it('비율은 인원 대신 결정석 % 와 수수료다', () => {
    const markup = partyModal({ crystalMyShare: 2, crystalSharesTotal: 3, splitFeePercent: 3 })
    expect(markup).toContain('결정석 내 몫')
    expect(markup).toContain('수수료')
    expect(markup).not.toContain('스우 파티원 수')
  })

  it('제외는 인원도 비율도 없다', () => {
    const markup = partyModal({ ...NO_SHARES, crystalExcluded: true })
    expect(markup).not.toContain('스우 파티원 수')
    expect(markup).not.toContain('결정석 내 몫')
  })

  it('카드 줄에서 연 창은 난이도를 고르고, 보스 관리에서 연 창은 줄이 난이도를 정해 배지만 선다', () => {
    expect(partyModal(NO_SHARES, true)).toContain('스우 난이도')
    expect(partyModal(NO_SHARES, false)).not.toContain('스우 난이도')
  })
})

describe('스위치', () => {
  it('`md` 는 앱의 `md` 와 같은 44 × 24 다', () => {
    expect(html(<Switch on size="md" />)).toContain('h-6 w-11')
    expect(html(<Switch on />)).toContain('h-4 w-7')
  })
})

describe('보스 관리 창의 값', () => {
  const adele: BossCharacterView = {
    ocid: 'adele',
    characterName: '아델',
    worldKey: null,
    level: 298,
    imageUrl: null,
    weeklyBosses: [],
    monthlyBosses: [],
    weeklyBossClearCount: 0,
    weeklyBossClearLimitCount: 12,
    isStale: false,
    syncedAt: null,
    error: null,
  }
  const source = (mode: TrackingMode): BossManageSource => ({
    characters: [adele],
    mode,
    manualTrackedByOcid: { adele: [{ kind: 'boss', bossKey: 'lotus', difficulty: 'hard' }] },
    partySizes: {},
    partyShares: {},
    gradeContext: null,
    saveBossManageDraft: async () => ({ status: 'saved' }),
  })

  it('쿼리 없이 배선이 넘긴 캐릭터와 추적 목록으로 그린다', () => {
    const markup = html(<BossManageModal ocid="adele" source={source('manual')} onClose={noop} />)
    expect(markup).toContain('아델')
    expect(markup).toContain('1/12')
  })

  it('스케줄 관리 방법도 배선이 넘긴 것을 따른다. 자동이면 고른 수 대신 `모든 보스 보기` 가 선다', () => {
    const markup = html(<BossManageModal ocid="adele" source={source('auto')} onClose={noop} />)
    expect(markup).toContain('모든 보스 보기')
    expect(markup).not.toContain('1/12')
  })
})

describe('보스 관리 페이지', () => {
  const characters = [
    { ocid: 'adele', name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false },
    { ocid: 'kang', name: '강은호', level: 299, imageUrl: null, worldKey: null, unavailable: false },
  ]
  const page = (state: BossManagePageState) => html(<BossManageBody faq={null} state={state} />)
  const ready = (canSave: boolean): BossManagePageState => ({
    kind: 'ready',
    characters,
    selectedOcid: 'kang',
    onSelect: noop,
    panel: <p>관리 목록</p>,
    save: { canSave, saving: false, onSave: noop },
  })

  it('왼쪽에 추적 캐릭터 카드를 차례로 쌓고 고른 카드만 눌린 상태다. 오른쪽 판에 관리 목록과 바닥 저장이 선다', () => {
    const markup = page(ready(true))
    expect(markup).toContain('>보스 관리</h1>')
    expect(markup.indexOf('아델')).toBeLessThan(markup.indexOf('강은호'))
    expect(markup).toContain('aria-label="강은호 보스 관리" aria-pressed="true"')
    expect(markup).toContain('aria-label="아델 보스 관리" aria-pressed="false"')
    expect(markup.indexOf('관리 목록')).toBeLessThan(markup.lastIndexOf('저장'))
  })

  it('바꾼 것이 없으면 저장을 누를 수 없다', () => {
    expect(page(ready(false))).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*저장/)
    expect(page(ready(true))).not.toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*저장/)
  })

  it('추적 캐릭터가 없으면 고르러 가는 안내이고, 불러오는 동안은 불러오는 판이다', () => {
    expect(page({ kind: 'no-characters' })).toContain('캐릭터 선택하기</button>')
    expect(page({ kind: 'loading' })).toContain('불러오고 있어요')
  })
})
