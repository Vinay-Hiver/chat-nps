// Mock data for Analytics › Reports › NPS: ~140 answers in the last 12 weeks (and as many in the 12 before, for the
// change figures) across email, chat, Slack, WhatsApp and SMS. Follows the Omni NPS rules: each contact is asked at
// most once every 90 days on a single delivery channel (the channel of the contact's latest conversation), and scores do not
// depend on the delivery channel. Generated from a fixed seed so numbers stay deterministic between reloads.
import { groupOf } from './store'
import type { Channel, Group } from './store'

export const REPORT_TODAY = new Date('2026-12-09T12:00:00')
const DAY = 86_400_000
const COOLDOWN_DAYS = 90
export const WEEKS_OF_DATA = 24

export type ReportAnswer = { id: string; contactId: string; contact: string; account: string | null; channel: Channel; score: number; comment: string; date: Date }
export type ReportSend = { channel: Channel; date: Date }
export type ReportContact = { id: string; name: string; account: string | null; channel: Channel; email?: string; phone?: string; handle: string }

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const ACCOUNTS = ['Rivermill Plastics', 'Northwind', 'Brightline Foods', 'Copperleaf Energy', 'Harbor Freight Co', 'Lumen Dental', 'Oakridge Logistics', 'Pinecrest Labs', 'Quarry Steel', 'Summit Textiles', 'Tidewater Marine', 'Vantage Packaging']
const FIRST = ['Meera', 'Tom', 'Ana', 'Lena', 'Omar', 'Grace', 'Ravi', 'Chloe', 'Diego', 'Hana', 'Felix', 'Ines', 'Jonah', 'Kira', 'Liam', 'Maya', 'Nikhil', 'Olivia', 'Pedro', 'Quinn', 'Rosa', 'Sven', 'Tara', 'Umar', 'Vera', 'Wes', 'Yara', 'Zane']
const LAST = ['Iyer', 'Hale', 'Ruiz', 'Fox', 'Haddad', 'Kim', 'Menon', 'Dubois', 'Santos', 'Sato', 'Brandt', 'Costa', 'Webb', 'Novak', 'Ortiz', 'Shah', 'Reid', 'Larsen', 'Park', 'Abbott']

const COMMENTS: Record<Group, string[]> = {
  promoter: ['Support always gets back quickly and actually fixes things.', 'The team knows our setup and never makes us repeat ourselves.', 'Great product, and the people behind it are even better.', 'Fast answers make a real difference for our team.', 'Onboarding was smooth and the reports save us hours.'],
  passive: ['Good overall, but some fixes take a few days.', 'Product is solid. The billing pages are confusing.', 'Would be a 10 with better mobile support.', 'Helpful team, though follow-ups can be slow at times.'],
  detractor: ['Meter readings went missing twice this month.', 'Took a week to get a straight answer about our invoice.', 'Exports keep failing and we had to chase support.', 'Too many handoffs between people before anything happened.', 'The dashboard is slow and support didn’t have a fix.'],
}

// Per channel: weekly send target, pool size (sized for the 90-day cooldown), and response rate.
// Score odds stay uniform across all channels: the channel only delivers the survey.
const MIX: Partial<Record<Channel, { sent: number; pool: number; rate: number }>> = {
  email: { sent: 13, pool: 190, rate: 0.3 },
  chat: { sent: 9, pool: 130, rate: 0.45 },
  slack: { sent: 5, pool: 75, rate: 0.4 },
}

const PROMOTER_PROB = 0.49
const DETRACTOR_PROB = 0.19

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

