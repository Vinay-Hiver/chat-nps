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
/** The channels NPS can go out on in M1. WhatsApp, SMS and voice inboxes are listed as "not available yet". */
export const NPS_CHANNELS = CHANNELS.filter((c) => c.value === 'email' || c.value === 'chat' || c.value === 'slack')

export type Inbox = { id: string; name: string; channel: Channel; email?: string; phone?: string }
export const INBOXES: Inbox[] = [
  { id: 'support', name: 'Support', channel: 'email', email: 'support@acmerobotics.com' },
  { id: 'customer-success', name: 'Customer Success', channel: 'email', email: 'success@acmerobotics.com' },
  { id: 'accounts-receivables', name: 'Billing', channel: 'email', email: 'billing@acmerobotics.com' },
  { id: 'website-chat', name: 'Website chat', channel: 'chat' },
  { id: 'customer-slack', name: 'Customer Slack channels', channel: 'slack' },
  { id: 'whatsapp-support', name: 'WhatsApp support', channel: 'whatsapp', phone: '+1 415 555 0134' },
  { id: 'sms-support', name: 'SMS support', channel: 'sms', phone: '+1 415 555 0199' },
]
export const inboxById = (id: string) => INBOXES.find((i) => i.id === id)!
export const firstInbox = (c: Channel) => INBOXES.find((i) => i.channel === c)!.id

/** Inboxes as the Inboxes picker lists them. WhatsApp, SMS and voice can't carry NPS yet. */
export const INBOX_OPTIONS: { id: string; name: string; kind: string; available: boolean }[] = [
  ...INBOXES.map((i) => ({ id: i.id, name: i.name, kind: i.channel === 'chat' ? 'Live chat' : channelLabel(i.channel), available: (['email', 'chat', 'slack'] as Channel[]).includes(i.channel) })),
  { id: 'phone-support', name: 'Phone support', kind: 'Voice', available: false },
]
/** The email subject is fixed by Hiver in M1 (a system email). */
export const SUBJECT = `Quick question from ${COMPANY}`
/** The NPS email is a reply in the contact's last email thread, so the subject is that thread's. */
export const SAMPLE_THREAD = 'SSO login failing for our team'
/** The sample agent who closed the conversation in the chat and Slack previews. */
export const SAMPLE_AGENT = 'Kavya'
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
/** Conversations older than this don't count towards who's asked or which channel. */
const ACTIVITY_DAYS = 180
/** NPS waits this long after a conversation closes, so it doesn't land right after CSAT. */
export const WAIT_DAYS = 7

