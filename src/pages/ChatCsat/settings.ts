import { useState } from 'react'

/** Settings for a chat inbox's end-of-chat survey (Product Spec: NPS style chat CSAT, §6–7). */
export type SurveyType = 'rating' | 'nps'
export type AnswerOrder = 'good-first' | 'bad-first'
/** Days before the same contact can be asked the NPS question again. */
/** The preset ask periods in days; any whole number from 1 to 365 can also be entered as a custom period. */
export type NpsPeriod = number
export const NPS_PERIODS: NpsPeriod[] = [30, 60, 90, 180]
export const NPS_PERIOD_MAX = 365

export type CsatSettings = {
  /** Ask a question when the chat ends. */
  enabled: boolean
  /**
   * 'rating': every chat ends with the conversation rating. 'nps': the rating stays, and a chat whose contact is due
   * (not asked NPS within `npsPeriod` days) ends with the NPS question instead. Still one question per chat.
   */
  type: SurveyType
  /**
   * With NPS on, what the due chat gets: 'replace' = NPS instead of the rating; 'after' = the rating as usual, then
   * NPS as a follow-up step once the rating is submitted.
   */
  npsMode: 'replace' | 'after'
  /** NPS question wording. */
  npsQuestion: string
  /** Which end of the 0–10 scale comes first. */
  npsOrder: AnswerOrder
  /** Asked at most once in this many days per contact (PRD §7). */
  npsPeriod: NpsPeriod
  npsLowLabel: string
  npsHighLabel: string
  npsPlaceholder: string
  npsButton: string
  npsThanks: string
  /** Conversation rating text. */
  ratingQuestion: string
  ratingOrder: AnswerOrder
  /** Answer labels, worst to best. */
  ratingBad: string
  ratingOkay: string
  ratingGood: string
  ratingPlaceholder: string
  ratingButton: string
  ratingThanks: string
}

export const RATING_QUESTION = 'How happy are you with the help you got?'
export const COMMENT_MAX = 1000
/** Character limits for the visitor-facing text. */
export const LIMITS = { question: 50, npsQuestion: 150, answer: 20, placeholder: 50, button: 25, thanks: 100 }

export const DEFAULT_CSAT: CsatSettings = {
  enabled: true,
  type: 'rating',
  npsMode: 'replace',
  npsQuestion: RATING_QUESTION,
  npsOrder: 'bad-first',
  npsPeriod: 90,
  npsLowLabel: 'Poor',
  npsHighLabel: 'Excellent',
  npsPlaceholder: 'Additional comments (optional)',
  npsButton: 'Submit',
  npsThanks: 'Thank you for your feedback!',
  ratingQuestion: RATING_QUESTION,
  ratingOrder: 'good-first',
  ratingBad: 'Not satisfied',
  ratingOkay: 'Okay',
  ratingGood: 'Satisfied',
  ratingPlaceholder: 'Additional comments (optional)',
  ratingButton: 'Submit',
  ratingThanks: 'Thank you for your feedback!',
}

/** Fields the survey can't show empty. */
export const REQUIRED: (keyof CsatSettings)[] = ['ratingQuestion', 'ratingBad', 'ratingOkay', 'ratingGood', 'ratingButton', 'ratingThanks', 'npsQuestion', 'npsLowLabel', 'npsHighLabel', 'npsButton', 'npsThanks']
export const missing = (s: CsatSettings, k: keyof CsatSettings) => typeof s[k] === 'string' && !(s[k] as string).trim()
/** The rating's fields always block saving (every chat can end with it); NPS's only when NPS is on. */
export const hasErrors = (s: CsatSettings) => s.enabled && REQUIRED.filter((k) => k.startsWith('rating') || (s.type === 'nps' && k.startsWith('nps'))).some((k) => missing(s, k))

/** When this browser's visitor was last asked the NPS question (prototype stand-in for the contact's record). */
const NPS_ASKED_KEY = 'hot-nps-last-asked'
const DAY_MS = 86_400_000
/** Which question a chat ends with: NPS when it's on and the visitor is due, the rating otherwise. */
export function questionFor(s: CsatSettings): SurveyType {
  if (s.type !== 'nps') return 'rating'
  try {
    const last = Number(localStorage.getItem(NPS_ASKED_KEY) ?? 0)
    return !last || Date.now() - last >= s.npsPeriod * DAY_MS ? 'nps' : 'rating'
  } catch { return 'nps' }
}
export function markNpsAsked() { try { localStorage.setItem(NPS_ASKED_KEY, String(Date.now())) } catch { /* ignore */ } }
/** Lets the prototype ask NPS again straight away. */
export function resetNpsAsked() { try { localStorage.removeItem(NPS_ASKED_KEY) } catch { /* ignore */ } }

export type NpsGroup = 'promoter' | 'passive' | 'detractor'
export const npsGroup = (score: number): NpsGroup => (score >= 9 ? 'promoter' : score >= 7 ? 'passive' : 'detractor')
export const NPS_GROUP_LABEL: Record<NpsGroup, string> = { promoter: 'Promoter', passive: 'Passive', detractor: 'Detractor' }

/** Saved settings, the draft being edited, and whether they differ. The preview shows the draft. */
const KEY = 'hot-csat-settings'

/** The last saved settings (shared with the visitor's chat in /chat-interaction), or the defaults. */
export function loadCsat(): CsatSettings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT_CSAT, ...JSON.parse(raw) } : DEFAULT_CSAT
  } catch {
    return DEFAULT_CSAT
  }
}

function saveCsat(s: CsatSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage refused: this tab still has them */ }
}

export function useCsatSettings() {
  const [saved, setSaved] = useState<CsatSettings>(loadCsat)
  const [draft, setDraft] = useState<CsatSettings>(saved)
  const set = <K extends keyof CsatSettings>(key: K, value: CsatSettings[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const dirty = (Object.keys(draft) as (keyof CsatSettings)[]).some((k) => draft[k] !== saved[k])
  return { settings: draft, saved, set, dirty, save: () => { setSaved(draft); saveCsat(draft) }, discard: () => setDraft(saved) }
}

export type CsatSettingsApi = ReturnType<typeof useCsatSettings>
