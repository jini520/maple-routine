/**
 * 남은 스케줄 퀘스트 이름표의 바탕색과 글자색. 앱의 `ScheduleChecklist` 와 웹의 `RemainingScheduleWidget` 이 같은 값을 읽는다.
 *
 * 지역 아이콘에서 가장 넓게 보이는 색상만 뽑고, 밝기와 채도는 모든 이름표에 같은 값(OKLCH)을 쓴다. 라이트는 바탕 0.925 · 0.05 와 글자
 * 0.43 · 0.115, 다크는 바탕 0.335 · 0.062 와 글자 0.87 · 0.075 다. 무채색 아이콘은 채도를 낮춰 회색이다. 아이콘 색을 그대로 쓰면 어두운
 * 그림의 이름표에서 글자가 읽히지 않는다.
 */

export interface QuestColor {
  readonly background: string
  readonly ink: string
}

/** 라이트 · 다크의 이름표 색 */
export type QuestColors = Readonly<Record<'light' | 'dark', QuestColor>>

/** 컨텐츠 key 마다의 색. 새 지역을 앱에 넣을 때 여기에 더한다 */
const QUEST_COLORS: Readonly<Record<string, QuestColors>> = {
  daily_quest_road_of_vanishing: { light: { background: '#ccecfe', ink: '#075778' }, dark: { background: '#0c3c51', ink: '#a3ddfe' } },
  daily_quest_chew_chew: { light: { background: '#e2e4fe', ink: '#484784' }, dark: { background: '#323352', ink: '#cdd0ff' } },
  daily_quest_lacheln: { light: { background: '#f0defd', ink: '#643a7d' }, dark: { background: '#412d4e', ink: '#e4c7f9' } },
  daily_quest_arcana: { light: { background: '#d4e9fc', ink: '#265477' }, dark: { background: '#24394b', ink: '#b9d9f4' } },
  daily_quest_morass: { light: { background: '#d2eafe', ink: '#1f547c' }, dark: { background: '#21394d', ink: '#b6d9f8' } },
  daily_quest_esfera: { light: { background: '#dbe7fe', ink: '#2d4c8e' }, dark: { background: '#263657', ink: '#bfd5ff' } },
  daily_quest_moon_bridge: { light: { background: '#ebe0ff', ink: '#5a3f81' }, dark: { background: '#3c2f50', ink: '#dccafc' } },
  daily_quest_labyrinth_of_suffering: { light: { background: '#e6e6e6', ink: '#505050' }, dark: { background: '#373737', ink: '#d4d4d4' } },
  daily_quest_limen: { light: { background: '#e6e6e6', ink: '#505050' }, dark: { background: '#373737', ink: '#d4d4d4' } },
  daily_quest_cernium: { light: { background: '#d8e9f7', ink: '#32536e' }, dark: { background: '#283946', ink: '#c0d8ec' } },
  daily_quest_arcs: { light: { background: '#cbecfe', ink: '#005777' }, dark: { background: '#093c51', ink: '#a2defd' } },
  daily_quest_odium: { light: { background: '#e8e8cf', ink: '#545318' }, dark: { background: '#39381e', ink: '#d7d7b1' } },
  daily_quest_dowonkyung: { light: { background: '#feded2', ink: '#7c3a1d' }, dark: { background: '#4e2d1f', ink: '#fac7b2' } },
  daily_quest_arteria: { light: { background: '#e0e5ff', ink: '#434886' }, dark: { background: '#303453', ink: '#cad1fe' } },
  daily_quest_carcion: { light: { background: '#dfe5fe', ink: '#3d488e' }, dark: { background: '#2d3457', ink: '#c7d2ff' } },
  daily_quest_tallahart: { light: { background: '#f4e2da', ink: '#684737' }, dark: { background: '#43322a', ink: '#e9cec2' } },
  daily_quest_geardrak: { light: { background: '#f6e4c1', ink: '#664b03' }, dark: { background: '#453409', ink: '#ebd19c' } },
  daily_quest_ultima_polis: { light: { background: '#ceedf2', ink: '#035b64' }, dark: { background: '#193d42', ink: '#aedee5' } },
  erda_spectrum: { light: { background: '#ccecfe', ink: '#075778' }, dark: { background: '#0c3c51', ink: '#a3ddfe' } },
  hungry_muto: { light: { background: '#e2e4fe', ink: '#484784' }, dark: { background: '#323352', ink: '#cdd0ff' } },
  midnight_chaser: { light: { background: '#f0defd', ink: '#643a7d' }, dark: { background: '#412d4e', ink: '#e4c7f9' } },
  spirit_saviour: { light: { background: '#d4e9fc', ink: '#265477' }, dark: { background: '#24394b', ink: '#b9d9f4' } },
  enheim_defense: { light: { background: '#d2eafe', ink: '#1f547c' }, dark: { background: '#21394d', ink: '#b6d9f8' } },
  protect_esfera: { light: { background: '#dbe7fe', ink: '#2d4c8e' }, dark: { background: '#263657', ink: '#bfd5ff' } },
  weekly_quest_faithful_investigation_reward: { light: { background: '#ccecfe', ink: '#075778' }, dark: { background: '#0c3c51', ink: '#a3ddfe' } },
  weekly_quest_critias: { light: { background: '#d0eafe', ink: '#12557c' }, dark: { background: '#1d3a4d', ink: '#b2daf8' } },
  weekly_quest_fallen_world_tree: { light: { background: '#e4e3fd', ink: '#4c438b' }, dark: { background: '#343155', ink: '#d0cffd' } },
  weekly_quest_fallen_world_tree_purification_reward: { light: { background: '#e4e3fd', ink: '#4c438b' }, dark: { background: '#343155', ink: '#d0cffd' } },
  weekly_quest_haven: { light: { background: '#fce2c3', ink: '#6e4602' }, dark: { background: '#4a310c', ink: '#f4cd9e' } },
  weekly_quest_steady_request_reward: { light: { background: '#fce2c3', ink: '#6e4602' }, dark: { background: '#4a310c', ink: '#f4cd9e' } },
  mu_lung_dojo: { light: { background: '#ffded6', ink: '#833222' }, dark: { background: '#522a21', ink: '#fdc5b8' } },
}

/**
 * 퀘스트 이름표의 색. 서버 표에 새 지역이 먼저 더해져 색을 모르면 `null` 이고, 이름표는 테마의 바탕과 글자색으로 그린다.
 *
 * @param contentKey 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이다
 * @example questColorsOf(quest.contentKey)?.[mode]
 */
export function questColorsOf(contentKey: string | null): QuestColors | null {
  return contentKey === null ? null : (QUEST_COLORS[contentKey] ?? null)
}