export type ConditionObject = 'account' | 'contact' | 'conversation'
export type Condition = { join: 'and' | 'or'; object: ConditionObject; inbox?: string; field: string; op: string; value: string }
export const CONDITION_FIELDS: Record<'account' | 'contact', string[]> = {
  account: ['Tier', 'MRR', 'Account owner', 'Health', 'Renewal date', 'Region'],
  contact: ['Role', 'Plan', 'Region', 'Created date', 'Language'],
}
/** Conversation conditions use the chosen inbox's own custom fields. */
export const INBOX_FIELDS: Record<string, string[]> = {
  support: ['Priority', 'Product area', 'Issue type'],
  'customer-success': ['Renewal stage', 'Health check'],
  'accounts-receivables': ['Invoice type', 'Amount band'],
  'website-chat': ['Topic', 'Visitor plan'],
  'customer-slack': ['Severity', 'Request type'],
}
export const CONDITION_OPS = ['is', 'is not', 'is any of', 'contains', 'greater than', 'less than']
export const AGENTS = [
  { value: 'kavya', label: 'Kavya Rao' },
  { value: 'jon', label: 'Jon Reyes' },
  { value: 'neha', label: 'Neha Iyer' },
  { value: 'dan', label: 'Dan Brooks' },
]
export const REMINDERS = [{ value: '24h', label: '24 hours' }, { value: '48h', label: '48 hours' }, { value: '3d', label: '3 days' }, { value: 'custom', label: 'Custom' }] as const
export const EMBED_CODE = '<script src="https://omni.hiver.com/nps.js" data-workspace="acme" async></script>'
export const NPS_LINK = 'https://nps.hiver.com/acme/r/8f3k2a'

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
  /** The message after answering: one for everyone, or one per score group. */
  thanksByGroup: boolean
  thanks: string
  thanksDetractor: string
  thanksPassive: string
  thanksPromoter: string
  /** The admin's logo for the survey page, as an object URL. */
  logo: string | null
  /** Ask every N days, or once between two dates. */
  periodMode: 'days' | 'custom'
  period: number
  /** Contacts with a conversation in these inboxes can be asked. */
  inboxes: string[]
  conditions: Condition[]
  /** Send the same survey once more if there's no answer. */
  remind: boolean
  remindAfter: (typeof REMINDERS)[number]['value']
  remindDays: number
  /** Logged-in users also see NPS in the widget on these pages. */
  pageUrls: string[]
  /** The first day surveys can go out, and when they stop (never, or after a date). */
  startMode: 'now' | 'date'
  startDate: string
  stopMode: 'never' | 'date'
  stopDate: string
  /** Never asked, whatever the conditions say. */
  neverDomains: string[]
  neverAccounts: string[]
  neverContacts: string[]
  /** Channels NPS may go out on. Each contact is still asked on their last conversation's channel, if it's on. */
  channels: Channel[]
  copyWhen: 'all' | 'detractors' | 'comments'
  copyAgents: string[]
  copyEmails: string[]
}

export const DEFAULT_SETTINGS: NpsSettings = {
  enabled: false,
  question: `How likely are you to recommend ${COMPANY} to a friend or colleague?`,
  // Fixed, standard NPS end labels. Not editable for now; they come back with language support.
  lowLabel: 'Not at all likely',
  highLabel: 'Extremely likely',
  askComment: false,
  detractorPrompt: 'Sorry to hear that. What went wrong?',
  passivePrompt: 'What one thing would make it a 10?',
  promoterPrompt: 'What do you like most about us?',
  thanksByGroup: false,
  thanks: 'Thanks for your feedback. It helps us get better.',
  thanksDetractor: 'Thanks for telling us. We will use your feedback to improve.',
  thanksPassive: 'Thanks for your feedback. We are always working to get better.',
  thanksPromoter: 'Thanks for your feedback. We are glad you are happy with us.',
  logo: null,
  periodMode: 'days',
  period: 90,
  inboxes: ['support', 'customer-success', 'website-chat', 'customer-slack'],
  conditions: [],
  remind: true,
  remindAfter: '48h',
  remindDays: 5,
  pageUrls: ['app.acmerobotics.com/*', 'acmerobotics.com/pricing'],
  startMode: 'now',
  startDate: '2027-01-06',
  stopMode: 'never',
  stopDate: '2027-12-31',
  neverDomains: ['acmerobotics.com'],
  neverAccounts: [],
  neverContacts: [],
  channels: ['email', 'chat', 'slack'],
  copyWhen: 'all',
  copyAgents: ['kavya'],
  copyEmails: ['cs-leads@acmerobotics.com'],
}

/** The question as the admin wrote it. */
export const questionOf = (s: NpsSettings) => s.question