function build() {
  const r = rng(42)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]

  // Build 500 unique contacts (out of 560 First×Last combinations), each assigned to a single delivery channel.
  const pairs: [string, string][] = []
  for (const f of FIRST) for (const l of LAST) pairs.push([f, l])
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[pairs[i], pairs[j]] = [pairs[j], pairs[i]]
  }

  const channelSlots: Channel[] = []
  for (const c of Object.keys(MIX) as Channel[]) {
    for (let k = 0; k < MIX[c]!.pool; k++) channelSlots.push(c)
  }

  const contacts: ReportContact[] = channelSlots.map((channel, i) => {
    const [first, last] = pairs[i]
    const name = `${first} ${last}`
    const account = i % 9 === 8 ? null : ACCOUNTS[i % ACCOUNTS.length]
    const domain = account ? `${slug(account)}.com` : 'gmail.com'
    const email = channel === 'email' ? `${slug(first)}.${slug(last)}@${domain}` : undefined
    const phone = channel === 'whatsapp' || channel === 'sms' ? `+1 415 555 ${String(1000 + i).slice(-4)}` : undefined
    const handle = email ?? phone ?? (channel === 'slack' ? `@${slug(first)} in Slack` : `${name} (Chat)`)
    return { id: `rep-${i}`, name, account, channel, email, phone, handle }
  })

  const byChannel = new Map<Channel, ReportContact[]>()
  for (const c of contacts) byChannel.set(c.channel, [...(byChannel.get(c.channel) ?? []), c])

  const lastAsked = new Map<string, number>()
  const answers: ReportAnswer[] = []
  const sends: ReportSend[] = []

  // Generate chronologically from oldest week to newest so the 90-day cooldown is always respected.
  for (let w = WEEKS_OF_DATA - 1; w >= 0; w--) {
    for (const channel of Object.keys(MIX) as Channel[]) {
      const m = MIX[channel]!
      const pool = byChannel.get(channel) ?? []
      const sent = Math.max(1, Math.round(m.sent + (r() - 0.5) * 4))
      for (let k = 0; k < sent; k++) {
        const date = new Date(REPORT_TODAY.getTime() - (w * 7 + Math.floor(r() * 7)) * DAY)
        const eligible = pool.filter((c) => {
          const prev = lastAsked.get(c.id)
          return prev === undefined || date.getTime() - prev >= COOLDOWN_DAYS * DAY
        })
        if (eligible.length === 0) continue
        const c = pick(eligible)
        lastAsked.set(c.id, date.getTime())
        sends.push({ channel, date })
        if (r() > m.rate) continue
        const x = r()
        const score = x < PROMOTER_PROB ? (r() < 0.55 ? 10 : 9) : x < PROMOTER_PROB + DETRACTOR_PROB ? pick([2, 3, 4, 5, 5, 6, 6, 0]) : (r() < 0.5 ? 7 : 8)
        answers.push({ id: `a${answers.length}`, contactId: c.id, contact: c.name, account: c.account, channel, score, comment: r() < 0.5 ? pick(COMMENTS[groupOf(score)]) : '', date })
      }
    }
  }
  return { contacts, answers, sends }
}

const DATA = build()
export const REPORT_CONTACTS = DATA.contacts
export const REPORT_ANSWERS = DATA.answers
export const REPORT_SENDS = DATA.sends
export const reportContactById = (id: string) => REPORT_CONTACTS.find((c) => c.id === id)
/** Report accounts open in Customers under this id (most of them aren't in the Customers sample data). */
export const REPORT_ACCOUNT_PREFIX = 'rep-acc:'
export const reportAccountId = (name: string) => `${REPORT_ACCOUNT_PREFIX}${name}`
export const reportAccountName = (id: string | null | undefined) =>
  id?.startsWith(REPORT_ACCOUNT_PREFIX) && REPORT_CONTACTS.some((c) => c.account === id.slice(REPORT_ACCOUNT_PREFIX.length)) ? id.slice(REPORT_ACCOUNT_PREFIX.length) : undefined
export const reportAnswersForContact = (contactId: string) =>
  REPORT_ANSWERS.filter((a) => a.contactId === contactId).sort((a, b) => b.date.getTime() - a.date.getTime())

export type Split = { promoter: number; passive: number; detractor: number; total: number }
export function splitOf(scores: number[]): Split {
  const s = { promoter: 0, passive: 0, detractor: 0, total: scores.length }
  scores.forEach((n) => { s[groupOf(n)]++ })
  return s
}
export const share = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 100))
/** NPS = the shown share of promoters minus the shown share of detractors, so the figures always add up; null with no answers. */
export const npsOf = (s: Split) => (s.total === 0 ? null : share(s.promoter, s.total) - share(s.detractor, s.total))
export const daysAgo = (n: number) => new Date(REPORT_TODAY.getTime() - n * DAY)
