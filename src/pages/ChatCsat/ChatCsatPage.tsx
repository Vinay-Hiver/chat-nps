import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from '../../icons/Icon'
import { Dropdown } from '../../components/Dropdown'
import { Popover } from '../../components/Popover'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Radio, RadioGroup } from '../../components/Radio'
import { PageBar } from '../SharedInboxes/SharedInboxesPage'
import { Switch } from '../../components/Switch'
import { Tabs } from '../../components/Tabs'
import { DEFAULT_CSAT, LIMITS, NPS_PERIODS, NPS_PERIOD_MAX, hasErrors, resetNpsAsked, useCsatSettings } from './settings'
import type { AnswerOrder, CsatSettings, CsatSettingsApi, SurveyType } from './settings'
import { SurveyPreview } from './SurveyPreview'
import '../WidgetDesign/WidgetDesignPage.css'
import '../WidgetDesignOptions/WidgetDesignOptionsPage.css'
import './ChatCsatPage.css'

type Approach = 'rule' | 'cards' | 'timeline' | 'sentence' | 'after'
const APPROACHES: { value: Approach; label: string }[] = [
  { value: 'rule', label: 'A · Pick a rule' },
  { value: 'cards', label: 'B · Two questions' },
  { value: 'timeline', label: 'C · Timeline' },
  { value: 'sentence', label: 'D · One sentence' },
  { value: 'after', label: 'E · NPS after the rating' },
]
const APPROACH_KEY = 'hot-csat-approach'
const loadApproach = (): Approach => { try { return (localStorage.getItem(APPROACH_KEY) as Approach) || 'rule' } catch { return 'rule' } }

/**
 * Admin panel > Shared Inbox > a chat inbox > CSAT (alternative: NPS when due). Every chat still ends with one question:
 * the conversation rating, except that a contact who hasn't been asked NPS within the period gets NPS instead.
 * Four ways to explain that to the admin, picked with the switcher at the top (prototype only).
 */
export function ChatCsatPage() {
  const api = useCsatSettings()
  const s = api.settings
  const npsOn = s.type === 'nps'
  // A–D ask NPS instead of the rating on the due chat; E asks it after the rating. E follows the saved setting.
  const [approach, setApproachState] = useState<Approach>(() => (s.npsMode === 'after' ? 'after' : loadApproach()))
  const setApproach = (a: Approach) => {
    setApproachState(a)
    api.set('npsMode', a === 'after' ? 'after' : 'replace')
    try { localStorage.setItem(APPROACH_KEY, a) } catch { /* ignore */ }
  }
  // Which question's text is being edited (and previewed). Only the rating when NPS is off.
  const [tab, setTab] = useState<SurveyType>('rating')
  const editing: SurveyType = npsOn ? tab : 'rating'
  const setNps = (on: boolean) => { api.set('type', on ? 'nps' : 'rating'); setTab(on ? 'nps' : 'rating') }

  const details = (
    <section className="cs-group" aria-labelledby="cs-details-title">
      <h2 className="cs-title" id="cs-details-title">Survey details</h2>
      {npsOn && (
        <div className="cs-tabs">
          <Tabs variant="filled" value={tab} onChange={(v: string) => setTab(v as SurveyType)}
            tabs={[{ value: 'rating', label: 'Conversation rating' }, { value: 'nps', label: 'NPS question' }]} />
        </div>
      )}
      {editing === 'nps' ? <NpsFields api={api} /> : <RatingFields api={api} />}
    </section>
  )

  return (
    <div className="hot-wd">
      <PageBar
        title="Customer Satisfaction Survey"
        action={<Switch checked={s.enabled} onChange={(e) => api.set('enabled', e.target.checked)} aria-label="Customer Satisfaction Survey" />}
      />
      <div className="cs-approach" role="group" aria-label="Design approach (prototype)">
        <span className="cs-approach__label">Approach</span>
        <div className="cs-tabs"><Tabs variant="filled" value={approach} onChange={(v: string) => setApproach(v as Approach)} tabs={APPROACHES} /></div>
      </div>
      <div className="hot-wd__body">
          <div className="hot-wd__form cs-form">
            {!s.enabled ? (
              <p className="wd-hint wd-hint--body">The survey is off. Visitors aren’t asked anything when a chat ends.</p>
            ) : approach === 'cards' ? (
              <QuestionCards api={api} open={editing} onOpen={setTab} setNps={setNps} />
            ) : (
              <>
                {approach === 'rule' && <RuleApproach api={api} setNps={setNps} />}
                {approach === 'timeline' && <TimelineApproach api={api} setNps={setNps} />}
                {approach === 'sentence' && <SentenceApproach api={api} setNps={setNps} />}
                {approach === 'after' && <AfterApproach api={api} setNps={setNps} />}
                <hr className="cs-divider" />
                {details}
              </>
            )}
          </div>

          <div className="hot-wd-preview cs-preview">
            {approach === 'after'
              ? <SurveyPreview key={editing} settings={s} startAt={editing} />
              : <SurveyPreview key={editing} settings={{ ...s, type: editing }} />}
          </div>
      </div>

      <div className="hot-wd__actions">
        <Button variant="primary" size="sm" disabled={!api.dirty || hasErrors(s)} onClick={api.save}>Save</Button>
      </div>
    </div>
  )
}

