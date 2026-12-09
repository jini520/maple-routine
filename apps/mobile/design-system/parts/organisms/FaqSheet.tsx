/**
 * FAQ 시트 · 여는 물음표 organism 의 브라우저 판. 시트는 질문과 답을 전부 펼친 채 바텀시트 브라우저 판에 싣는다
 */
import { useState } from 'react'

import type { FaqButtonProps } from '../../../src/components/organisms/FaqSheet/FaqButton'
import type { FaqSheetProps } from '../../../src/components/organisms/FaqSheet/FaqSheet'
import { Pressable, View } from '../../native'
import { Button } from '../atoms/Button'
import { CircleQuestionMarkIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'
import { BottomSheet } from './BottomSheet'

/**
 * 질문과 답을 전부 펼친 바텀시트
 * @example <FaqSheet title={faq.title} items={faq.items} onClose={close} />
 */
export function FaqSheet(props: FaqSheetProps): React.JSX.Element {
  return (
    <BottomSheet
      testId="faq-sheet"
      label={props.title}
      onClose={props.onClose}
      header={<Text className="px-2 text-base font-bold text-text">{props.title}</Text>}
    >
      <View className="gap-6 px-6 pb-2 pt-2">
        {props.items.map((item, index) => (
          <View key={item.question} testID={`faq-item-${index}`}>
            <View className="flex-row items-start">
              <Text className="w-5 text-base font-bold text-primary-ink">Q</Text>
              <Text className="shrink text-base font-bold text-text">{item.question}</Text>
            </View>
            <View className="mt-2 gap-2 pl-5">
              {item.answer.map((block) => (
                <Text key={block.text} className="text-sm text-text-muted">
                  {block.text}
                </Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </BottomSheet>
  )
}

/**
 * 앱의 props 에 처음 시트를 열어 둘지를 더한 것. 카드가 열린 시트를 그릴 때 쓴다
 */
type BrowserFaqButtonProps = FaqButtonProps & { readonly initialOpen?: boolean }

/**
 * 머리 제목 오른쪽의 물음표나 글자 버튼 `자주 묻는 질문`. 누르면 FAQ 시트를 연다. 묶음이 없으면 아무것도 그리지 않는다
 * @example <FaqButton sheet={faq} />
 */
export function FaqButton(props: BrowserFaqButtonProps): React.JSX.Element | null {
  const [open, setOpen] = useState(props.initialOpen === true)
  if (props.sheet === null) return null
  const sheet = props.sheet
  return (
    <>
      {props.variant === 'text' ? (
        <Button variant="text" onPress={() => setOpen(true)}>
          자주 묻는 질문
        </Button>
      ) : (
        <Pressable role="button" aria-label="자주 묻는 질문" className="ml-1.5 shrink-0 opacity-70" onPress={() => setOpen(true)}>
          <CircleQuestionMarkIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden />
        </Pressable>
      )}
      {open && <FaqSheet title={sheet.title} items={sheet.items} onClose={() => setOpen(false)} />}
    </>
  )
}
