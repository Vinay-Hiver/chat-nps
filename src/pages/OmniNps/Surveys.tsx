// What the contact sees on each channel: the chat card above the widget launcher, the NPS email, the Slack message,
// the WhatsApp template, the SMS, and the survey page that the email and SMS links open.
// The 0 to 10 scale is neutral: all eleven buttons look the same until one is picked.
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Button } from '../../components/Button'
import { Icon } from '../../icons/Icon'
import { COMPANY, INBOXES, SUBJECT, groupOf, inboxById, promptFor, thanksFor } from './store'
import type { Inbox, NpsSettings } from './store'
import '../SlackCsat/SlackCsatPage.css'
import './omni-nps.css'

export const COMMENT_MAX = 1000
const SCORES = Array.from({ length: 11 }, (_, i) => i)

/** The eleven score buttons with the end labels. Wraps to 0–5 and 6–10 when its container is narrow. */
/** Opens and closes its content by animating the height, so what follows a pick doesn't jump in. */
function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(open)
  useEffect(() => {
    if (open) {
      setMounted(true)
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(r)
    }
    setShown(false)
    const t = setTimeout(() => setMounted(false), 280)
    return () => clearTimeout(t)
  }, [open])
  if (!mounted) return null
  return <div className={`on-collapse${shown ? ' on-collapse--open' : ''}`}><div className="on-collapse__clip">{children}</div></div>
}

