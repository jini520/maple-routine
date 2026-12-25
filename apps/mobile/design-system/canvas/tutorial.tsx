/**
 * 튜토리얼 페이지의 캔버스 화면. 페이지마다 처음 들어왔을 때 서는 단계를 순서대로, 단계의 첫 동작으로 그린다. 화면은 각 페이지 정의가 내보낸
 * 장면이고, 그 위에 튜토리얼 층을 얹는다. 문구와 순서는 앱과 웹이 함께 쓰는 core 의 표에서 읽는다. 보스 수입 밖의 튜토리얼은 캔버스 파일 수를
 * 줄이려고 캔버스 화면 하나에 묶는다
 */
import { tutorialMovesOf, tutorialTopicsOf, type TutorialPage } from '@maple-routine/core/features/tutorial/steps'

import type { ThemeName } from '../../src/types/theme'
import { ADELE } from '../demo'
import { TutorialLayer } from '../screens/tutorial/TutorialLayer'
import { TUTORIAL_SCENES as PROFIT } from './boss-profit'
import { TUTORIAL_SCENES as BOSS } from './boss-scheduler'
import { TUTORIAL_SCENES as CASHBOOK } from './cashbook'
import type { CanvasPage, Scene, ScreensBoard } from './layout'
import { TUTORIAL_SCENES as PARTY } from './party-appointments'
import { TUTORIAL_SCENES as UTILITY } from './utility'

/**
 * 튜토리얼 하나의 단계 전부
 * @param scenes 단계마다의 화면
 */
function steps(page: TutorialPage, scenes: readonly Scene[]): Scene[] {
  const moves = tutorialMovesOf(page, tutorialTopicsOf(page), 'app')
  const firsts = moves.filter((move, index) => move.step !== moves[index - 1]?.step)
  if (firsts.length !== scenes.length) throw new Error(`${page} 튜토리얼은 ${firsts.length}단계인데 화면이 ${scenes.length}개다`)
  return firsts.map((move, index) => ({
    name: `${move.step}. ${move.title}`,
    render: () => (
      <div className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}>
        {scenes[index]!.render()}
        <TutorialLayer move={move} step={index} count={firsts.length} figure={ADELE} />
      </div>
    ),
  }))
}

/** 밝힌 곳의 모양 · 말풍선 · 손가락이 모두 나오는 튜토리얼을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 나머지 튜토리얼을 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 묶은 캔버스 화면에서 어느 페이지의 단계인지 알리는 이름을 앞에 단 장면 */
function named(title: string, scenes: readonly Scene[]): Scene[] {
  return scenes.map((scene) => ({ ...scene, name: `${title} ${scene.name}` }))
}

function board(id: string, title: string, themes: readonly ThemeName[], scenes: readonly Scene[]): ScreensBoard {
  return { kind: 'screens', id: `tutorial-${id}`, title: `튜토리얼 · ${title}`, themes, scenes }
}

export const page: CanvasPage = {
  name: 'App/튜토리얼',
  rows: [
    [board('boss-profit', '보스 수입', ALL_THEMES, steps('boss-profit', [PROFIT.folded, PROFIT.opened, BOSS.dirty, PROFIT.uncleared, PROFIT.folded]))],
    [
      board('others', '보스 관리 · 계산기 · 파티 스케줄 · 사냥 수입', TWO_THEMES, [
        ...named('보스 관리', steps('boss-manage', [BOSS.manage, BOSS.dirty, BOSS.dirty])),
        ...named('계산기', steps('calculator', [UTILITY.calculator, UTILITY.calculator])),
        ...named('파티 스케줄', steps('party-schedule', [PARTY.list, PARTY.add, PARTY.undecided, PARTY.saved])),
        ...named('사냥 수입', steps('hunt-income', [CASHBOOK.hunt, CASHBOOK.list, CASHBOOK.list])),
      ]),
    ],
  ],
}
