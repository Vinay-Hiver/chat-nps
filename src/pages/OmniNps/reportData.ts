// Mock data for Analytics › Reports › NPS: about 120 answers in the last 12 weeks (and as many in the 12 before, for the
// change figures) across email, chat and Slack. Overall NPS is about +30, chat a little higher than email; about half
// of the answers have a comment. Generated from a fixed seed so the numbers don't move between reloads.
import { groupOf } from './store'
import type { Channel, Group } from './store'

export const REPORT_TODAY = new Date('2026-12-09T12:00:00')
const DAY = 86_400_000
export const WEEKS_OF_DATA = 24

export type ReportAnswer = { id: string; contact: string; account: string | null; channel: Channel; score: number; comment: string; date: Date }
export type ReportSend = { channel: Channel; date: Date }

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const ACCOUNTS = ['Rivermill Plastics', 'Northwind', 'Brightline Foods', 'Copperleaf Energy', 'Harbor Freight Co', 'Lumen Dental', 'Oakridge Logistics', 'Pinecrest Labs', 'Quarry Steel', 'Summit Textiles', 'Tidewater Marine', 'Vantage Packaging']
const FIRST = ['Meera', 'Tom', 'Ana', 'Lena', 'Omar', 'Grace', 'Ravi', 'Chloe', 'Diego', 'Hana', 'Felix', 'Ines', 'Jonah', 'Kira', 'Liam', 'Maya', 'Nikhil', 'Olivia', 'Pedro', 'Quinn', 'Rosa', 'Sven', 'Tara', 'Umar', 'Vera', 'Wes', 'Yara', 'Zane']
const LAST = ['Iyer', 'Hale', 'Ruiz', 'Fox', 'Haddad', 'Kim', 'Menon', 'Dubois', 'Santos', 'Sato', 'Brandt', 'Costa', 'Webb', 'Novak', 'Ortiz', 'Shah', 'Reid', 'Larsen', 'Park', 'Abbott']

const COMMENTS: Record<Group, string[]> = {
  promoter: ['Support always gets back quickly and actually fixes things.', 'The team knows our setup and never makes us repeat ourselves.', 'Great product, and the people behind it are even better.', 'Fast answers on Slack make a real difference for us.', 'Onboarding was smooth and the reports save us hours.'],
  passive: ['Good overall, but some fixes take a few days.', 'Product is solid. The billing pages are confusing.', 'Would be a 10 with better mobile support.', 'Helpful team, though answers by email can be slow.'],
  detractor: ['Meter readings went missing twice this month.', 'Took a week to get a straight answer about our invoice.', 'Exports keep failing and we had to chase support.', 'Too many handoffs between people before anything happened.', 'The dashboard is slow and support didn’t have a fix.'],
}

// Per channel: surveys sent per week, response rate, and the chance of a promoter and a detractor.
const MIX: Record<Channel, { sent: number; rate: number; promoter: number; detractor: number }> = {
  email: { sent: 13, rate: 0.3, promoter: 0.46, detractor: 0.23 },
  chat: { sent: 9, rate: 0.45, promoter: 0.53, detractor: 0.14 },
  slack: { sent: 5, rate: 0.4, promoter: 0.48, detractor: 0.18 },
}

function build() {
  const r = rng(42)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]
  // A pool of contacts, most in an account, some without one.
  const contacts = Array.from({ length: 70 }, (_, i) => {
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`
    return { name, account: i % 9 === 8 ? null : ACCOUNTS[i % ACCOUNTS.length] }
  })
  const answers: ReportAnswer[] = []
  const sends: ReportSend[] = []
  for (let w = 0; w < WEEKS_OF_DATA; w++) {
    for (const channel of ['email', 'chat', 'slack'] as Channel[]) {
      const m = MIX[channel]
      const sent = Math.max(1, Math.round(m.sent + (r() - 0.5) * 4))
      for (let k = 0; k < sent; k++) {
        const date = new Date(REPORT_TODAY.getTime() - (w * 7 + Math.floor(r() * 7)) * DAY)
        sends.push({ channel, date })
        if (r() > m.rate) continue
        const x = r()
        const score = x < m.promoter ? (r() < 0.55 ? 10 : 9) : x < m.promoter + m.detractor ? pick([2, 3, 4, 5, 5, 6, 6, 0]) : (r() < 0.5 ? 7 : 8)
        const c = pick(contacts)
        answers.push({ id: `a${answers.length}`, contact: c.name, account: c.account, channel, score, comment: r() < 0.5 ? pick(COMMENTS[groupOf(score)]) : '', date })
      }
    }
  }
  return { answers, sends }
}

const DATA = build()
export const REPORT_ANSWERS = DATA.answers
export const REPORT_SENDS = DATA.sends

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