type ApproachProps = { api: CsatSettingsApi; setNps: (on: boolean) => void }

/** Prototype only: the visitor in /chat-interaction is remembered as asked; this makes them due again. */
const ResetLink = () => <button type="button" className="cs-reset" onClick={resetNpsAsked}>Prototype: ask NPS on the next chat again</button>

/** A · Pick a rule: two plain choices, the second with its period right under it. */
function RuleApproach({ api, setNps }: ApproachProps) {
  const npsOn = api.settings.type === 'nps'
  const days = api.settings.npsPeriod
  return (
    <section className="cs-group" aria-labelledby="cs-rule-title">
      <h2 className="cs-title" id="cs-rule-title">What should a chat end with?</h2>
      <RadioGroup name="cs-rule" value={npsOn ? 'nps' : 'rating'} onChange={(v) => setNps(v === 'nps')}>
        <Radio value="rating" label={<span className="cs-option"><span className="cs-option__title">Conversation rating</span><span className="cs-option__desc">Every chat ends with the rating, as today.</span></span>} />
        <Radio value="nps" label={<span className="cs-option"><span className="cs-option__title">Conversation rating, and NPS now and then</span><span className="cs-option__desc">A contact gets the NPS question once every {days} days instead of the rating. Their other chats still end with the rating.</span></span>} />
      </RadioGroup>
      {npsOn && <div className="cs-indent"><PeriodField api={api} /><ResetLink /></div>}
    </section>
  )
}

/** B · Two questions: one card per question. The rating is always on; NPS has its own switch and period. */
function QuestionCards({ api, open, onOpen, setNps }: ApproachProps & { open: SurveyType; onOpen: (t: SurveyType) => void }) {
  const npsOn = api.settings.type === 'nps'
  const days = api.settings.npsPeriod
  const card = (type: SurveyType, title: string, desc: string, side: ReactNode, body: ReactNode) => {
    const isOpen = open === type && (type === 'rating' || npsOn)
    return (
      <div className={`cs-qcard${isOpen ? ' cs-qcard--open' : ''}`}>
        <div className="cs-qcard__head">
          <button type="button" className="cs-qcard__toggle" aria-expanded={isOpen} disabled={type === 'nps' && !npsOn} onClick={() => onOpen(type)}>
            <Icon name={isOpen ? 'chevrondown' : 'chevronright'} size={16} />
            <span className="cs-option"><span className="cs-option__title">{title}</span><span className="cs-option__desc">{desc}</span></span>
          </button>
          {side}
        </div>
        {isOpen && <div className="cs-qcard__body">{body}</div>}
      </div>
    )
  }
  return (
    <section className="cs-group" aria-labelledby="cs-cards-title">
      <h2 className="cs-title" id="cs-cards-title">Questions asked when a chat ends</h2>
      {card('rating', 'Conversation rating', npsOn ? 'Every chat, except when the contact is due for NPS' : 'Every chat', <span className="cs-qcard__chip">Always on</span>, <RatingFields api={api} />)}
      {card('nps', 'NPS question', npsOn ? `Once every ${days} days per contact, instead of the rating` : 'Off. Turn on to ask how likely visitors are to recommend you, 0 to 10.',
        <Switch checked={npsOn} onChange={(e) => setNps(e.target.checked)} aria-label="NPS question" />,
        <><PeriodField api={api} /><ResetLink /><hr className="cs-divider" /><NpsFields api={api} /></>)}
    </section>
  )
}