export function Scale({ s, value, onPick, labelledBy }: { s: NpsSettings; value: number | null; onPick: (n: number) => void; labelledBy: string }) {
  return (
    <div className="on-scale">
      <div className="on-scale__row" role="radiogroup" aria-labelledby={labelledBy}>
        {SCORES.map((n) => (
          <button
            key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} out of 10`}
            className={`on-scale__btn on-scale__btn--${groupOf(n)}${value === n ? ' on-scale__btn--on' : ''}`} onClick={() => onPick(n)}
          >{n}</button>
        ))}
      </div>
      <div className="on-scale__ends" aria-hidden><span>{s.lowLabel}</span><span>{s.highLabel}</span></div>
    </div>
  )
}

/** The comment box with that score's prompt and a countdown from 1,000 characters. */
function Comment({ s, score, value, onChange, id }: { s: NpsSettings; score: number; value: string; onChange: (v: string) => void; id: string }) {
  return (
    <div className="on-comment">
      <label className="on-comment__label" htmlFor={id}>{promptFor(s, score)}</label>
      <textarea id={id} className="on-comment__box" value={value} maxLength={COMMENT_MAX} rows={4} onChange={(e) => onChange(e.target.value)} />
      <span className="on-comment__count">{COMMENT_MAX - value.length} characters left</span>
    </div>
  )
}

type AnswerProps = { s: NpsSettings; onScore?: (n: number) => void; onComment?: (score: number, comment: string) => void }

/**
 * Screen C: a mock customer website with the Omni widget launcher. When the contact is due on chat, a small card sits
 * just above the launcher. It doesn't open the widget, cover the page or block scrolling, and it can be closed.
 */
export function ChatCard({ s, onScore, onComment, onShown }: AnswerProps & { onShown?: () => void; name?: string }) {
  const [score, setScore] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [phase, setPhase] = useState<'ask' | 'thanks' | 'gone'>('ask')
  // The card counts as shown once it appears.
  useEffect(() => { onShown?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase !== 'thanks') return; const t = setTimeout(() => setPhase('gone'), 2400); return () => clearTimeout(t) }, [phase])
  const pick = (n: number) => { setScore(n); onScore?.(n) }
  const finish = (text: string) => { if (score !== null) onComment?.(score, text); setPhase('thanks') }
  const active = phase !== 'gone'
  const style = { '--widget-color': 'var(--primarySurfaceDefault)' } as CSSProperties
  return (
    <div className="on-site" style={style}>
      <div className="on-site__nav" aria-hidden="true">
        <span className="on-site__bar on-site__bar--logo" />
        <span className="on-site__links">
          <span className="on-site__bar on-site__bar--link" />
          <span className="on-site__bar on-site__bar--link" />
          <span className="on-site__bar on-site__bar--link" />
        </span>
        <span className="on-site__bar on-site__bar--user" />
      </div>
      <div className="on-site__page" aria-hidden="true">
        <div className="on-site__grid">{[0, 1, 2, 3].map((i) => <div key={i} className="on-site__tile"><span className="on-site__bar" /><span className="on-site__bar on-site__bar--short" /></div>)}</div>
        <div className="on-site__rows">{[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className="on-site__bar" />)}</div>
      </div>
      <div className="on-dock">
        {active && (
          <div className={`on-chatcard${phase === 'thanks' ? ' on-chatcard--fade' : ''}`} role="dialog" aria-label="Quick question">
            <button type="button" className="on-chatcard__x" aria-label="Close" onClick={() => setPhase('gone')}><Icon name="close" size={14} /></button>
            {phase === 'thanks' ? <p className="on-thanks">{thanksFor(s, score ?? 10)}</p> : (
              <>
                <p className="on-q on-chatcard__q" id="on-card-q">{s.question}</p>
                <Scale s={s} value={score} onPick={pick} labelledBy="on-card-q" />
                <Collapse open={score !== null}>
                  {score !== null && s.askComment && (
                    <div className="on-chatcard__more">
                      <Comment s={s} score={score} value={comment} onChange={setComment} id="on-card-comment" />
                      <div className="on-actions">
                        <Button variant="ghost" size="sm" onClick={() => finish('')}>Skip</Button>
                        <Button variant="primary" size="sm" disabled={!comment.trim()} onClick={() => finish(comment.trim())}>Send</Button>
                      </div>
                    </div>
                  )}
                  {score !== null && !s.askComment && <p className="on-thanks on-thanks--inline">{thanksFor(s, score)}</p>}
                </Collapse>
              </>
            )}
          </div>
        )}
        <button
          type="button"
          className="on-launcher"
          aria-label={active ? 'Close chat' : 'Open chat'}
          onClick={() => setPhase(active ? 'gone' : 'ask')}
        >
          <Icon name={active ? 'close' : 'chatsupport'} size={24} />
        </button>
      </div>
    </div>
  )
}

/** The NPS email: a new email (not a reply) from the inbox the contact last wrote to. Each number is a link to the survey page. */
export function EmailSurvey({ s, name = 'Meera', to = 'meera@rivermill.com', from = inboxById('customer-success'), onPick }: { s: NpsSettings; name?: string; to?: string; from?: Inbox; onPick?: (n: number) => void }) {
  return (
    <div className="on-mail" aria-label="Email">
      <div className="on-mail__head">
        <span className="on-mail__subject">{SUBJECT}</span>
        <span className="on-mail__from"><span className="on-mail__avatar" aria-hidden>{COMPANY[0]}</span><span><b>{COMPANY} · {from.name}</b> &lt;{from.email}&gt;<br /><span className="on-mail__to">to {to}</span></span></span>
      </div>
      <div className="on-mail__body">
        <p>Hi {name},</p>
        <p className="on-q" id="on-mail-q">{s.question}</p>
        <Scale s={s} value={null} onPick={(n) => onPick?.(n)} labelledBy="on-mail-q" />
        {/* Unsubscribing stops NPS surveys for this contact on every channel, not just email. */}
        <p className="on-mail__foot">Don’t want these surveys? <a className="on-mail__unsub" href="#" onClick={(e) => e.preventDefault()}>Unsubscribe</a></p>
      </div>
    </div>
  )
}

/** The follow-up asked after a score in Slack and WhatsApp, where the contact answers by replying. */
function followUp(s: NpsSettings, score: number) {
  return s.askComment ? promptFor(s, score) : thanksFor(s, score)
}

/** Slack: like Slack CSAT, with 0–10 number buttons in place of the 3 faces. The score is saved in Slack; the follow-up is asked in the thread. */
/** Slack shows the scores as number emojis: 0️⃣ to 9️⃣, then 🔟. */
const keycap = (n: number) => (n === 10 ? '\u{1F51F}' : `${n}\uFE0F\u20E3`)

export function SlackSurvey({ s, handle = 'lena' }: { s: NpsSettings; handle?: string }) {
  const [score, setScore] = useState<number | null>(null)
  return (
    <div className="scs-thread on-slack" aria-label="Slack message">
      <div className="scs-thread__head"><span className="scs-thread__title"># customer-slack</span></div>
      <div className="scs-thread__body">
        <div className="scs-msg">
          <span className="scs-person on-slack__bot" aria-hidden="true"><Icon name="bot" size={16} /></span>
          <div className="scs-msg__main">
            <div className="scs-msg__top"><span className="scs-msg__name">Hiver Omni</span><span className="scs-msg__badge">APP</span><span className="scs-msg__time">just now</span></div>
            <span className="scs-msg__text" id="on-slack-q">@{handle} {s.question}</span>
            <div className="on-slack__keys" role="radiogroup" aria-labelledby="on-slack-q">
              {SCORES.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={score === n} aria-label={`${n} out of 10`} className={`on-slack__key${score === n ? ' on-slack__key--on' : ''}`} onClick={() => setScore(n)}>{keycap(n)}</button>
              ))}
            </div>
            <span className="on-mail__foot">0 is {s.lowLabel.toLowerCase()}, 10 is {s.highLabel.toLowerCase()}</span>
          </div>
        </div>
        {score !== null && (
          <div className="on-slack__thread">
            <span className="on-mail__foot">Reply in thread</span>
            <span className="scs-msg__text"><b>Hiver Omni</b> Thanks, you picked {score}. {followUp(s, score)}{s.askComment ? ' Reply in this thread.' : ''}</span>
          </div>
        )}
      </div>
    </div>
  )
}

const WHATSAPP = INBOXES.find((i) => i.channel === 'whatsapp')!

/** WhatsApp: the template the admin picked, with a list to pick the score from. The follow-up comes as the next message. */
export function WhatsAppSurvey({ s }: { s: NpsSettings }) {
  const [open, setOpen] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const pick = (n: number) => { setScore(n); setOpen(false) }
  return (
    <div className="on-phone on-wa" aria-label="WhatsApp">
      <div className="on-wa__head"><span className="on-wa__avatar" aria-hidden>{COMPANY[0]}</span><span><b>{COMPANY}</b><br /><span className="on-wa__sub">{WHATSAPP.phone}</span></span></div>
      <div className="on-wa__chat">
        <div className="on-wa__msg">
          <b>{s.question}</b>
          <span className="on-wa__time">10:42</span>
          <button type="button" className="on-wa__cta" disabled={score !== null} onClick={() => setOpen(true)}><Icon name="listview" size={14} />Pick a score</button>
        </div>
        {score !== null && <div className="on-wa__msg on-wa__msg--me">{score}</div>}
        {score !== null && <div className="on-wa__msg">{followUp(s, score)}</div>}
      </div>
      {open && (
        <div className="on-wa__sheet" role="dialog" aria-label="Pick a score">
          <div className="on-wa__sheethead"><b>Pick a score</b><button type="button" className="on-chatcard__x" aria-label="Close" onClick={() => setOpen(false)}><Icon name="close" size={14} /></button></div>
          <div className="on-wa__list" role="radiogroup" aria-label="Score">
            {SCORES.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={false} className="on-wa__row" onClick={() => pick(n)}>
                <span>{n}{n === 0 ? ` · ${s.lowLabel}` : n === 10 ? ` · ${s.highLabel}` : ''}</span><span className="on-wa__radio" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** SMS: a text with a link. The link opens the survey page with no score picked. */
export function SmsSurvey({ s, onOpen }: { s: NpsSettings; onOpen?: () => void }) {
  return (
    <div className="on-phone on-sms" aria-label="SMS">
      <div className="on-sms__head"><span className="on-wa__avatar" aria-hidden>{COMPANY[0]}</span><span>{COMPANY}</span></div>
      <div className="on-sms__chat">
        <span className="on-sms__when">Text message · Today 10:42</span>
        <div className="on-sms__msg">
          {s.question}{' '}
          <button type="button" className="on-sms__link" onClick={onOpen}>acme.hvr.to/n/k3x9</button>
        </div>
        <span className="on-sms__when on-sms__when--left">Reply STOP to opt out</span>
      </div>
    </div>
  )
}

export type PageState = 'answering' | 'thanks' | 'expired'

/** The survey page opened from the email (score already saved) or the SMS link (no score yet). Shows the admin's logo and no Hiver branding. */
export function SurveyPage({ s, state, initialScore = 8, onScore, onComment, onDone }: AnswerProps & { state: PageState; initialScore?: number | null; onDone?: () => void }) {
  const [score, setScore] = useState<number | null>(initialScore)
  const [comment, setComment] = useState('')
  return (
    <div className="on-page">
      {s.logo ? <img className="on-page__logo" src={s.logo} alt={COMPANY} /> : <div className="on-page__brand">{COMPANY}</div>}
      <div className="on-page__card">
        {state === 'expired' ? <p className="on-page__closed">This survey has closed.</p> : state === 'thanks' ? <p className="on-thanks">{thanksFor(s, score ?? 8)}</p> : (
          <>
            <p className="on-q" id="on-page-q">{s.question}</p>
            <Scale s={s} value={score} onPick={(n) => { setScore(n); onScore?.(n) }} labelledBy="on-page-q" />
            {score !== null && <p className="on-page__saved"><Icon name="tick" size={14} />Your score is saved.</p>}
            {score === null ? null : s.askComment ? (
              <>
                <Comment s={s} score={score} value={comment} onChange={setComment} id="on-page-comment" />
                <Button variant="primary" size="sm" className="on-page__submit" onClick={() => { onComment?.(score, comment.trim()); onDone?.() }}>Submit</Button>
              </>
            ) : <p className="on-thanks on-thanks--inline">{thanksFor(s, score)}</p>}
          </>
        )}
      </div>
    </div>
  )
}
