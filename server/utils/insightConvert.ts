import type { PoemInsight } from '#shared/types/insight'
import type { PoetryLang } from '#shared/types/poetry'
import { Converter as CnToT } from 'opencc-js/cn2t'
import { Converter as TToCn } from 'opencc-js/t2cn'

// 使用台湾常用字形但不做词汇替换，避免改动古诗词原有用词
const toHantConverter = CnToT({ from: 'cn', to: 'tw' })
const toHansConverter = TToCn({ from: 't', to: 'cn' })

export function toHantText(value: string) {
  return value ? toHantConverter(value) : value
}

export function toHansText(value: string) {
  return value ? toHansConverter(value) : value
}

/** 赏析缓存只保存简体，返回响应时按请求语言转换 */
export function localizeInsight(insight: PoemInsight, lang: PoetryLang): PoemInsight {
  if (lang !== 'zh-Hant') return insight
  return {
    ...insight,
    translation: toHantText(insight.translation),
    appreciation: toHantText(insight.appreciation),
    annotations: insight.annotations.map(item => ({
      term: toHantText(item.term),
      note: toHantText(item.note),
    })),
  }
}