/** C · Timeline: the switch and period, then one contact's chats over time showing which question each gets. */
function TimelineApproach({ api, setNps }: ApproachProps) {
  const npsOn = api.settings.type === 'nps'
  const days = api.settings.npsPeriod
  // An example contact who chats every few weeks, over two periods
  const chats = [0, 0.14, 0.4, 0.7, 1, 1.25, 1.6, 1.9].map((f) => Math.round(f * days))
  let lastNps = -Infinity
  const marks = chats.map((d) => { const nps = npsOn && d - lastNps >= days; if (nps) lastNps = d; return { d, nps } })
  return (
    <section className="cs-group" aria-labelledby="cs-tl-title">
      <div className="cs-nps-card">
        <div className="cs-nps-card__top">
          <span className="cs-option">
            <span className="cs-option__title">Ask the NPS question now and then</span>
            <span className="cs-option__desc">Chats end with the conversation rating. With this on, a contact gets NPS instead, at most once in the period below.</span>
          </span>
          <Switch checked={npsOn} onChange={(e) => setNps(e.target.checked)} aria-label="Ask the NPS question now and then" />
        </div>
        {npsOn && <div className="cs-nps-card__more"><PeriodField api={api} /><ResetLink /></div>}
      </div>
      <h2 className="cs-title cs-title--small" id="cs-tl-title">Example: one contact who chats every few weeks</h2>
      <div className="cs-tl" role="img" aria-label={marks.map((m) => `Day ${m.d}: ${m.nps ? 'NPS' : 'rating'}`).join(', ')}>
        <div className="cs-tl__track">
          {marks.map((m) => (
            <span key={m.d} className={`cs-tl__chat${m.nps ? ' cs-tl__chat--nps' : ''}`} style={{ left: `${(m.d / (2 * days)) * 100}%` }}>
              <span className="cs-tl__dot">{m.nps ? 'NPS' : '🙂'}</span>
              <span className="cs-tl__day">Day {m.d}</span>
            </span>
          ))}
        </div>
        <div className="cs-tl__legend"><span><i className="cs-tl__key cs-tl__key--nps" />NPS question</span><span><i className="cs-tl__key" />Conversation rating</span></div>
      </div>
    </section>
  )
}

/** D · One sentence: the rule written out, with the period inline. */
function SentenceApproach({ api, setNps }: ApproachProps) {
  const npsOn = api.settings.type === 'nps'
  const days = api.settings.npsPeriod
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <section className="cs-group" aria-labelledby="cs-sentence-title">
      <h2 className="cs-title" id="cs-sentence-title">What visitors are asked when a chat ends</h2>
      <div className="cs-sentence">
        <p className="cs-sentence__line"><span className="cs-sentence__n">1</span>Every chat ends with the <b>conversation rating</b>.</p>
        <div className={`cs-sentence__line${npsOn ? '' : ' cs-sentence__line--off'}`}>
          <span className="cs-sentence__n">2</span>
          <span className="cs-sentence__text">
            But once every{' '}
            <button ref={ref} type="button" className="cs-sentence__pick" disabled={!npsOn} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {days} days <Icon name={open ? 'chevrontop' : 'chevrondown'} size={14} />
            </button>{' '}
            per contact, ask the <b>NPS question</b> instead.
          </span>
          <Switch checked={npsOn} onChange={(e) => setNps(e.target.checked)} aria-label="Ask the NPS question once in a while" />
        </div>
        <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref}>
          <Dropdown variant="radio" value={String(days)} options={NPS_PERIODS.map((d) => ({ value: String(d), label: `${d} days${d === 90 ? ' (recommended)' : ''}` }))}
            onChange={(v: string | string[]) => { api.set('npsPeriod', Number(Array.isArray(v) ? v[0] : v)); setOpen(false) }} />
        </Popover>
        {npsOn && <ResetLink />}
      </div>
    </section>
  )
}

