// What the contact sees: the chat card above the widget launcher (Screen C), the NPS email and the survey page (Screen D).
// The 0 to 10 scale is neutral: all eleven buttons look the same until one is picked.
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Button } from '../../components/Button'
import { Icon } from '../../icons/Icon'
import { COMPANY, inboxById, promptFor, questionFor } from './store'
import type { Channel, NpsSettings } from './store'
import '../SlackCsat/SlackCsatPage.css'
import './omni-nps.css'

export const COMMENT_MAX = 1000
const SCORES = Array.from({ length: 11 }, (_, i) => i)

/** The eleven score buttons with the end labels. Wraps to 0–5 and 6–10 when its container is narrow. */
export function Scale({ value, onPick, labelledBy }: { value: number | null; onPick: (n: number) => void; labelledBy: string }) {
  return (
    <div className="on-scale">
      <div className="on-scale__row" role="radiogroup" aria-labelledby={labelledBy}>
        {SCORES.map((n) => (
          <button
            key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} out of 10`}
            className={`on-scale__btn${value === n ? ' on-scale__btn--on' : ''}`} onClick={() => onPick(n)}
          >{n}</button>
        ))}
      </div>
      <div className="on-scale__ends" aria-hidden><span>Not likely</span><span>Very likely</span></div>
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
            {phase === 'thanks' ? <p className="on-thanks">{s.thanks}</p> : (
              <>
                <p className="on-q on-chatcard__q" id="on-card-q">{questionFor(s, 'chat')}</p>
                <Scale value={score} onPick={pick} labelledBy="on-card-q" />
                {score !== null && s.askComment && (
                  <>
                    <Comment s={s} score={score} value={comment} onChange={setComment} id="on-card-comment" />
                    <div className="on-actions">
                      <Button variant="ghost" size="sm" onClick={() => finish('')}>Skip</Button>
                      <Button variant="primary" size="sm" disabled={!comment.trim()} onClick={() => finish(comment.trim())}>Send</Button>
                    </div>
                  </>
                )}
                {score !== null && !s.askComment && <p className="on-thanks on-thanks--inline">{s.thanks}</p>}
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

/** Screen D: the NPS email, a new email (not a reply). Each number opens the survey page with that score saved. */
export function EmailSurvey({ s, name = 'Meera', to = 'meera@rivermill.com', onPick }: { s: NpsSettings; name?: string; to?: string; onPick?: (n: number) => void }) {
  const from = inboxById(s.sendFrom)
  return (
    <div className="on-mail" aria-label="Email">
      <div className="on-mail__head">
        <span className="on-mail__subject">{s.subject}</span>
        <span className="on-mail__from"><span className="on-mail__avatar" aria-hidden>{COMPANY[0]}</span><span><b>{COMPANY} · {from.name}</b> &lt;{from.email}&gt;<br /><span className="on-mail__to">to {to}</span></span></span>
      </div>
      <div className="on-mail__body">
        <p>Hi {name},</p>
        <p>We’d love to know how we’re doing.</p>
        <p className="on-q" id="on-mail-q">{questionFor(s, 'email')}</p>
        <Scale value={null} onPick={(n) => onPick?.(n)} labelledBy="on-mail-q" />
        <p className="on-mail__foot">This survey closes in 7 days.</p>
      </div>
    </div>
  )
}

/** Slack: a message to the contact in the Slack inbox's channel. Each number opens the survey page with that score saved. */
export function SlackSurvey({ s, handle = 'lena', onPick }: { s: NpsSettings; handle?: string; onPick?: (n: number) => void }) {
  return (
    <div className="scs-thread on-slack" aria-label="Slack message">
      <div className="scs-thread__head"><span className="scs-thread__title"># customer-slack</span></div>
      <div className="scs-thread__body">
        <div className="scs-msg">
          <span className="scs-person on-slack__bot" aria-hidden="true"><Icon name="bot" size={16} /></span>
          <div className="scs-msg__main">
            <div className="scs-msg__top"><span className="scs-msg__name">Hiver Omni</span><span className="scs-msg__badge">APP</span><span className="scs-msg__time">just now</span></div>
            <span className="scs-msg__text" id="on-slack-q">@{handle} We’d love to know how we’re doing. {questionFor(s, 'slack')}</span>
            <div className="on-slack__actions"><Scale value={null} onPick={(n) => onPick?.(n)} labelledBy="on-slack-q" /></div>
            <span className="on-mail__foot">This survey closes in 7 days.</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export type PageState = 'answering' | 'thanks' | 'expired'

/** Screen D: the survey page opened from the email or Slack, with the clicked score already saved. */
export function SurveyPage({ s, channel = 'email', state, initialScore = 8, onScore, onComment, onDone }: AnswerProps & { channel?: Channel; state: PageState; initialScore?: number | null; onDone?: () => void }) {
  const [score, setScore] = useState<number | null>(initialScore)
  const [comment, setComment] = useState('')
  return (
    <div className="on-page">
      <div className="on-page__brand">{COMPANY}</div>
      <div className="on-page__card">
        {state === 'expired' ? <p className="on-page__closed">This survey has closed.</p> : state === 'thanks' ? <p className="on-thanks">{s.thanks}</p> : (
          <>
            <p className="on-q" id="on-page-q">{questionFor(s, channel)}</p>
            <Scale value={score} onPick={(n) => { setScore(n); onScore?.(n) }} labelledBy="on-page-q" />
            {score !== null && <p className="on-page__saved"><Icon name="tick" size={14} />Your score is saved.</p>}
            {score === null ? null : s.askComment ? (
              <>
                <Comment s={s} score={score} value={comment} onChange={setComment} id="on-page-comment" />
                <Button variant="primary" size="sm" className="on-page__submit" onClick={() => { onComment?.(score, comment.trim()); onDone?.() }}>Submit</Button>
              </>
            ) : <p className="on-thanks on-thanks--inline">{s.thanks}</p>}
          </>
        )}
      </div>
    </div>
  )
}