/** A sample of the contacts in the account, for "See who matches". Days are since their last conversation. */
export type AudienceContact = { id: string; name: string; email: string; account: string; tier: 'Enterprise' | 'Growth' | 'Starter'; role: string; inbox: string; channel: Channel; lastDays: number }
const ac = (id: string, name: string, email: string, account: string, tier: AudienceContact['tier'], role: string, inbox: string, channel: Channel, lastDays: number): AudienceContact => ({ id, name, email, account, tier, role, inbox, channel, lastDays })
export const AUDIENCE: AudienceContact[] = [
  ac('a1', 'Daniel Park', 'daniel@brightpath.io', 'Brightpath Labs', 'Enterprise', 'Admin', 'support', 'email', 12),
  ac('a2', 'Lucas Moreau', 'lucas@northwind.io', 'Northwind', 'Growth', 'Ops lead', 'customer-slack', 'slack', 5),
  ac('a3', 'Meera Iyer', 'meera@rivermill.com', 'Rivermill Plastics', 'Enterprise', 'Plant manager', 'support', 'email', 20),
  ac('a4', 'Tom Hale', 'tom@rivermill.com', 'Rivermill Plastics', 'Enterprise', 'Engineer', 'website-chat', 'chat', 12),
  ac('a5', 'Ana Ruiz', 'ana@northwind.io', 'Northwind', 'Growth', 'Admin', 'website-chat', 'chat', 3),
  ac('a6', 'Lena Fox', 'lena@northwind.io', 'Northwind', 'Growth', 'Analyst', 'customer-slack', 'slack', 15),
  ac('a7', 'Priya Nair', 'priya@harborfreight.co', 'Harbor Freight Co', 'Enterprise', 'Director', 'customer-success', 'email', 30),
  ac('a8', 'Omar Haddad', 'omar@harborfreight.co', 'Harbor Freight Co', 'Enterprise', 'Billing only', 'accounts-receivables', 'email', 8),
  ac('a9', 'Grace Kim', 'grace@kestrel.dev', 'Kestrel', 'Starter', 'Founder', 'website-chat', 'chat', 40),
  ac('a10', 'Jonas Berg', 'jonas@fjordline.no', 'Fjordline', 'Growth', 'IT manager', 'support', 'email', 61),
  ac('a11', 'Sofia Rossi', 'sofia@fjordline.no', 'Fjordline', 'Growth', 'Billing only', 'accounts-receivables', 'email', 22),
  ac('a12', 'Kai Moreno', 'kai@oldco.com', 'Oldco', 'Starter', 'Owner', 'support', 'email', 270),
  ac('a13', 'Hannah Lee', 'hannah@brightpath.io', 'Brightpath Labs', 'Enterprise', 'Engineer', 'customer-slack', 'slack', 9),
  ac('a14', 'Diego Alves', 'diego@cobalt.mx', 'Cobalt', 'Growth', 'Support lead', 'whatsapp-support', 'whatsapp', 9),
  ac('a15', 'Raj Patel', 'raj@acmerobotics.com', 'Acme Robotics (internal)', 'Enterprise', 'CSM', 'support', 'email', 5),
  ac('a16', 'Ella Novak', 'ella@meridian.health', 'Meridian Health', 'Enterprise', 'VP Operations', 'customer-success', 'email', 18),
  ac('a17', 'Chris Obi', 'chris@meridian.health', 'Meridian Health', 'Enterprise', 'Admin', 'website-chat', 'chat', 7),
  ac('a18', 'Mia Tanaka', 'mia@kestrel.dev', 'Kestrel', 'Starter', 'Developer', 'support', 'email', 33),
  ...generateContacts(1182),
]

