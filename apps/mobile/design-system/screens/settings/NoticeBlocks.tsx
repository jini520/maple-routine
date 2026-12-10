/**
 * 공지 상세 본문의 브라우저 판. 서버가 블록 배열로 준 제목 · 글 · 그림 · 링크 · 표를 종류마다 그린 것이고, 링크를 눌러도 아무 일도 없다
 */
import { useState } from 'react'

import type { NoticeBlock } from '@maple-routine/core/types/notice'

import { Pressable, View } from '../../native'
import { ExternalLinkIcon } from '../../parts/atoms/Icon'
import { Skeleton } from '../../parts/atoms/Skeleton'
import { Text } from '../../parts/atoms/Text'

function noop(): void {}

/** 원격 그림 한 장. 받기 전에는 앱과 같은 비율의 자리에 스켈레톤을 깔고, 받으면 그림의 비율로 서는 칸 */
function NoticeImage(props: { src: string }): React.JSX.Element {
  const [ratio, setRatio] = useState(876 / 400)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <View testID="notice-image-failed" className="items-center rounded-md border border-border bg-surface-2 px-3 py-6">
        <Text className="text-xs text-text-disabled">이미지를 불러오지 못했어요</Text>
      </View>
    )
  }

  return (
    <View>
      <img
        data-testid="notice-image"
        src={props.src}
        alt=""
        style={{ width: '100%', aspectRatio: ratio, objectFit: 'contain' }}
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget
          if (naturalWidth > 0 && naturalHeight > 0) setRatio(naturalWidth / naturalHeight)
          setLoaded(true)
        }}
        onError={() => setFailed(true)}
      />
      {!loaded && <Skeleton testID="notice-image-skeleton" className="absolute inset-0" fillClassName="rounded-none" />}
    </View>
  )
}

/** 표 한 장. 가로로 넘치면 표만 밀리는 칸 */
function NoticeTable(props: { rows: string[][] }): React.JSX.Element {
  return (
    <div className="rn-view flex-row" style={{ overflowX: 'auto' }}>
      <View testID="notice-table" className="rounded-md border border-border">
        {props.rows.map((row, rowIndex) => (
          <View key={rowIndex} className={`flex-row ${rowIndex === 0 ? '' : 'border-t border-border'}`}>
            {row.map((cell, cellIndex) => (
              <View key={cellIndex} className={`w-36 p-2 ${cellIndex === 0 ? '' : 'border-l border-border'}`}>
                <Text className="text-xs leading-4 text-text">{cell}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </div>
  )
}

export function NoticeBlocks(props: {
  blocks: readonly NoticeBlock[]
  /** 그림만 화면 폭 전체로 그리고 글자 블록에는 양옆 여백을 주는가 */
  bleed?: boolean
}): React.JSX.Element {
  const inset = props.bleed === true ? 'px-4' : ''

  return (
    <View className="gap-3" testID="notice-blocks">
      {props.blocks.map((block, index) => {
        switch (block.type) {
          case 'heading':
            return (
              <Text key={index} className={`text-base font-bold text-text ${index === 0 ? '' : 'pt-2'} ${inset}`}>
                {block.text}
              </Text>
            )
          case 'text':
            return (
              <Text key={index} className={`text-sm leading-5 text-text ${inset}`}>
                {block.text}
              </Text>
            )
          case 'image':
            return <NoticeImage key={index} src={block.src} />
          case 'link':
            return (
              <Pressable key={index} role="link" aria-label={block.text} onPress={noop} className={`flex-row items-center gap-1.5 ${inset}`}>
                <Text className="text-sm text-primary">{block.text}</Text>
                <ExternalLinkIcon className="h-3.5 w-3.5 text-primary" strokeWidth={2} aria-hidden />
              </Pressable>
            )
          case 'table':
            return (
              <View key={index} className={inset}>
                <NoticeTable rows={block.rows} />
              </View>
            )
        }
      })}
    </View>
  )
}
