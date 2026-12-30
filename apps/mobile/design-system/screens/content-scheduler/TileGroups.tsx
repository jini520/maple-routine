/**
 * 묶음 제목과 그 아래 타일의 브라우저 판. 폭마다의 타일 수와 묶음의 줄은 앱과 같은 `placeTileGroups` 가 정한다
 */
import { TILE_GAP_PX, placeTileGroups } from '../../../src/app/content-scheduler/scheduler-board-layout'
import type { TileGroup } from '../../../src/app/content-scheduler/TileGroups'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'

/**
 * 묶음들
 * @example <TileGroups groups={[{ key: 'weekly', header: <GroupHeader label="주간" />, tiles }]} />
 */
export function TileGroups({ groups }: { groups: readonly TileGroup[] }): React.JSX.Element {
  const rows = placeTileGroups(
    groups.map((group) => group.tiles.length),
    useDesignLayout(),
    1,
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
