/**
 * 튜토리얼의 캔버스 화면. 튜토리얼마다 가이드를 볼지 묻는 첫 화면과, 단계의 시작과, 곳을 밝히는 동작 몇 개를 그린다. 앱의 데모 화면은 RN
 * 컴포넌트라 브라우저에 그리지 못한다. 그래서 각 페이지 정의가 내보낸 장면 위에 튜토리얼 층을 얹고, 그 장면에 밝힐 곳이 있는 동작만 고른다.
 * 동작 전부는 실제 페이지를 데모로 쓰는 `Web/튜토리얼` 에 있다. 문구는 앱과 웹이 함께 쓰는 core 의 표에서 읽는다
 */
import { TUTORIAL_EXIT_ROW } from '@maple-routine/core/features/tutorial/placement'
import { TUTORIAL_LIST, tutorialIntroOf, tutorialMovesOf, type TutorialAnchor, type TutorialPage } from '@maple-routine/core/features/tutorial/steps'

import type { ThemeName } from '../../src/types/theme'
import { ADELE } from '../demo'
import { TutorialAsk, TutorialLayer } from '../screens/tutorial/TutorialLayer'
import { TUTORIAL_SCENES as PROFIT } from './boss-profit'
import { TUTORIAL_SCENES as BOSS } from './boss-scheduler'
import { TUTORIAL_SCENES as CASHBOOK } from './cashbook'
import type { CanvasPage, Scene, ScreensBoard } from './layout'
import { TUTORIAL_SCENES as PARTY } from './party-appointments'
import { TUTORIAL_SCENES as SETTINGS } from './settings'
import { TUTORIAL_SCENES as TODAY } from './today'
import { TUTORIAL_SCENES as UTILITY } from './utility'

/** 시트가 열린 장면 */
const SHEETS: ReadonlySet<Scene> = new Set([PARTY.add, CASHBOOK.hunt])

/**
 * 튜토리얼 하나의 첫 화면 · 1단계의 시작 · 고른 동작
 * @param behind 첫 화면과 1단계의 시작 뒤에 있는 화면
 * @param shown 밝힐 곳과, 그곳이 있는 화면과, 밝힐 줄
 */
function tutorial(page: TutorialPage, behind: Scene, shown: readonly (readonly [anchor: TutorialAnchor, scene: Scene, nth?: number])[] = []): Scene[] {
  const { label } = TUTORIAL_LIST.find((each) => each.page === page)!
  const moves = tutorialMovesOf(page, 'app')
  const picked = shown.map(([anchor, scene, nth]) => {
    const move = moves.find((each) => each.anchor === anchor && !each.isStart)
    if (move === undefined) throw new Error(`${page} 튜토리얼에 ${anchor} 를 밝히는 동작이 없다`)
    return { move, scene, nth }
  })
  return [
    {
      name: `${label} · 첫 화면`,
      render: () => (
        <div className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}>
          {behind.render()}
          <TutorialAsk intro={tutorialIntroOf(page, 'app')} figure={ADELE} />
        </div>
      ),
    },
    ...[{ move: moves[0]!, scene: behind, nth: 0 }, ...picked].map(({ move, scene, nth }) => ({
      name: `${label} · ${move.step}-${move.action} ${move.title}`,
      render: () => (
        // 앱의 데모 화면은 `튜토리얼 종료하기` 줄 아래에서 시작한다.
        <div className="relative flex flex-1 flex-col bg-bg" style={{ minHeight: 0, paddingTop: TUTORIAL_EXIT_ROW }}>
          {SHEETS.has(scene) && <div className="absolute inset-x-0 top-0 bg-scrim" style={{ height: TUTORIAL_EXIT_ROW }} />}
          {scene.render()}
          <TutorialLayer move={move} moves={moves} nth={nth} figure={ADELE} />
        </div>
      ),
    })),
  ]
}

/** 문구가 말하는 스우의 줄. 월간 보스 하나 다음이다 */
const SUU_ROW = 1

/** 첫 화면 · 시작 · 누르는 동작이 모두 나오는 튜토리얼을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 나머지 튜토리얼을 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

function board(id: string, title: string, themes: readonly ThemeName[], scenes: readonly Scene[]): ScreensBoard {
  return { kind: 'screens', id: `tutorial-${id}`, title: `튜토리얼 · ${title}`, themes, scenes }
}

export const page: CanvasPage = {
  name: 'App/튜토리얼',
  rows: [
    [
      board(
        'boss-manage',
        '보스 관리',
        ALL_THEMES,
        tutorial('boss-manage', BOSS.manage, [
          ['boss-manage-party', BOSS.manage, SUU_ROW],
          ['boss-manage-difficulty', BOSS.manage, SUU_ROW],
          ['boss-manage-save', BOSS.dirty],
        ]),
      ),
    ],
    [
      board('others', 'today · 보스 수입 · 계산기 · 파티 스케줄 · 사냥 수입 · 계정 관리', TWO_THEMES, [
        ...tutorial('today', TODAY.today),
        ...tutorial('boss-profit', PROFIT.folded, [
          ['boss-profit-card', PROFIT.folded],
          ['boss-profit-change', PROFIT.opened],
        ]),
        ...tutorial('calculator', UTILITY.calculator, [['calculator-menu', UTILITY.calculator]]),
        ...tutorial('party-schedule', PARTY.list, [
          ['party-boss-add', PARTY.add],
          ['party-time-button', PARTY.saved],
        ]),
        ...tutorial('hunt-income', CASHBOOK.hunt, [['hunt-fragment', CASHBOOK.hunt]]),
        ...tutorial('accounts', SETTINGS.accounts),
      ]),
    ],
  ],
}