/** A steady, seeded pseudo-random source, so the sample is the same on every load. */
function seeded(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/** Fills the account with believable contacts, so the counts on the NPS page are realistic. */
function generateContacts(n: number): AudienceContact[] {
  const rnd = seeded(42)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]
  const FIRST = ['Aarav', 'Abby', 'Adele', 'Ahmed', 'Alex', 'Amara', 'Ben', 'Bianca', 'Caleb', 'Carmen', 'Chen', 'Chloe', 'Dara', 'David', 'Elif', 'Emma', 'Ethan', 'Fatima', 'Felix', 'Gina', 'Hana', 'Hugo', 'Isla', 'Ivan', 'Jade', 'James', 'Jin', 'Julia', 'Karim', 'Kira', 'Leo', 'Lina', 'Luca', 'Maya', 'Mateo', 'Nadia', 'Nikhil', 'Nora', 'Oliver', 'Olga', 'Pablo', 'Priya', 'Quinn', 'Rahul', 'Rosa', 'Sam', 'Sara', 'Theo', 'Uma', 'Victor', 'Wen', 'Yara', 'Zoe']
  const LAST = ['Ahmed', 'Alvarez', 'Bauer', 'Brooks', 'Chen', 'Costa', 'Dubois', 'Evans', 'Fischer', 'Garcia', 'Gupta', 'Hansen', 'Ito', 'Jensen', 'Kaur', 'Kim', 'Kowalski', 'Lopez', 'Mehta', 'Meyer', 'Nakamura', 'Nguyen', 'Okafor', 'Olsen', 'Patel', 'Perez', 'Quinn', 'Reyes', 'Rossi', 'Sato', 'Schmidt', 'Silva', 'Singh', 'Tan', 'Torres', 'Usman', 'Varga', 'Wagner', 'Wong', 'Yilmaz', 'Zhang']
  const ACCOUNTS: [string, string, AudienceContact['tier']][] = [
    ['Aldercrest Foods', 'aldercrest.com', 'Enterprise'], ['Bluefin Logistics', 'bluefin.io', 'Growth'], ['Cedar & Pine', 'cedarpine.co', 'Starter'], ['Delta Fabrication', 'deltafab.com', 'Enterprise'],
    ['Evergreen Health', 'evergreen.health', 'Enterprise'], ['Foxglove Studio', 'foxglove.design', 'Starter'], ['Granite Works', 'graniteworks.com', 'Growth'], ['Halcyon Energy', 'halcyon.energy', 'Enterprise'],
    ['Ironbridge Bank', 'ironbridge.com', 'Enterprise'], ['Juniper Retail', 'juniper.shop', 'Growth'], ['Kitewave', 'kitewave.app', 'Starter'], ['Lumen Optics', 'lumenoptics.com', 'Growth'],
    ['Maplestone Insurance', 'maplestone.com', 'Enterprise'], ['Nimbus Cloud', 'nimbus.dev', 'Growth'], ['Orchard Labs', 'orchardlabs.ai', 'Starter'], ['Pioneer Freight', 'pioneerfreight.com', 'Growth'],
    ['Quarry Hill Mining', 'quarryhill.com', 'Enterprise'], ['Redwood Pharma', 'redwoodpharma.com', 'Enterprise'], ['Saltmarsh Media', 'saltmarsh.tv', 'Starter'], ['Tidewater Ports', 'tidewater.co', 'Growth'],
    ['Umbra Security', 'umbrasec.com', 'Growth'], ['Vantage Motors', 'vantagemotors.com', 'Enterprise'], ['Willow Education', 'willow.edu', 'Starter'], ['Xenon Semiconductors', 'xenonsemi.com', 'Enterprise'],
    ['Yellowpine Farms', 'yellowpine.farm', 'Starter'], ['Zephyr Airlines', 'zephyrair.com', 'Enterprise'], ['Copperleaf Hotels', 'copperleaf.com', 'Growth'], ['Northstar Robotics', 'northstar.ai', 'Growth'],
  ]
  const ROLES = ['Admin', 'Engineer', 'Ops lead', 'Plant manager', 'Analyst', 'Director', 'IT manager', 'Support lead', 'Developer', 'VP Operations', 'Billing only', 'Billing only']
  // Where their last conversation was, weighted roughly like a real account.
  const INBOX_MIX: [string, Channel, number][] = [['support', 'email', 38], ['customer-success', 'email', 12], ['accounts-receivables', 'email', 10], ['website-chat', 'chat', 20], ['customer-slack', 'slack', 10], ['whatsapp-support', 'whatsapp', 6], ['sms-support', 'sms', 4]]
  const total = INBOX_MIX.reduce((t, m) => t + m[2], 0)
  return Array.from({ length: n }, (_, i) => {
    const first = pick(FIRST), last = pick(LAST)
    const [account, domain, tier] = pick(ACCOUNTS)
    let r = rnd() * total, mix = INBOX_MIX[0]
    for (const m of INBOX_MIX) { if ((r -= m[2]) < 0) { mix = m; break } }
    // Most contacts wrote recently; some went quiet a long time ago.
    const lastDays = 1 + Math.floor(Math.pow(rnd(), 1.8) * 360)
    return ac(`g${i}`, `${first} ${last}`, `${first.toLowerCase()}.${last.toLowerCase()}${i % 7 === 0 ? i : ''}@${domain}`, account, tier, pick(ROLES), mix[0], mix[1], lastDays)
  })
}