/**
 * E · NPS after the rating: two steps. Every chat ends with the rating; when the contact is due, NPS follows as a
 * second, skippable step once the rating is submitted.
 */
function AfterApproach({ api, setNps }: ApproachProps) {
  const npsOn = api.settings.type === 'nps'
  const days = api.settings.npsPeriod
  return (
    <section className="cs-group" aria-labelledby="cs-after-title">
      <h2 className="cs-title" id="cs-after-title">What visitors are asked when a chat ends</h2>
      <ol className="cs-steps">
        <li className="cs-step">
          <span className="cs-step__n" aria-hidden="true">1</span>
          <div className="cs-step__card">
            <span className="cs-option">
              <span className="cs-option__title">Conversation rating</span>
              <span className="cs-option__desc">After every chat, as today.</span>
            </span>
            <span className="cs-qcard__chip">Always on</span>
          </div>
        </li>
        <li className={`cs-step${npsOn ? '' : ' cs-step--off'}`}>
          <span className="cs-step__n" aria-hidden="true">2</span>
          <div className="cs-step__card cs-step__card--col">
            <div className="cs-step__top">
              <span className="cs-option">
                <span className="cs-option__title">Then, the NPS question</span>
                <span className="cs-option__desc">{npsOn
                  ? `Once the rating is submitted, shown as “One more question” with Skip. At most once every ${days} days per contact.`
                  : 'Off. Turn on to follow the rating with how likely visitors are to recommend you, 0 to 10.'}</span>
              </span>
              <Switch checked={npsOn} onChange={(e) => setNps(e.target.checked)} aria-label="Then, the NPS question" />
            </div>
            {npsOn && <div className="cs-step__more"><PeriodField api={api} /><ResetLink /></div>}
          </div>
        </li>
      </ol>
    </section>
  )
}

/** NPS (Figma: Chat NPS CSAT > NPS): headline, scale order, end labels, placeholder, button and thanks. */
function NpsFields({ api }: { api: CsatSettingsApi }) {
  const s = api.settings
  return (
    <div className="cs-fields">
      <TextField api={api} k="npsQuestion" label="Headline" max={LIMITS.npsQuestion} required count={false} />
      <RadioGroup label="Rating order" required name="cs-nps-order" value={s.npsOrder} onChange={(v) => api.set('npsOrder', v as AnswerOrder)}>
        <Radio value="bad-first" label="Bad to Good" />
        <Radio value="good-first" label="Good to Bad" />
      </RadioGroup>
      <TextField api={api} k="npsLowLabel" label="Low score label" max={LIMITS.answer} required count={false} />
      <TextField api={api} k="npsHighLabel" label="High score label" max={LIMITS.answer} required count={false} />
      <TextField api={api} k="npsPlaceholder" label="Description placeholder text" max={LIMITS.placeholder} count={false} />
      <TextField api={api} k="npsButton" label="Button text" max={LIMITS.button} required count={false} />
      <TextField api={api} k="npsThanks" label="Thank you message" max={LIMITS.thanks} required count={false} />
    </div>
  )
}

/**
 * How often the same contact can be asked NPS (PRD §7: 30, 60, 90 or 180 days, default 90), or a custom number of days:
 * picking Custom shows a number field, and 10 there means 10 days.
 */
