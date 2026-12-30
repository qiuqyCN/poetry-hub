/** 译文赏析（按需生成并缓存在应用库） */

export interface InsightAnnotation {
  term: string
  note: string
}

export interface PoemInsight {
  key: string
  translation: string
  appreciation: string
  annotations: InsightAnnotation[]
  model: string
  createdAt: number
  updatedAt: number
}

export interface InsightLimits {
  guestPerHour: number
  userPerHour: number
}

export interface InsightState {
  enabled: boolean
  insight: PoemInsight | null
  limits: InsightLimits
}

export interface InsightStateResponse {
  data: InsightState
}

export interface InsightResponse {
  data: PoemInsight
}