const fieldValue = (c: AudienceContact, cond: Condition) =>
  cond.object === 'account' && cond.field === 'Tier' ? c.tier : cond.object === 'contact' && cond.field === 'Role' ? c.role : null
function conditionHolds(c: AudienceContact, cond: Condition) {
  const want = cond.value.trim().toLowerCase()
  const have = fieldValue(c, cond)?.toLowerCase()
  // Fields the sample has no data for, and empty values, don't narrow the list.
  if (!want || have === undefined) return true
  const list = want.split(',').map((v) => v.trim()).filter(Boolean)
  switch (cond.op) {
    case 'is': return have === want
    case 'is not': return have !== want
    case 'is any of': return list.includes(have)
    case 'contains': return have.includes(want)
    default: return true
  }
}
const matchesConditions = (c: AudienceContact, conds: Condition[]) =>
  conds.reduce<boolean | null>((acc, cond) => { const ok = conditionHolds(c, cond); return acc === null ? ok : cond.join === 'or' ? acc || ok : acc && ok }, null) ?? true

export type AudienceRow = { contact: AudienceContact; asked: boolean; reason: string }
/** Who in the sample is asked with these settings, and why or why not. */
export function audienceFor(s: NpsSettings, connected: Channel[]): AudienceRow[] {
  return AUDIENCE.map((c) => {
    const domain = c.email.split('@')[1]
    const inbox = INBOX_OPTIONS.find((i) => i.id === c.inbox)!
    const no = (reason: string): AudienceRow => ({ contact: c, asked: false, reason })
    if (s.neverContacts.includes(c.id)) return no('In Never ask: contact')
    if (s.neverAccounts.includes(c.account)) return no('In Never ask: account')
    if (s.neverDomains.includes(domain)) return no(`In Never ask: ${domain}`)
    if (c.lastDays > ACTIVITY_DAYS) return no('No conversation in the last 6 months')
    if (!s.inboxes.includes(c.inbox)) return no(inbox.available ? `Last conversation in ${inbox.name}, which isn’t chosen` : `Last conversation on ${inbox.kind}, not available yet`)
    if (!connected.includes(c.channel)) return no(`${channelLabel(c.channel)} isn’t connected`)
    if (!s.channels.includes(c.channel)) return no(`${channelLabel(c.channel)} is off, and no recent conversation on a channel that’s on`)
    if (!matchesConditions(c, s.conditions)) return no('Doesn’t match Who to ask')
    return { contact: c, asked: true, reason: `${c.tier} · ${c.role} · last wrote to ${inbox.name} ${c.lastDays} days ago` }
  })
}

