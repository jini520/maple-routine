/**
 * 묶음 제목과 그 아래 타일. 폭마다의 타일 수와 묶음의 줄은 `placeTileGroups` 가 정한다. 줄 사이 16 은 감싸는 목록(`gap-4`)이 든다.
 *
 * @example <TileGroups groups={sections.map((section) => ({ key: section.cycle, header: <GroupHeader … />, tiles: section.bosses.map(…) }))} />
 */
import type { ReactNode } from 'react'
import { View } from 'react-native'

import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { useScreenLayout } from '../../lib/screen-layout'
import { useTextScale } from '../../theme/text-scale'
import { TILE_GAP_PX, TILE_TEXT_MAX_SCALE, placeTileGroups } from './scheduler-board-layout'

export interface TileGroup {
  key: string
  header: ReactNode
  /** 타일 하나가 원소 하나다. `key` 를 준다 */
  tiles: readonly ReactNode[]
}

export function TileGroups({ groups }: { groups: readonly TileGroup[] }): React.JSX.Element {
  const rows = placeTileGroups(
    groups.map((group) => group.tiles.length),
    useScreenLayout(),
    useTextScale(TILE_TEXT_MAX_SCALE),
  )
  return (
    <>
      {rows.map((row) => (
        <View key={groups[row[0].index].key} className="flex-row items-start" style={{ gap: TILE_GAP_PX }}>
          {row.map(({ index, columns, widthPx }) => (
            <View key={groups[index].key} className="gap-2" style={widthPx === null ? { flex: 1, minWidth: 0 } : { width: widthPx }}>
              {groups[index].header}
              <ColumnGrid testID="scheduler-board-cards" columns={columns} gapPx={TILE_GAP_PX}>
                {groups[index].tiles}
              </ColumnGrid>
            </View>
          ))}
        </View>
      ))}
    </>
  )
}