function PeriodField({ api }: { api: CsatSettingsApi }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const days = api.settings.npsPeriod
  const [custom, setCustom] = useState(!NPS_PERIODS.includes(days))
  const [draft, setDraft] = useState(String(days))
  const n = Number(draft)
  const valid = /^\d+$/.test(draft.trim()) && n >= 1 && n <= NPS_PERIOD_MAX
  return (
    <div className="wd-field cs-period">
      {/* The whole field opens the list, not just the text: the chevron and padding sit outside the input. */}
      <div ref={ref} className="cs-select-wrap cs-select-wrap--click" onClick={(e) => { if ((e.target as HTMLElement).closest('.hot-field__box')) setOpen((o) => !o) }}><Input
        label="Don’t ask the same contact again for" value={custom ? 'Custom period' : `${days} days`} readOnly
        suffix={<Icon name={open ? 'chevrontop' : 'chevrondown'} size={16} />}
        aria-haspopup="listbox" aria-expanded={open} className="cs-select"
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } }}
      /></div>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref}>
        <Dropdown
          variant="radio" value={custom ? 'custom' : String(days)}
          options={[
            ...NPS_PERIODS.map((d) => ({ value: String(d), label: `${d} days${d === 90 ? ' (recommended)' : ''}` })),
            { value: 'custom', label: 'Custom period' },
          ]}
          onChange={(v: string | string[]) => {
            const value = Array.isArray(v) ? v[0] : v
            if (value === 'custom') { setCustom(true); setDraft(String(days)) } else { setCustom(false); api.set('npsPeriod', Number(value)) }
            setOpen(false)
          }}
        />
      </Popover>
      {custom && (
        <div className="cs-select-wrap cs-period-custom">
          <Input
            aria-label="Number of days" inputMode="numeric" value={draft} suffix="days" autoFocus
            error={!valid} helperText={valid ? undefined : `Enter a whole number from 1 to ${NPS_PERIOD_MAX}`}
            onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ''); setDraft(v); const k = Number(v); if (k >= 1 && k <= NPS_PERIOD_MAX) api.set('npsPeriod', k) }}
          />
        </div>
      )}
    </div>
  )
}

type TextKey = Exclude<{ [K in keyof CsatSettings]: CsatSettings[K] extends string ? K : never }[keyof CsatSettings], 'type' | 'ratingOrder' | 'npsOrder'>

/** A text input for visitor-facing copy, with a character count and an empty-field error when required. */
function TextField({ api, k, label, max, required, helper, count = true }: { api: CsatSettingsApi; k: TextKey; label: string; max: number; required?: boolean; helper?: string; count?: boolean }) {
  const value = api.settings[k]
  const empty = required && !value.trim()
  return (
    <div className="wd-field wd-field--stretch">
      <Input
        label={required ? <>{label} <span className="cs-req">*</span></> : label} value={value} maxLength={max} suffix={count ? { count: true } : undefined} fullWidth
        placeholder={DEFAULT_CSAT[k]} error={empty} helperText={empty ? `${label} can’t be empty.` : helper}
        onChange={(e) => api.set(k, e.target.value)}
      />
    </div>
  )
}

/** Conversation rating (Figma: Chat NPS CSAT > Conversation): headline, rating order, placeholder, button and thanks. */
function RatingFields({ api }: { api: CsatSettingsApi }) {
  const s = api.settings
  return (
    <div className="cs-fields">
      <TextField api={api} k="ratingQuestion" label="Headline" max={LIMITS.question} required count={false} />
      <RadioGroup label="Rating order" required name="cs-order" value={s.ratingOrder} onChange={(v) => api.set('ratingOrder', v as AnswerOrder)}>
        <Radio value="bad-first" label="Bad to Good" />
        <Radio value="good-first" label="Good to Bad" />
      </RadioGroup>
      <TextField api={api} k="ratingPlaceholder" label="Description placeholder text" max={LIMITS.placeholder} count={false} />
      <TextField api={api} k="ratingButton" label="Button text" max={LIMITS.button} required count={false} />
      <TextField api={api} k="ratingThanks" label="Thank you message" max={LIMITS.thanks} required count={false} />
    </div>
  )
}
