// Omni NPS (Product Spec: Omni NPS): account-level relationship NPS. The admin sets up one survey for the whole account;
// Hiver sends on the channel of the contact's latest conversation (connected channels only), at most once per period
// counted across all channels. An open conversation holds the survey until it closes, or goes quiet for
// OPEN_STALE_DAYS. Voice isn't used.
// Everything here is mock data held in memory: the settings, the contacts and their conversations, the prototype's
// date, the daily check that decides who is due, the log, and the answers given in the survey screens.
import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export const COMPANY = 'Acme Robotics'

export type Channel = 'email' | 'chat' | 'slack' | 'whatsapp' | 'sms'
export const CHANNELS: { value: Channel; label: string; icon: 'emailinbox' | 'chatinbox' | 'slack' | 'whatsapp' | 'sms' }[] = [
  { value: 'email', label: 'Email', icon: 'emailinbox' },
  { value: 'chat', label: 'Chat', icon: 'chatinbox' },
  { value: 'slack', label: 'Slack', icon: 'slack' },
  { value: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp' },
  { value: 'sms', label: 'SMS', icon: 'sms' },
]
export const channelLabel = (c: Channel) => CHANNELS.find((x) => x.value === c)!.label

export type Inbox = { id: string; name: string; channel: Channel; email?: string; phone?: string }
export const INBOXES: Inbox[] = [
  { id: 'customer-success', name: 'Customer Success', channel: 'email', email: 'success@acmerobotics.com' },
  { id: 'accounts-receivables', name: 'Accounts Receivables', channel: 'email', email: 'ar@acmerobotics.com' },
  { id: 'website-chat', name: 'Website chat', channel: 'chat' },
  { id: 'customer-slack', name: 'Customer Slack', channel: 'slack' },
  { id: 'whatsapp-support', name: 'WhatsApp support', channel: 'whatsapp', phone: '+1 415 555 0134' },
  { id: 'sms-support', name: 'SMS support', channel: 'sms', phone: '+1 415 555 0199' },
]
export const inboxById = (id: string) => INBOXES.find((i) => i.id === id)!
export const firstInbox = (c: Channel) => INBOXES.find((i) => i.channel === c)!.id

/** The email subject is fixed by Hiver in M1 (a system email). */
export const SUBJECT = `Quick question from ${COMPANY}`
/** Chat: if a due contact doesn't visit within this many days, the survey goes by email instead. */
export const CHAT_FALLBACK_DAYS = 14
/** An open conversation with no activity for this many days no longer holds the survey back. */
export const OPEN_STALE_DAYS = 14

/** WhatsApp templates on the connected number. Only approved ones can be picked. */
export const WHATSAPP_TEMPLATES = [
  { id: 'nps_survey_v1', status: 'approved' as const, language: 'English' },
  { id: 'nps_survey_es', status: 'approved' as const, language: 'Spanish' },
  { id: 'nps_survey_v2', status: 'pending' as const, language: 'English' },
]

export const PERIODS = [30, 60, 90, 180] as const
export const ACTIVITY_MONTHS = [3, 6, 12] as const
export const WAITS = [3, 7, 14] as const
const MONTH = 30

export type NpsSettings = {
  enabled: boolean
  question: string
  /** The labels at the two ends of the 0–10 scale. */
  lowLabel: string
  highLabel: string
  askComment: boolean
  detractorPrompt: string
  passivePrompt: string
  promoterPrompt: string
  thanks: string
  whatsappTemplate: string
  /** The admin's logo for the survey page, as an object URL. */
  logo: string | null
  activityMonths: number
  inboxMode: 'all' | 'except'
  excludedInboxes: string[]
  excludedDomains: string[]
  period: number
  waitDays: number
}

export const DEFAULT_SETTINGS: NpsSettings = {
  enabled: false,
  question: `How likely are you to recommend ${COMPANY} to a friend or colleague?`,
  lowLabel: 'Not likely',
  highLabel: 'Very likely',
  askComment: true,
  detractorPrompt: 'Sorry to hear that. What could we have done better?',
  passivePrompt: 'Thanks! What would make it a 10?',
  promoterPrompt: 'Great to hear! What do you like most?',
  thanks: 'Thanks for your feedback. It helps us do better.',
  whatsappTemplate: 'nps_survey_v1',
  logo: null,
  activityMonths: 6,
  inboxMode: 'all',
  excludedInboxes: [],
  excludedDomains: ['acmerobotics.com'],
  period: 90,
  waitDays: 7,
}

export type Group = 'promoter' | 'passive' | 'detractor'
export const groupOf = (score: number): Group => (score >= 9 ? 'promoter' : score >= 7 ? 'passive' : 'detractor')
export const GROUP_LABEL: Record<Group, string> = { promoter: 'Promoter', passive: 'Passive', detractor: 'Detractor' }
export const promptFor = (s: NpsSettings, score: number) => {
  const g = groupOf(score)
  return g === 'promoter' ? s.promoterPrompt : g === 'passive' ? s.passivePrompt : s.detractorPrompt
}

/** A support conversation. Days are counted on the prototype's clock: 0 is the first day, -20 is 20 days before it. */
export type Conversation = { channel: Channel; inboxId: string; day: number; open?: boolean }

export type Contact = {
  id: string
  name: string
  /** Email address, phone number, or the Slack handle. Empty for the anonymous visitor. */
  handle: string
  /** Verified details only: NPS is never sent to an unverified email or phone. */
  email?: string
  phone?: string
  account?: string
  situation: string
  anonymous?: boolean
  firstSeen: number
  conversations: Conversation[]
  /** The day NPS was last sent (email, Slack) or shown (chat), if ever. */
  lastNps?: number
  /** Due on chat: the day the card started waiting for the contact's next visit. */
  chatPendingSince?: number
}

const conv = (channel: Channel, ...days: number[]): Conversation[] => days.map((day) => ({ channel, inboxId: firstInbox(channel), day }))

const CONTACTS: Contact[] = [
  { id: 'meera', name: 'Meera Iyer', handle: 'meera@rivermill.com', email: 'meera@rivermill.com', account: 'Rivermill Plastics', situation: '5 emails and 1 chat in 6 months; last closed 20 days ago; never asked', firstSeen: -400, conversations: [...conv('email', -150, -110, -70, -45, -20), ...conv('chat', -90)] },
  { id: 'tom', name: 'Tom Hale', handle: 'tom@rivermill.com', email: 'tom@rivermill.com', account: 'Rivermill Plastics', situation: 'Mostly chat; NPS sent 23 days ago', firstSeen: -300, lastNps: -23, conversations: [...conv('chat', -100, -60, -35, -12), ...conv('email', -80)] },
  { id: 'ana', name: 'Ana Ruiz', handle: 'ana@northwind.io', email: 'ana@northwind.io', account: 'Northwind', situation: '4 chats and 1 email; last closed 3 days ago; asked 120 days ago', firstSeen: -500, lastNps: -120, conversations: [...conv('chat', -140, -95, -40, -3), ...conv('email', -70)] },
  { id: 'lena', name: 'Lena Fox', handle: '@lena in Slack', account: 'Northwind', situation: '3 Slack conversations; last closed 15 days ago; never asked', firstSeen: -200, conversations: conv('slack', -90, -50, -15) },
  { id: 'kai', name: 'Kai Moreno', handle: 'kai@oldco.com', email: 'kai@oldco.com', account: 'Oldco', situation: 'Last conversation 9 months ago', firstSeen: -600, conversations: conv('email', -330, -270) },
  { id: 'sam', name: 'Sam Lee', handle: 'sam@gmail.com', email: 'sam@gmail.com', situation: '2 emails; first seen 10 days ago', firstSeen: -10, conversations: conv('email', -10, -8) },
  { id: 'raj', name: 'Raj Patel', handle: 'raj@acmerobotics.com', email: 'raj@acmerobotics.com', account: 'Acme Robotics (internal)', situation: 'Excluded domain', firstSeen: -700, conversations: conv('email', -30, -5) },
  { id: 'priya', name: 'Priya Nair', handle: '+1 628 555 0142', phone: '+1 628 555 0142', account: 'Harbor Freight Co', situation: 'Phone only; 3 WhatsApp chats; last closed 12 days ago', firstSeen: -160, conversations: conv('whatsapp', -100, -40, -12) },
  { id: 'diego', name: 'Diego Alves', handle: '+1 312 555 0177', phone: '+1 312 555 0177', situation: 'Phone only; 2 texts; last closed 9 days ago', firstSeen: -90, conversations: conv('sms', -60, -9) },
  { id: 'anon', name: 'Anonymous visitor', handle: '', situation: 'Chat only, not identified', anonymous: true, firstSeen: 0, conversations: conv('chat', -2) },
]

/** One survey that a screen can answer. */
export type Send = { id: string; contactId: string; channel: Channel; day: number }
export type Answer = { sendId: string; contactId: string; channel: Channel; score: number; comment: string; day: number }
export type LogEntry = { id: number; day: number; contact: string; channel?: Channel; outcome: string; lines: string[]; send?: Send }

export type StatusKind = 'due' | 'waiting' | 'notdue' | 'notasked' | 'off'
export type Status = { kind: StatusKind; text: string; channel?: Channel; dueIn?: number }

const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i
export const isDomain = (v: string) => DOMAIN_RE.test(v.trim())
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** The conversations that count: on an included channel and inbox, within the activity window. */
function activeConversations(s: NpsSettings, c: Contact, today: number) {
  return c.conversations.filter((x) => !(s.inboxMode === 'except' && s.excludedInboxes.includes(x.inboxId)) && (x.open || today - x.day <= s.activityMonths * MONTH))
}

/** The contact's latest conversation in the window. */
function latestConversation(list: Conversation[]): Conversation | undefined {
  return [...list].sort((a, b) => b.day - a.day)[0]
}

/** Email: the inbox of the contact's latest email conversation, so the survey comes from an address they know. */
export function sendingInbox(c: Contact) {
  const last = c.conversations.filter((x) => x.channel === 'email').sort((a, b) => b.day - a.day)[0]
  return inboxById(last?.inboxId ?? firstInbox('email'))
}

export const HOW: Record<Channel, string> = { email: 'NPS by email', chat: 'the chat card', slack: 'NPS in Slack', whatsapp: 'NPS on WhatsApp', sms: 'NPS by SMS' }

/**
 * The PRD's daily check for one contact. A contact is due when they're identified, had a conversation on an included
 * channel and inbox within the activity window, have been known long enough, haven't been asked within the period,
 * have no open conversation (one quiet for OPEN_STALE_DAYS no longer counts) and none closed within the wait. The survey
 * goes on the channel of their latest conversation. Excluded domains are never asked.
 */
export const ALL_CHANNELS: Channel[] = ['email', 'chat', 'slack', 'whatsapp', 'sms']

export function check(s: NpsSettings, c: Contact, today: number, connected: Channel[] = ALL_CHANNELS): Status {
  if (c.anonymous) return { kind: 'notasked', text: 'Never asked: anonymous visitor, not a contact' }
  if (!c.email && !c.phone && !c.conversations.some((x) => x.channel === 'slack')) return { kind: 'notasked', text: 'Not asked: no verified email or phone' }
  if (!s.enabled) return { kind: 'off', text: 'Not asked: NPS is off' }
  const domain = c.email?.split('@')[1]?.toLowerCase()
  if (domain && s.excludedDomains.map((d) => d.toLowerCase()).includes(domain)) return { kind: 'notasked', text: 'Not asked: excluded domain' }
  const active = activeConversations(s, c, today)
  if (active.length === 0) return { kind: 'notasked', text: `Not asked: no conversation in the last ${s.activityMonths} months` }
  if (c.lastNps !== undefined && today - c.lastNps < s.period) {
    const ago = today - c.lastNps
    return { kind: 'notdue', text: `Not due: asked ${plural(ago, 'day')} ago, next in ${plural(s.period - ago, 'day')}` }
  }
  // The survey goes where the conversation happened: the channel of their latest conversation. A chat card already
  // waiting for the next visit stays on chat.
  const latest = latestConversation(active)
  const channel: Channel | undefined = c.chatPendingSince !== undefined && connected.includes('chat') ? 'chat' : latest?.channel
  if (!channel) return { kind: 'notasked', text: 'Not asked: no conversation to follow' }
  if (!connected.includes(channel)) return { kind: 'notasked', text: `Not asked: their latest conversation was on ${channelLabel(channel)}, which isn’t connected` }
  const how = HOW[channel]
  // An open conversation holds the survey, unless it has gone quiet.
  const holding = c.conversations.find((x) => x.open && today - x.day < OPEN_STALE_DAYS)
  if (holding) return { kind: 'waiting', text: `Waiting: open conversation on ${channelLabel(holding.channel)}, then ${how}`, channel }
  const lastClose = Math.max(...c.conversations.map((x) => x.day))
  const since = today - lastClose
  if (since < s.waitDays) {
    const left = s.waitDays - since
    return { kind: 'waiting', text: `Waiting: conversation closed ${since === 0 ? 'today' : `${plural(since, 'day')} ago`}, due in ${plural(left, 'day')}, then ${how}`, channel, dueIn: left }
  }
  if (c.chatPendingSince !== undefined) {
    return { kind: 'due', text: `Due: chat card waiting for the next visit (${plural(today - c.chatPendingSince, 'day')} so far)`, channel: 'chat' }
  }
  return { kind: 'due', text: `Due: ${how} (latest conversation: ${channelLabel(channel)}, ${dateOf(latest!.day)})`, channel }
}

/** Contacts who will be asked in the next 30 days: those due now, plus those waiting or not due whose day falls inside. */
export function estimate(s: NpsSettings, contacts: Contact[], today: number, connected: Channel[] = ALL_CHANNELS) {
  const on = { ...s, enabled: true }
  return contacts.filter((c) => {
    for (let d = today; d <= today + 30; d++) if (check(on, c, d, connected).kind === 'due') return true
    return false
  }).length
}

export type CheckRow = { contactId: string; status: Status; send?: Send }

type Store = {
  saved: NpsSettings
  /** Prototype: the channels this account has connected. Only these carry NPS. */
  connected: Channel[]
  setConnected: (c: Channel[]) => void
  save: (s: NpsSettings) => void
  setEnabled: (on: boolean) => void
  contacts: Contact[]
  today: number
  log: LogEntry[]
  answers: Answer[]
  results: CheckRow[] | null
  runCheck: () => void
  moveTime: (days: number) => void
  closeConversation: (contactId: string, channel: Channel) => void
  /** The chat card was shown (or closed): the timer starts. */
  markShown: (send: Send) => void
  reset: () => void
  answer: (send: Send, score: number, comment: string) => void
  screen: Screen | null
  openScreen: (s: Screen | null) => void
}

export type Screen = { kind: 'chat' | 'email' | 'page'; send?: Send; /** Survey page: the score clicked in the email, if any. */ score?: number }

const Ctx = createContext<Store | null>(null)
export const START = new Date('2026-12-09T12:00:00')
export const dateOf = (day: number) => new Date(START.getTime() + day * 86_400_000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export function NpsProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<NpsSettings>(DEFAULT_SETTINGS)
  const [connected, setConnected] = useState<Channel[]>(ALL_CHANNELS)
  const [contacts, setContacts] = useState<Contact[]>(CONTACTS)
  const [today, setToday] = useState(0)
  const [log, setLog] = useState<LogEntry[]>([])
  const [answers, setAnswers] = useState<Answer[]>([])
  const [results, setResults] = useState<CheckRow[] | null>(null)
  const [screen, setScreen] = useState<Screen | null>(null)

  const store = useMemo<Store>(() => {
    const entry = (e: Omit<LogEntry, 'id' | 'day'>): LogEntry => ({ ...e, id: Math.random(), day: today })
    const nameOf = (id: string) => contacts.find((c) => c.id === id)?.name ?? id
    return {
      saved, connected, setConnected, contacts, today, log, answers, results, screen,
      save: setSaved,
      setEnabled: (on) => setSaved((s) => ({ ...s, enabled: on })),
      openScreen: setScreen,
      runCheck: () => {
        const rows: CheckRow[] = []
        const entries: LogEntry[] = []
        const next = contacts.map((c) => {
          let status = check(saved, c, today, connected)
          let updated = c
          let send: Send | undefined
          if (status.kind === 'due' && status.channel) {
            // Chat: the card waits for the next visit; after the fallback days without one, it goes by email if it can.
            if (status.channel === 'chat') {
              const since = c.chatPendingSince ?? today
              if (today - since >= CHAT_FALLBACK_DAYS && c.email && connected.includes('email')) {
                send = { id: `send-${c.id}-${today}`, contactId: c.id, channel: 'email', day: today }
                updated = { ...c, lastNps: today, chatPendingSince: undefined }
                status = { kind: 'due', text: `Due: NPS by email (no chat visit in ${CHAT_FALLBACK_DAYS} days)`, channel: 'email' }
                entries.push(entry({ contact: c.name, channel: 'email', outcome: `NPS sent by email, as the chat card wasn’t seen in ${CHAT_FALLBACK_DAYS} days`, lines: [`Contact activity: NPS sent by email from ${sendingInbox(c).name}`, `Next NPS: in ${saved.period} days`], send }))
              } else {
                send = { id: `send-${c.id}-${since}`, contactId: c.id, channel: 'chat', day: today }
                updated = { ...c, chatPendingSince: since }
                if (c.chatPendingSince === undefined) entries.push(entry({ contact: c.name, channel: 'chat', outcome: 'Due on chat: the card shows on their next visit', lines: [`If they don’t visit in ${CHAT_FALLBACK_DAYS} days, it goes by email`], send }))
              }
            } else {
              send = { id: `send-${c.id}-${today}`, contactId: c.id, channel: status.channel, day: today }
              updated = { ...c, lastNps: today }
              entries.push(entry({
                contact: c.name, channel: status.channel, outcome: status.text.replace('Due: ', 'Sent: '),
                lines: [status.channel === 'email' ? `Contact activity: NPS sent by email from ${sendingInbox(c).name}` : `Contact activity: ${HOW[status.channel]} sent`, `Next NPS: in ${saved.period} days, on any channel`], send,
              }))
            }
          }
          rows.push({ contactId: c.id, status, send })
          return updated
        })
        setContacts(next)
        setResults(rows)
        setLog((l) => [entry({ contact: 'Daily check', outcome: `${rows.filter((r) => r.status.kind === 'due').length} due, ${rows.filter((r) => r.status.kind === 'waiting').length} waiting`, lines: [] }), ...entries.reverse(), ...l])
      },
      moveTime: (days) => {
        setToday((t) => t + days)
        setResults(null)
        setLog((l) => [{ id: Math.random(), day: today + days, contact: 'Prototype', outcome: `Moved forward ${plural(days, 'day')}`, lines: [] }, ...l])
      },
      closeConversation: (contactId, channel) => {
        // Closing an open conversation on that channel ends it today; otherwise a new closed one is recorded.
        setContacts((list) => list.map((c) => {
          if (c.id !== contactId) return c
          const openOne = c.conversations.find((x) => x.open && x.channel === channel)
          return { ...c, conversations: openOne ? c.conversations.map((x) => (x === openOne ? { ...x, open: false, day: today } : x)) : [...c.conversations, { channel, inboxId: firstInbox(channel), day: today }] }
        }))
        setResults(null)
        setLog((l) => [entry({ contact: nameOf(contactId), channel, outcome: `Conversation closed on ${channelLabel(channel)}`, lines: [`NPS waits ${plural(saved.waitDays, 'day')} after this`] }), ...l])
      },
      markShown: (send) => {
        const c = contacts.find((x) => x.id === send.contactId)
        if (!c || c.chatPendingSince === undefined) return
        setContacts((list) => list.map((x) => (x.id === send.contactId ? { ...x, lastNps: today, chatPendingSince: undefined } : x)))
        setLog((l) => [entry({ contact: c.name, channel: 'chat', outcome: 'NPS shown in the chat card', lines: ['Contact activity: NPS shown in chat', `Next NPS: in ${saved.period} days, on any channel`] }), ...l])
      },
      reset: () => { setSaved(DEFAULT_SETTINGS); setContacts(CONTACTS); setToday(0); setLog([]); setAnswers([]); setResults(null); setScreen(null); setConnected(ALL_CHANNELS) },
      answer: (send, score, comment) => {
        const c = contacts.find((x) => x.id === send.contactId)!
        const label = `NPS ${score} · ${GROUP_LABEL[groupOf(score)]}`
        setAnswers((list) => [...list.filter((a) => a.sendId !== send.id), { sendId: send.id, contactId: c.id, channel: send.channel, score, comment, day: today }])
        setLog((l) => [entry({
          contact: c.name, channel: send.channel, outcome: `Answered: ${label}${comment ? ' with a comment' : ''}`,
          lines: [`Contact activity: ${label}${comment ? `, “${comment}”` : ''}`, `Contact panel: ${label}`, c.account ? `Account NPS: ${c.account} updated` : 'Account NPS: counts under “No account”', 'Analytics › NPS: response added'],
        }), ...l])
      },
    }
  }, [saved, connected, contacts, today, log, answers, results, screen])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useNps() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useNps needs NpsProvider')
  return s
}