export type Group = 'promoter' | 'passive' | 'detractor'
export const groupOf = (score: number): Group => (score >= 9 ? 'promoter' : score >= 7 ? 'passive' : 'detractor')
export const GROUP_LABEL: Record<Group, string> = { promoter: 'Promoter', passive: 'Passive', detractor: 'Detractor' }
export const promptFor = (s: NpsSettings, score: number) => {
  const g = groupOf(score)
  return g === 'promoter' ? s.promoterPrompt : g === 'passive' ? s.passivePrompt : s.detractorPrompt
}
export const thanksFor = (s: NpsSettings, score: number) => {
  if (!s.thanksByGroup) return s.thanks
  const g = groupOf(score)
  return g === 'promoter' ? s.thanksPromoter : g === 'passive' ? s.thanksPassive : s.thanksDetractor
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

const conv = (channel: Channel, ...days: number[]): Conversation[] => days.map((day) => ({ channel, inboxId: channel === 'email' ? 'support' : firstInbox(channel), day }))

const CONTACTS: Contact[] = [
  { id: 'meera', name: 'Meera Iyer', handle: 'meera@rivermill.com', email: 'meera@rivermill.com', account: 'Rivermill Plastics', situation: '5 emails and 1 chat in 6 months; last closed 20 days ago; never asked', firstSeen: -400, conversations: [...conv('email', -150, -110, -70, -45, -20), ...conv('chat', -90)] },
  { id: 'tom', name: 'Tom Hale', handle: 'tom@rivermill.com', email: 'tom@rivermill.com', account: 'Rivermill Plastics', situation: 'Mostly chat; NPS sent 23 days ago', firstSeen: -300, lastNps: -23, conversations: [...conv('chat', -100, -60, -35, -12), ...conv('email', -80)] },
  { id: 'ana', name: 'Ana Ruiz', handle: 'ana@northwind.io', email: 'ana@northwind.io', account: 'Northwind', situation: '4 chats and 1 email; last closed 3 days ago; asked 120 days ago', firstSeen: -500, lastNps: -120, conversations: [...conv('chat', -140, -95, -40, -3), ...conv('email', -70)] },
  { id: 'lena', name: 'Lena Fox', handle: '@lena in Slack', account: 'Northwind', situation: '3 Slack conversations; last closed 15 days ago; never asked', firstSeen: -200, conversations: conv('slack', -90, -50, -15) },
  { id: 'kai', name: 'Kai Moreno', handle: 'kai@oldco.com', email: 'kai@oldco.com', account: 'Oldco', situation: 'Last conversation 9 months ago', firstSeen: -600, conversations: conv('email', -330, -270) },
  { id: 'sam', name: 'Sam Lee', handle: 'sam@gmail.com', email: 'sam@gmail.com', situation: '2 emails; first seen 10 days ago', firstSeen: -10, conversations: conv('email', -10, -8) },
  { id: 'raj', name: 'Raj Patel', handle: 'raj@acmerobotics.com', email: 'raj@acmerobotics.com', account: 'Acme Robotics (internal)', situation: 'Internal contact (acmerobotics.com is in Never ask)', firstSeen: -700, conversations: conv('email', -30, -5) },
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

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** The conversations that count: on an included channel and inbox, within the activity window. */
function activeConversations(s: NpsSettings, c: Contact, today: number) {
  return c.conversations.filter((x) => s.inboxes.includes(x.inboxId) && (x.open || today - x.day <= ACTIVITY_DAYS))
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
export const ALL_CHANNELS: Channel[] = ['email', 'chat', 'slack']

export function check(s: NpsSettings, c: Contact, today: number, connected: Channel[] = ALL_CHANNELS): Status {
  if (c.anonymous) return { kind: 'notasked', text: 'Never asked: anonymous visitor, not a contact' }
  if (!c.email && !c.phone && !c.conversations.some((x) => x.channel === 'slack')) return { kind: 'notasked', text: 'Not asked: no verified email or phone' }
  if (!s.enabled) return { kind: 'off', text: 'Not asked: NPS is off' }
  const domain = c.email?.split('@')[1]?.toLowerCase()
  if (domain && s.neverDomains.includes(domain)) return { kind: 'notasked', text: 'Not asked: in Never ask' }
  const active = activeConversations(s, c, today)
  if (active.length === 0) return { kind: 'notasked', text: 'Not asked: no recent conversation in the chosen inboxes' }
  if (c.lastNps !== undefined && today - c.lastNps < s.period) {
    const ago = today - c.lastNps
    return { kind: 'notdue', text: `Not due: asked ${plural(ago, 'day')} ago, next in ${plural(s.period - ago, 'day')}` }
  }
  // The survey goes where the conversation happened: the channel of their latest conversation. A chat card already
  // waiting for the next visit stays on chat.
  // If the latest conversation is on a channel that's turned off for NPS, fall back to their latest conversation on a
  // channel that's on (still within the activity window). Only when there's none are they skipped this period.
  const latestAny = latestConversation(active)
  const latestOn = latestConversation(active.filter((x) => s.channels.includes(x.channel)))
  const latest = latestAny && !s.channels.includes(latestAny.channel) && latestOn ? latestOn : latestAny
  const channel: Channel | undefined = c.chatPendingSince !== undefined && connected.includes('chat') ? 'chat' : latest?.channel
  if (!channel) return { kind: 'notasked', text: 'Not asked: no conversation to follow' }
  if (!ALL_CHANNELS.includes(channel)) return { kind: 'notasked', text: `Not asked yet: NPS isn’t available on ${channelLabel(channel)} yet` }
  if (!connected.includes(channel)) return { kind: 'notasked', text: `Not asked: their latest conversation was on ${channelLabel(channel)}, which isn’t connected` }
  if (!s.channels.includes(channel)) return { kind: 'notasked', text: `Not asked: ${channelLabel(channel)} is turned off for NPS, and they have no recent conversation on a channel that’s on` }
  const how = HOW[channel]
  // An open conversation holds the survey, unless it has gone quiet.
  const holding = c.conversations.find((x) => x.open && today - x.day < OPEN_STALE_DAYS)
  if (holding) return { kind: 'waiting', text: `Waiting: open conversation on ${channelLabel(holding.channel)}, then ${how}`, channel }
  const lastClose = Math.max(...c.conversations.map((x) => x.day))
  const since = today - lastClose
  if (since < WAIT_DAYS) {
    const left = WAIT_DAYS - since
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
  /** Prototype: whether NPS is part of the account's plan. */
  onPlan: boolean
  setOnPlan: (on: boolean) => void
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
  const [onPlan, setOnPlan] = useState(true)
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
      saved, connected, setConnected, onPlan, setOnPlan, contacts, today, log, answers, results, screen,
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
        setLog((l) => [entry({ contact: nameOf(contactId), channel, outcome: `Conversation closed on ${channelLabel(channel)}`, lines: [`NPS waits ${plural(WAIT_DAYS, 'day')} after this`] }), ...l])
      },
      markShown: (send) => {
        const c = contacts.find((x) => x.id === send.contactId)
        if (!c || c.chatPendingSince === undefined) return
        setContacts((list) => list.map((x) => (x.id === send.contactId ? { ...x, lastNps: today, chatPendingSince: undefined } : x)))
        setLog((l) => [entry({ contact: c.name, channel: 'chat', outcome: 'NPS shown in the chat card', lines: ['Contact activity: NPS shown in chat', `Next NPS: in ${saved.period} days, on any channel`] }), ...l])
      },
      reset: () => { setSaved(DEFAULT_SETTINGS); setContacts(CONTACTS); setToday(0); setLog([]); setAnswers([]); setResults(null); setScreen(null); setConnected(ALL_CHANNELS); setOnPlan(true) },
      answer: (send, score, comment) => {
        const c = contacts.find((x) => x.id === send.contactId)!
        const label = `NPS ${score} · ${GROUP_LABEL[groupOf(score)]}`
        setAnswers((list) => [...list.filter((a) => a.sendId !== send.id), { sendId: send.id, contactId: c.id, channel: send.channel, score, comment, day: today }])
        setLog((l) => [entry({
          contact: c.name, channel: send.channel, outcome: `Answered: ${label}${comment ? ' with a comment' : ''}`,
          lines: [`Contact activity: ${label}${comment ? `, “${comment}”` : ''}`, `Contact panel: ${label}`, c.account ? `Account NPS: ${c.account} updated` : 'Account NPS: counts under “No account”', 'No conversation created'],
        }), ...l])
      },
    }
  }, [saved, connected, onPlan, contacts, today, log, answers, results, screen])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useNps() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useNps needs NpsProvider')
  return s
}
