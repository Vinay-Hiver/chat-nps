// Admin Panel › Self service › NPS. One setup for the whole account: settings on the left, sticky preview on the right.
// Four cards, in the PM's order: Survey; Audience and schedule; How it's sent; Responses and alerts.
// The admin doesn't pick a channel: each contact is asked on the channel of their last conversation.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Checkbox } from '../../components/Checkbox'
import { Dropdown } from '../../components/Dropdown'
import { Input } from '../../components/Input'
import { Modal, ModalText } from '../../components/Modal'
import { Popover } from '../../components/Popover'
import { ListIcon, ListItem } from '../../components/List'
import { Switch } from '../../components/Switch'
import { Table } from '../../components/Table'
import type { TableColumn } from '../../components/Table'
import { Tabs } from '../../components/Tabs'
import { Tag } from '../../components/Tag'
import { Textarea } from '../../components/Textarea'
import { Tooltip, TooltipBubble } from '../../components/Tooltip'
import { Icon } from '../../icons/Icon'
import {
  AGENTS, AUDIENCE, CONDITION_FIELDS, INBOXES, CONDITION_OPS, EMBED_CODE, INBOX_FIELDS, INBOX_OPTIONS, NPS_CHANNELS, NPS_LINK,
  PERIODS, REMINDERS, audienceFor, channelLabel, inboxById, useNps,
  WAIT_DAYS,
} from './store'
import type { AudienceRow, Channel, Condition, ConditionObject, NpsSettings } from './store'
import { ChatCard, EmailSurvey, SlackSurvey, SurveyPage } from './Surveys'
import type { PageState } from './Surveys'
import './NpsAdminPage.css'

type Set = <K extends keyof NpsSettings>(k: K, v: NpsSettings[K]) => void
type PreviewTab = Channel | 'page'
const QUESTION_MAX = 120
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i
const fmtDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
/** How many contacts these settings reach: the same contacts the side sheet lists. */
const estimateOf = (rows: AudienceRow[]) => rows.filter((r) => r.asked).length
const first = (v: string | string[]) => (Array.isArray(v) ? v[0] : v)

// Options that appear or go away after a choice ease open and closed instead of popping.
// Nothing animates on the page's first paint.
let revealReady = false
const LEAVE_MS = 200
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
type Phase = 'idle' | 'enter' | 'leave'
/** Keeps content mounted while it animates out; says which way it is moving. */
function useShown(show: boolean) {
  const [mounted, setMounted] = useState(show)
  const [phase, setPhase] = useState<Phase>(() => (show && revealReady && !reducedMotion() ? 'enter' : 'idle'))
  const prev = useRef(show)
  useLayoutEffect(() => {
    if (prev.current === show) return
    prev.current = show
    if (show) { setMounted(true); setPhase(reducedMotion() ? 'idle' : 'enter'); return }
    if (reducedMotion()) { setMounted(false); setPhase('idle'); return }
    setPhase('leave')
    const t = window.setTimeout(() => { setMounted(false); setPhase('idle') }, LEAVE_MS)
    return () => window.clearTimeout(t)
  }, [show])
  const onEnd = (e: React.AnimationEvent) => { if (e.target === e.currentTarget) setPhase((p) => (p === 'enter' ? 'idle' : p)) }
  return { visible: show || mounted, phase, onEnd }
}
function Reveal({ show = true, children }: { show?: boolean; children: ReactNode }) {
  const { visible, phase, onEnd } = useShown(show)
  if (!visible) return null
  return (
    <div className={`na-grow${phase === 'enter' ? ' na-grow--anim' : phase === 'leave' ? ' na-grow--leave' : ''}`} onAnimationEnd={onEnd} aria-hidden={phase === 'leave' || undefined}>
      <div className="na-grow__in">{children}</div>
    </div>
  )
}
function Pop({ show = true, children, className = '' }: { show?: boolean; children: ReactNode; className?: string }) {
  const { visible, phase, onEnd } = useShown(show)
  if (!visible) return null
  return <div className={`${className}${phase === 'enter' ? ' na-pop' : phase === 'leave' ? ' na-pop--leave' : ''}`} onAnimationEnd={onEnd}>{children}</div>
}

export function NpsAdminPage() {
  const { saved, save, setEnabled, connected, onPlan } = useNps()
  const [draft, setDraft] = useState<NpsSettings>(saved)
  const [toast, setToast] = useState<string | null>(null)
  const [preview, setPreview] = useState<PreviewTab>('email')
  const [sheet, setSheet] = useState(false)
  // The first save after NPS is turned on goes straight through; later saves confirm that sent surveys don't change.
  const [firstSave, setFirstSave] = useState(false)
  const [confirmSave, setConfirmSave] = useState(false)
  const wasOn = useRef(saved.enabled)
  useEffect(() => { if (saved.enabled && !wasOn.current) setFirstSave(true); wasOn.current = saved.enabled }, [saved.enabled])
  useEffect(() => { if (!confirmSave) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setConfirmSave(false) }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [confirmSave])
  const available = NPS_CHANNELS.map((c) => c.value).filter((c) => connected.includes(c))
  // The preview only shows channels that are connected and turned on for NPS; the survey page comes with email.
  const shown = available.filter((c) => draft.channels.includes(c))
  const hasPage = shown.includes('email')
  const tab: PreviewTab = preview === 'page' ? (hasPage ? 'page' : shown[0]) : shown.includes(preview) ? preview : shown[0]
  // The switch saves straight away; keep the draft's copy of it in step.
  useEffect(() => setDraft((d) => ({ ...d, enabled: saved.enabled })), [saved.enabled])
  useEffect(() => { const t = window.setTimeout(() => { revealReady = true }, 0); return () => { window.clearTimeout(t); revealReady = false } }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t) }, [toast])

  const set: Set = (k, v) => setDraft((d) => ({ ...d, [k]: v }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const periodBad = draft.periodMode === 'custom' && !(Number.isInteger(draft.period) && draft.period >= 1 && draft.period <= 365)
  const startDated = draft.startMode === 'date'
  const stopBad = (startDated && !draft.startDate) || (draft.stopMode === 'date' && (!draft.stopDate || (startDated && draft.stopDate <= draft.startDate)))
  const noInbox = !draft.inboxes.some((id) => { const b = INBOXES.find((x) => x.id === id); return !!b && draft.channels.includes(b.channel) && available.includes(b.channel) })
  const invalid = !draft.question.trim() || noInbox || periodBad || stopBad
  const audience = audienceFor(draft, connected)
  const on = onPlan && saved.enabled
  const doSave = () => { save(draft); setToast('NPS settings saved'); setFirstSave(false); setConfirmSave(false) }

  return (
    <div className="na">
      <header className="na-head">
        <div className="na-head__text">
          <h1 className="na-head__title">Net Promoter Score{!onPlan && <> <Tag color="yellow">Not on your plan</Tag></>}</h1>
        </div>
        <div className="na-head__side">
          <Switch size="large" checked={on} disabled={!onPlan} onChange={(e) => setEnabled(e.target.checked)} aria-label="NPS survey" />
        </div>
      </header>

      <div className="na-scroll">
        {!onPlan ? (
          <div className="na-banner na-banner--plan" role="status">
            <Icon name="info" size={16} />
            <span className="na-banner__text">NPS isn’t part of your current plan.</span>
            <Button variant="primary" size="xs">Talk to us about upgrading</Button>
            <Button variant="ghost" size="xs">Learn more</Button>
          </div>
        ) : null}
        <div className="na-cols">
          <div className="na-settings">
            <p className={`na-intro${on ? '' : ' na-intro--off'}`} inert={!on}>Ask customers how likely they are to recommend you.{' '}<a className="na-link na-link--inline" href="#" target="_blank" rel="noreferrer" onClick={e => e.preventDefault()}>Learn how NPS works<Icon name="newtab" size={14} /></a></p>
            <fieldset className={`na-fieldset${on ? '' : ' na-fieldset--off'}`} disabled={!on}>
              <SurveyCard s={draft} set={set} />
              <AudienceCard s={draft} set={set} readOnly={!on} available={available} noInbox={noInbox} matches={estimateOf(audience)} onSeeWho={() => setSheet(true)} onCopy={(what) => setToast(`${what} copied`)} />
              <SendingCard s={draft} set={set} readOnly={!on} periodBad={periodBad} stopBad={stopBad} />
              <ResponsesCard s={draft} set={set} readOnly={!on} />
            </fieldset>
          </div>
          <div className="na-side" inert={!on}>
            <Preview s={draft} tab={tab} onTab={setPreview} available={shown} hasPage={hasPage} />
          </div>
        </div>
      </div>

      <div className="na-actions" role="region" aria-label="Form actions">
        <Button variant="secondary" size="sm" disabled={!dirty} onClick={() => setDraft(saved)}>Discard</Button>
        <Button variant="primary" size="sm" disabled={!dirty || invalid || !onPlan} onClick={() => (firstSave ? doSave() : setConfirmSave(true))}>Save</Button>
      </div>

      {confirmSave && (
        <div className="na-modal" onClick={(e) => { if (e.target === e.currentTarget) setConfirmSave(false) }}>
        <Modal
          title="Save changes?" onClose={() => setConfirmSave(false)}
          actions={<><Button variant="secondary" onClick={() => setConfirmSave(false)}>Cancel</Button><Button variant="primary" onClick={doSave}>Save</Button></>}
        >
          <ModalText>Your changes apply to surveys sent from now on. Surveys already sent, and their answers, stay as they are.</ModalText>
        </Modal>
        </div>
      )}

      {sheet && <AudienceSheet rows={audience} n={estimateOf(audience)} onClose={() => setSheet(false)} />}

      {toast && <div className="na-toast" role="status"><TooltipBubble>{toast}</TooltipBubble></div>}
    </div>
  )
}

/** A card that folds from its header. */
function Card({ title, subtitle, children, note, defaultOpen = false }: { title: string; subtitle?: ReactNode; children: ReactNode; note?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  // Content is clipped only while the card opens or closes, so menus inside an open card can overflow it.
  const [moving, setMoving] = useState(false)
  const timer = useRef<number>(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const toggle = () => {
    setMoving(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMoving(false), 260)
    setOpen((o) => !o)
  }
  // A div rather than a button: the whole form sits in a fieldset that is disabled while NPS is off, and cards should still fold then.
  return (
    <section className={`na-card${open ? '' : ' na-card--closed'}`} aria-label={title}>
      <div
        className="na-card__head" role="button" tabIndex={0} aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}
      >
        <div className="na-card__headtext">
          <h2 className="na-card__title">{title}</h2>
          {subtitle && <p className="na-card__sub">{subtitle}</p>}
        </div>
        <span className="na-card__chev" aria-hidden><Icon name="chevrondown" size={16} /></span>
      </div>
      <div className={`na-card__reveal${open ? ' na-card__reveal--open' : ''}${moving ? ' na-card__reveal--moving' : ''}`} inert={!open}>
        <div className="na-card__clip">
          <div className="na-card__body">{children}</div>
          {note && <p className="na-card__note"><Icon name="info" size={14} />{note}</p>}
        </div>
      </div>
    </section>
  )
}

/** A fold inside a card: title and a one-line summary while closed, the description and content while open. */
function Fold({ title, summary, text, defaultOpen = false, children }: { title: string; summary: ReactNode; text: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  // Content is clipped only while the fold opens or closes, so menus inside it can overflow.
  const [moving, setMoving] = useState(false)
  const timer = useRef<number>(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const toggle = () => {
    setMoving(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMoving(false), 260)
    setOpen((o) => !o)
  }
  return (
    <div className={`na-fold${open ? '' : ' na-fold--closed'}`}>
      <div className="na-fold__head" role="button" tabIndex={0} aria-expanded={open} onClick={toggle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}>
        <div className="na-fold__headtext">
          <h3 className="na-sec__title">{title}</h3>
          <p className="na-sec__text">{open ? text : summary}</p>
        </div>
        <span className="na-card__chev" aria-hidden><Icon name="chevrondown" size={16} /></span>
      </div>
      <div className={`na-fold__reveal${open ? ' na-fold__reveal--open' : ''}${moving ? ' na-fold__reveal--moving' : ''}`} inert={!open}>
        <div className="na-fold__clip"><div className="na-fold__body">{children}</div></div>
      </div>
    </div>
  )
}

/** A titled group inside a card. */
function Section({ title, tip, text, flush, children }: { title?: string; tip?: string; text?: ReactNode; flush?: boolean; children: ReactNode }) {
  return (
    <div className={`na-sec${flush ? ' na-sec--flush' : ''}`}>
      {title && (
        <div className="na-sec__head">
          <h3 className="na-sec__title">{title}{tip && <Tip text={tip} />}</h3>
          {text && <p className="na-sec__text">{text}</p>}
        </div>
      )}
      {children}
    </div>
  )
}

function Tip({ text }: { text: string }) {
  return <Tooltip content={text} portal><span className="na-tip" tabIndex={0} aria-label={text}><Icon name="info" size={14} /></span></Tooltip>
}

/** A switch with a bold label and a line of explanation under it. */
function SwitchRow({ label, text, checked, onChange }: { label: string; text?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="na-swrow">
      <Switch checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="na-swrow__text"><span className="na-swrow__label">{label}</span>{text && <span className="na-swrow__sub">{text}</span>}</span>
    </label>
  )
}

const GROUPS = [
  { key: 'Detractor', label: 'Detractors (0–6)', prompt: 'detractorPrompt', thanks: 'thanksDetractor' },
  { key: 'Passive', label: 'Passives (7–8)', prompt: 'passivePrompt', thanks: 'thanksPassive' },
  { key: 'Promoter', label: 'Promoters (9–10)', prompt: 'promoterPrompt', thanks: 'thanksPromoter' },
] as const

function SurveyCard({ s, set }: { s: NpsSettings; set: Set }) {
  const empty = !s.question.trim()
  return (
    <Card defaultOpen title="Survey settings">
      <Section>
        <Input
          label="Question" required fullWidth maxLength={QUESTION_MAX} suffix={{ count: true }} value={s.question}
          onChange={(e) => set('question', e.target.value)} error={empty}
          helperText={empty ? 'The question can’t be empty.' : undefined}
        />
        <div className="na-followup">
          <Checkbox label="Ask a follow-up question, based on the score" checked={s.askComment} onChange={(e) => set('askComment', e.target.checked)} />
          <Reveal show={s.askComment}>
            <div className="na-stack na-stack--indent">
              {GROUPS.map((g) => <Input key={g.key} label={`Question for ${g.label.toLowerCase()}`} fullWidth maxLength={QUESTION_MAX} value={s[g.prompt]} onChange={(e) => set(g.prompt, e.target.value)} />)}
            </div>
          </Reveal>
        </div>
      </Section>
      <Section flush title="Thank you message">
        <Checkbox label="Different message for each group" checked={s.thanksByGroup} onChange={(e) => set('thanksByGroup', e.target.checked)} />
        <Reveal show={!s.thanksByGroup}>
          <Textarea label="Message" fullWidth rows={2} maxLength={300} value={s.thanks} onChange={(e) => set('thanks', e.target.value)} />
        </Reveal>
        <Reveal show={s.thanksByGroup}>
          <div className="na-stack">
            {GROUPS.map((g) => <Textarea key={g.key} label={`Message for ${g.label.toLowerCase()}`} fullWidth rows={2} maxLength={300} value={s[g.thanks]} onChange={(e) => set(g.thanks, e.target.value)} />)}
          </div>
        </Reveal>
      </Section>
    </Card>
  )
}

/** The one width for the form's fields. Fields that fill the card (question, domains, pages, embed code) use the full width instead. */
const FIELD_W = 280

const PERIOD_OPTIONS = [...PERIODS.map((d) => ({ value: String(d), label: d === 180 ? '6 months' : d === 90 ? '90 days (recommended)' : `${d} days` })), { value: 'custom', label: 'Custom period' }]

function AudienceCard({ s, set, readOnly, available, noInbox, matches, onSeeWho, onCopy }: { s: NpsSettings; set: Set; readOnly: boolean; available: Channel[]; noInbox: boolean; matches: number; onSeeWho: () => void; onCopy: (what: string) => void }) {
  const copy = (what: string, text: string) => { void navigator.clipboard?.writeText(text).catch(() => {}); onCopy(what) }
  const nCond = s.conditions.length
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  const neverSummary = [count(s.neverDomains.length, 'domain', 'domains'), count(s.neverAccounts.length, 'account', 'accounts'), count(s.neverContacts.length, 'contact', 'contacts')].join(' · ')
  const toggleInbox = (id: string, on: boolean) => set('inboxes', on ? [...s.inboxes, id] : s.inboxes.filter((x) => x !== id))
  return (
    <Card title="Audience and targeting">
      <Section title="Channels and inboxes" text={<>Contacts are asked on the channel of their last conversation.{' '}<a className="na-link na-link--inline" href="#" target="_blank" rel="noreferrer" onClick={e => e.preventDefault()}>How NPS is sent<Icon name="newtab" size={14} /></a></>}>
        <ul className="na-chlist">
          {NPS_CHANNELS.filter((c) => available.includes(c.value)).map((c) => {
            const chOn = s.channels.includes(c.value)
            return (
              <li key={c.value} className="na-ch">
                <div className="na-ch__main">
                  <span className="na-ch__name">{c.value === 'chat' ? 'Live chat' : c.label}</span>
                  <Reveal show={chOn}><div className="na-ch__inboxes">
                      {INBOXES.filter((b) => b.channel === c.value).map((b) => (
                        <Checkbox key={b.id} label={b.name} checked={s.inboxes.includes(b.id)} onChange={(e) => toggleInbox(b.id, e.target.checked)} />
                      ))}
                  </div></Reveal>
                  {c.value === 'chat' && (
                    <Reveal show={chOn}><div className="na-ch__pages">
                      <Input
                        label="Show on these pages" fullWidth placeholder="e.g. app.acmerobotics.com/dashboard or app.acmerobotics.com/*" tags={s.pageUrls}
                        helperText="Type a page and press Enter. Use * to match every page under a path."
                        onTagsChange={(next) => set('pageUrls', next.map((t) => t.trim()).filter((t, i, a) => t && a.indexOf(t) === i))}
                      />
                    </div></Reveal>
                  )}
                </div>
                {(() => {
                  const last = s.channels.length === 1 && chOn
                  // A disabled switch gets no hover events, so the tooltip wraps it in a span.
                  const sw = (
                    <Switch
                      checked={chOn} aria-label={`Send NPS on ${c.label}`}
                      disabled={last}
                      onChange={(e) => set('channels', e.target.checked ? [...s.channels, c.value] : s.channels.filter((x) => x !== c.value))}
                    />
                  )
                  return last ? <Tooltip content="NPS needs at least one channel." portal><span className="na-ch__sw">{sw}</span></Tooltip> : sw
                })()}
              </li>
            )
          })}
        </ul>
        <div className="na-folds">
          <Fold title="Embed code and NPS link" text="Other ways to collect responses: put the survey on any page, or share the link anywhere." summary="Embed code and NPS link">
            <div className="na-sec">
          <Input label="Embed code" fullWidth readOnly value={EMBED_CODE} action={{ label: 'Copy', onClick: () => copy('Embed code', EMBED_CODE) }} />
          <Input
            label={<span className="na-tiplabel">NPS link<Tip text="Anyone who opens it can answer. Use it in emails, docs or your app. Answers from a logged-in or known email are stored on that contact." /></span>}
            fullWidth readOnly value={NPS_LINK} action={{ label: 'Copy', onClick: () => copy('NPS link', NPS_LINK) }}
          />
            </div>
          </Fold>
        </div>
        {noInbox && <p className="na-hint na-hint--error">Choose at least one inbox.</p>}
      </Section>
      <Section title="Targeting" text="Narrow down which contacts are asked, and leave out the ones who never should be.">
      <div className="na-folds">
        <Fold defaultOpen title="Who to ask" text="Only contacts matching these conditions are asked." summary={`${nCond === 0 ? 'Everyone with a conversation in the inboxes above' : `${nCond} ${nCond === 1 ? 'condition' : 'conditions'}`} · ${matches.toLocaleString('en-US')} contacts`}>
          <div className="na-sec">
            <Conditions s={s} set={set} readOnly={readOnly} />
            <div><button type="button" className="na-link" onClick={onSeeWho}>See all {matches.toLocaleString('en-US')} contacts that match<Icon name="chevronright" size={14} /></button></div>
          </div>
        </Fold>
        <Fold title="Never ask" text="These contacts are never asked, whatever the conditions above say." summary={neverSummary}>
          <NeverAsk s={s} set={set} readOnly={readOnly} />
        </Fold>
      </div>
      </Section>
    </Card>
  )
}

const CONDITION_INBOXES = INBOX_OPTIONS.filter((i) => i.available)
/** Only the inboxes chosen in Channels and inboxes (on a channel that is turned on) can be used in a condition. */
const chosenInboxes = (s: NpsSettings) => CONDITION_INBOXES.filter((b) => s.inboxes.includes(b.id) && s.channels.includes(INBOXES.find((i) => i.id === b.id)!.channel))
const fieldsFor = (c: Condition) => (c.object === 'conversation' ? INBOX_FIELDS[c.inbox ?? 'support'] : CONDITION_FIELDS[c.object])

const inboxIcon = (kind: string) => (kind === 'Slack' ? 'slack' : kind.toLowerCase().includes('chat') ? 'chatinbox' : 'emailinbox') as 'slack' | 'chatinbox' | 'emailinbox'
const groupOf = (c: Condition) => (c.object === 'conversation' ? `inbox:${c.inbox ?? 'support'}` : c.object)
const groupName = (g: string) => (g === 'account' ? 'Account' : g === 'contact' ? 'Contact' : CONDITION_INBOXES.find((b) => `inbox:${b.id}` === g)?.name ?? '')

/**
 * The field for a condition, in one drill-in menu: first Account fields, Contact fields or an inbox, then that group's fields.
 * The control then reads "Support › Priority".
 */
function FieldPicker({ c, readOnly, inboxes, onPick }: { c: Condition; readOnly: boolean; inboxes: typeof CONDITION_INBOXES; onPick: (patch: Partial<Condition>) => void }) {
  return (
    <SelectField label="Field" hideLabel size="sm" width={240} readOnly={readOnly} text={c.field ? `${groupName(groupOf(c))} › ${c.field}` : ''} placeholder="Choose a field"
      menu={(close) => <FieldMenu current={c} inboxes={inboxes} onPick={(patch) => { onPick(patch); close() }} />} />
  )
}

function FieldMenu({ current, inboxes, onPick }: { current: Condition; inboxes: typeof CONDITION_INBOXES; onPick: (patch: Partial<Condition>) => void }) {
  const [group, setGroup] = useState<string | null>(null)
  if (!group) {
    // Built from HOT list rows so each group can show a right chevron (Dropdown options can't).
    const groups = [
      { value: 'account', label: 'Account fields', icon: 'account2' as const },
      { value: 'contact', label: 'Contact fields', icon: 'contact' as const },
      ...inboxes.map((b) => ({ value: `inbox:${b.id}`, label: b.name, icon: inboxIcon(b.kind) })),
    ]
    return (
      <div className="hot-dropdown hot-dropdown--no-actions hot-dropdown--no-search na-fieldmenu">
        <ul className="hot-dropdown__list" role="listbox" aria-label="Field groups">
          {groups.map((g, i) => (
            <li key={g.value} role="presentation" className={i === 2 ? 'na-fieldmenu__inboxes' : undefined}>
              <ListItem compact role="option" label={g.label} leading={<ListIcon name={g.icon} />} rightElement trailing="chevron" onClick={() => setGroup(g.value)} />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  const inbox = group.startsWith('inbox:') ? group.slice(6) : undefined
  const fields = inbox ? INBOX_FIELDS[inbox] : CONDITION_FIELDS[group as 'account' | 'contact']
  const selected = groupOf(current) === group ? current.field : undefined
  return (
    <Dropdown
      className="na-fieldmenu-sub" variant="radio" value={selected}
      options={[{ value: '__back', label: groupName(group), icon: 'chevronleft' }, ...fields.map((f) => ({ value: f, label: f }))]}
      onChange={(v) => {
        const field = first(v)
        if (field === '__back') return setGroup(null)
        onPick(inbox ? { object: 'conversation', inbox, field } : { object: group as ConditionObject, inbox: undefined, field })
      }}
    />
  )
}

/** "Who to ask": rows of object, (inbox,) field, operator and value, joined by AND or OR. */
function Conditions({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  const update = (i: number, patch: Partial<Condition>) => set('conditions', s.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const add = () => set('conditions', [...s.conditions, { join: 'and', object: 'contact', field: '', op: 'is', value: '' }])
  return (
    <div className="na-conds">
      {s.conditions.map((c, i) => (
        <div key={i} className="na-conds__item">
          {i > 0 && <Button variant="secondary" size="xs" className="na-conds__join" onClick={() => update(i, { join: c.join === 'and' ? 'or' : 'and' })} aria-label={`Join: ${c.join}. Click to switch.`}>{c.join.toUpperCase()}</Button>}
          <Pop className="na-cond">
            <FieldPicker c={c} readOnly={readOnly} inboxes={chosenInboxes(s)} onPick={(patch) => update(i, patch)} />
            <MiniSelect label="Operator" width={156} readOnly={readOnly || !c.field} value={c.op} options={CONDITION_OPS.map((o) => ({ value: o, label: o }))} onChange={(v) => update(i, { op: v })} />
            <div className="na-cond__value"><Input aria-label="Value" size="sm" fullWidth placeholder="Value" disabled={!c.field} value={c.value} onChange={(e) => update(i, { value: e.target.value })} /></div>
            <Button variant="ghost" size="sm" iconOnly aria-label="Remove condition" onClick={() => set('conditions', s.conditions.filter((_, j) => j !== i))}><Icon name="close" size={16} /></Button>
          </Pop>
        </div>
      ))}
      <div><Button variant="secondary" size="sm" iconLeft={<Icon name="add" size={16} />} onClick={add}>Add condition</Button></div>
      <p className="na-hint">{s.conditions.length === 0 ? 'No conditions: everyone in the inboxes above can be asked.' : 'For inbox fields, any matching conversation counts.'}</p>
    </div>
  )
}

function SendingCard({ s, set, readOnly, periodBad, stopBad }: { s: NpsSettings; set: Set; readOnly: boolean; periodBad: boolean; stopBad: boolean }) {
  const periodValue = s.periodMode === 'custom' ? 'custom' : String(s.period)
  return (
    <Card title="Schedule">
      <Section>
        <p className="na-sec__text">Each contact is asked once per period. Sends are spread across the period, so answers come in steadily.</p>
        <SelectField
          label="Ask every" text={PERIOD_OPTIONS.find((o) => o.value === periodValue)?.label ?? ''} readOnly={readOnly} width={FIELD_W}
          menu={(close) => (
            <Dropdown value={periodValue} options={PERIOD_OPTIONS}
              onChange={(v) => { const value = first(v); if (value === 'custom') set('periodMode', 'custom'); else { set('periodMode', 'days'); set('period', Number(value)) } close() }}
            />
          )}
        />
        <Reveal show={s.periodMode === 'custom'}><div className="na-range">
          <div style={{ width: FIELD_W, maxWidth: '100%' }}>
          <Input fullWidth
            label="Number of days" placeholder="1 to 365" inputMode="numeric" value={s.period ? String(s.period) : ''}
            onChange={(e) => set('period', Number(e.target.value.replace(/\D/g, '').slice(0, 3)))} error={periodBad}
            helperText={periodBad ? 'Enter a number from 1 to 365.' : undefined}
          />
          </div>
        </div></Reveal>
        <p className="na-hint">Surveys go out {WAIT_DAYS} days after a conversation closes, and never while one is open.</p>
        <StartStop s={s} set={set} readOnly={readOnly} bad={stopBad} />
      </Section>
      <div className="na-sec">
        <div className="na-folds">
          <Fold
            title="Resend unanswered surveys" text="If a contact doesn’t answer, we send the survey one more time. Only once."
            summary={s.remind ? `On · after ${s.remindAfter === 'custom' ? `${s.remindDays || 0} days` : REMINDERS.find((r) => r.value === s.remindAfter)!.label}` : 'Off'}
          >
            <div className="na-sec">
        <SwitchRow label="Resend the survey if there’s no answer" checked={s.remind} onChange={(v) => set('remind', v)} />
        <Reveal show={s.remind}><div className="na-inline">
            <SelectField
              label="Send after" text={REMINDERS.find((r) => r.value === s.remindAfter)!.label} readOnly={readOnly} width={FIELD_W}
              menu={(close) => <Dropdown value={s.remindAfter} options={REMINDERS.map((r) => ({ value: r.value, label: r.label }))} onChange={(v) => { set('remindAfter', first(v) as NpsSettings['remindAfter']); close() }} />}
            />
            <Pop show={s.remindAfter === 'custom'} className="na-inline__days">
                <Input aria-label="Days" inputMode="numeric" suffix="days" value={String(s.remindDays || '')}
                  error={!(s.remindDays >= 1 && s.remindDays <= 30)} helperText={!(s.remindDays >= 1 && s.remindDays <= 30) ? '1 to 30 days.' : undefined}
                  onChange={(e) => set('remindDays', Number(e.target.value.replace(/[^\d]/g, '')) || 0)} />
            </Pop>
        </div></Reveal>
            </div>
          </Fold>
        </div>
      </div>
    </Card>
  )
}

const COPY_WHEN = [{ value: 'all', label: 'Every response' }, { value: 'detractors', label: 'Detractors only (0–6)' }, { value: 'comments', label: 'Responses with a follow-up answer' }]

function ResponsesCard({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  const [emailError, setEmailError] = useState<string | null>(null)
  const agentText = s.copyAgents.length === 0 ? 'Choose agents' : AGENTS.filter((a) => s.copyAgents.includes(a.value)).map((a) => a.label).join(', ')
  return (
    <Card title="Survey responses" note="For anything else, use Automations. NPS score, group and date are contact fields you can use as conditions.">
      <Section title="Where responses go" text="Responses are saved on the contact and their account in Customers. No conversation is created in any inbox.">
        <div className="na-info">
          <Icon name="user" size={16} />
          <span>The contact gets the score, group, date and follow-up answer, and an entry in their Activity. The account NPS updates. If there’s no contact yet, Omni creates one.</span>
        </div>
      </Section>
      <Section title="Send a copy of each response" text="These people get responses by email, so someone can follow up.">
        <SelectField label="For" text={COPY_WHEN.find((o) => o.value === s.copyWhen)!.label} readOnly={readOnly} width={FIELD_W}
          menu={(close) => <Dropdown value={s.copyWhen} options={COPY_WHEN} onChange={(v) => { set('copyWhen', first(v) as NpsSettings['copyWhen']); close() }} />} />
        <SelectField label="Agents" text={agentText} readOnly={readOnly} width={FIELD_W}
          menu={() => <Dropdown variant="checkbox" value={s.copyAgents} options={AGENTS} onChange={(v) => set('copyAgents', Array.isArray(v) ? v : [v])} />} />
        <Input
          label="Email addresses" fullWidth placeholder="Add an email address and press Enter" tags={s.copyEmails}
          error={!!emailError} helperText={emailError ?? 'For people who aren’t agents, such as a team mailbox.'}
          onTagsChange={(next) => {
            const bad = next.find((t) => !EMAIL_RE.test(t.trim()))
            setEmailError(bad ? 'Enter a valid email address' : null)
            set('copyEmails', next.filter((t) => EMAIL_RE.test(t.trim())).map((t) => t.trim().toLowerCase()).filter((t, i, a) => a.indexOf(t) === i))
          }}
        />
      </Section>
    </Card>
  )
}

/** A read-only Input that opens a Dropdown right under the field; the whole field is clickable. The helper sits below, outside the anchor. */
function SelectField({ label, hideLabel, helper, text, placeholder, menu, readOnly, width, size }: { label: string; hideLabel?: boolean; helper?: string; text: string; placeholder?: string; menu: (close: () => void) => ReactNode; readOnly?: boolean; width: number; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className="na-select" style={{ width }}>
      <div ref={ref} onClick={(e) => { if (!readOnly && (e.target as HTMLElement).closest('.hot-field__box')) setOpen((o) => !o) }}>
        <Input
          label={hideLabel ? undefined : label} aria-label={hideLabel ? label : undefined} value={text} placeholder={placeholder} readOnly fullWidth size={size} title={text || undefined}
          suffix={<Icon name={open ? 'chevrontop' : 'chevrondown'} size={16} />} aria-haspopup="listbox" aria-expanded={open}
          onKeyDown={(e) => { if (!readOnly && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); setOpen(true) } }}
        />
      </div>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} matchAnchorWidth>{menu(() => setOpen(false))}</Popover>
      {helper && <p className="na-select__help">{helper}</p>}
    </div>
  )
}

/** A small single-choice select for condition rows. */
function MiniSelect({ label, value, options, onChange, width, readOnly }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; width: number; readOnly: boolean }) {
  return (
    <SelectField label={label} hideLabel size="sm" width={width} readOnly={readOnly} text={options.find((o) => o.value === value)?.label ?? value}
      menu={(close) => <Dropdown value={value} options={options} onChange={(v) => { onChange(first(v)); close() }} />} />
  )
}

const PAGE_STATES: { value: PageState; label: string }[] = [{ value: 'answering', label: 'Answering' }, { value: 'thanks', label: 'Thank-you' }, { value: 'expired', label: 'Expired' }]

/** Switches the survey page between its states. It floats in the corner of the preview, so the header never changes height. */
function PageStateMenu({ value, onChange }: { value: PageState; onChange: (v: PageState) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className="na-preview__state" ref={ref}>
      <Button variant="secondary" size="sm" iconRight={<Icon name={open ? 'chevrontop' : 'chevrondown'} size={16} />} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="na-preview__statekey">State</span> {PAGE_STATES.find((o) => o.value === value)!.label}
      </Button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} placement="bottom-end">
        <div className="na-preview__menu">
          <Dropdown value={value} options={PAGE_STATES} onChange={(v) => { onChange(first(v) as PageState); setOpen(false) }} />
        </div>
      </Popover>
    </div>
  )
}

/** The sticky preview: a tab per available channel plus the Hiver survey page. */
function Preview({ s, tab, onTab, available, hasPage }: { s: NpsSettings; tab: PreviewTab; onTab: (t: PreviewTab) => void; available: Channel[]; hasPage: boolean }) {
  const [pageState, setPageState] = useState<PageState>('answering')
  const [pageScore, setPageScore] = useState<number | null>(8)
  const openPage = (score: number | null) => { setPageScore(score); setPageState('answering'); onTab('page') }
  return (
    <section className="na-preview" aria-label="Preview">
      <div className="na-preview__head">
        <span className="na-label">Customer preview</span>
      </div>
      {/* With one channel and no survey page there is nothing to switch between. */}
      {available.length + (hasPage ? 1 : 0) > 1 && (
        <div className="na-preview__bar">
          <Tabs
            variant="filled"
            tabs={[...NPS_CHANNELS.filter((c) => available.includes(c.value)).map((c) => ({ value: c.value, label: c.value === 'chat' ? 'Live chat' : c.label })), ...(hasPage ? [{ value: 'page', label: 'Survey page' }] : [])]}
            value={tab} onChange={(v) => onTab(v as PreviewTab)} aria-label="Preview channel"
          />
        </div>
      )}
      <div className="na-preview__frame">
        <div className={`na-preview__stage na-preview__stage--${tab}`}>
          {tab === 'chat' && <ChatCard key={`${s.askComment}`} s={s} />}
          {tab === 'email' && <EmailSurvey s={s} name="there" to="customer@example.com" from={{ ...inboxById('support'), email: 'support@example.com' }} onPick={(n) => openPage(n)} />}
          {tab === 'slack' && <SlackSurvey key={`${s.askComment}`} s={s} />}
          {tab === 'page' && <SurveyPage key={`${pageScore}-${pageState}`} s={s} state={pageState} initialScore={pageScore} onDone={() => setPageState('thanks')} />}
        </div>
        {tab === 'page' && <PageStateMenu value={pageState} onChange={setPageState} />}
      </div>
    </section>
  )
}

/** Start sending from a date; stop never, or after a date. */
function StartStop({ s, set, readOnly, bad }: { s: NpsSettings; set: Set; readOnly: boolean; bad: boolean }) {
  const startText = s.startMode === 'now' ? 'Immediately' : 'Custom date'
  const stopText = s.stopMode === 'never' ? 'Never' : 'Custom date'
  const startHint = s.startMode === 'now' ? 'First surveys go out right away.' : `First surveys go out on ${s.startDate ? fmtDay(s.startDate) : '…'}.`
  return (
    <div className="na-range na-range--wide">
      <div className="na-startstop">
        <SelectField label="Start sending from" text={startText} readOnly={readOnly} width={FIELD_W}
          menu={(close) => <Dropdown value={s.startMode} options={[{ value: 'now', label: 'Immediately' }, { value: 'date', label: 'Custom date' }]} onChange={(v) => { set('startMode', first(v) as NpsSettings['startMode']); close() }} />} />
        <Pop show={s.startMode === 'date'}><Input label="Start date" type="date" fullWidth value={s.startDate} onChange={(e) => set('startDate', e.target.value)} error={s.startMode === 'date' && !s.startDate} /></Pop>
      </div>
      <div className="na-startstop">
        <SelectField label="Stop sending" text={stopText} readOnly={readOnly} width={FIELD_W}
          menu={(close) => <Dropdown value={s.stopMode} options={[{ value: 'never', label: 'Never' }, { value: 'date', label: 'Custom date' }]} onChange={(v) => { set('stopMode', first(v) as NpsSettings['stopMode']); close() }} />} />
        <Pop show={s.stopMode === 'date'}><Input label="Last day" type="date" fullWidth value={s.stopDate} onChange={(e) => set('stopDate', e.target.value)} error={bad} /></Pop>
      </div>
      <p className={`na-hint na-hint--info${bad ? ' na-hint--error' : ''}`}>
        <Icon name="info" size={14} />
        <span>{bad ? (s.startMode === 'date' && !s.startDate ? 'Pick a start date.' : 'Pick a last day after the start date.')
          : `${startHint} ${s.stopMode === 'never' ? 'They keep going until you turn NPS off.' : `None go out after ${fmtDay(s.stopDate)}.`}`}</span>
      </p>
    </div>
  )
}

const NEVER_ACCOUNTS = [...new Set(AUDIENCE.map((c) => c.account))].map((a) => ({ value: a, label: a }))
const NEVER_CONTACTS = AUDIENCE.map((c) => ({ value: c.id, label: c.name, description: c.email }))
const listText = (ids: string[], options: { value: string; label: string }[], empty: string) => (ids.length === 0 ? empty : options.filter((o) => ids.includes(o.value)).map((o) => o.label).join(', '))

/** Never ask: domains, accounts and contacts left out whatever the conditions say. */
function NeverAsk({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  const [domainError, setDomainError] = useState<string | null>(null)
  return (
    <div className="na-sec">
      <Input
        label="Email domains" fullWidth placeholder="Type a domain and press Enter" tags={s.neverDomains}
        error={!!domainError} helperText={domainError ?? 'For example your own domain, so your team isn’t asked.'}
        onTagsChange={(next) => {
          const bad = next.find((t) => !DOMAIN_RE.test(t.trim()))
          setDomainError(bad ? `“${bad}” isn’t a domain. Use something like acmerobotics.com.` : null)
          set('neverDomains', next.filter((t) => DOMAIN_RE.test(t.trim())).map((t) => t.trim().toLowerCase()).filter((t, i, a) => a.indexOf(t) === i))
        }}
      />
      <SelectField label="Accounts" text={listText(s.neverAccounts, NEVER_ACCOUNTS, 'None')} readOnly={readOnly} width={FIELD_W}
        menu={() => <Dropdown variant="checkbox" searchable searchPlaceholder="Search accounts" value={s.neverAccounts} options={NEVER_ACCOUNTS} onChange={(v) => set('neverAccounts', Array.isArray(v) ? v : [v])} />} />
      <SelectField label="Contacts" text={listText(s.neverContacts, NEVER_CONTACTS, 'None')} readOnly={readOnly} width={FIELD_W}
        menu={() => <Dropdown variant="checkbox" searchable searchPlaceholder="Search contacts" value={s.neverContacts} options={NEVER_CONTACTS} onChange={(v) => set('neverContacts', Array.isArray(v) ? v : [v])} />} />
    </div>
  )
}

const CHANNEL_ICON: Record<Channel, 'emailinbox' | 'chatinbox' | 'slack' | 'whatsapp' | 'sms'> = { email: 'emailinbox', chat: 'chatinbox', slack: 'slack', whatsapp: 'whatsapp', sms: 'sms' }

/**
 * "See who matches": a side sheet with the sample contacts who will be asked, and those who won't and why.
 * HOT has no side sheet component, so the sheet itself is plain markup with tokens; the content uses HOT parts.
 */
const PAGE = 100
const ago = (d: number) => (d === 1 ? 'Yesterday' : d < 30 ? `${d} days ago` : d < 60 ? 'A month ago' : `${Math.round(d / 30)} months ago`)

function AudienceSheet({ rows, n, onClose: close }: { rows: AudienceRow[]; n: number; onClose: () => void }) {
  // Slides out before it unmounts.
  const [leaving, setLeaving] = useState(false)
  const onClose = useCallback(() => { setLeaving(true); setTimeout(close, 200) }, [close])
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  useEffect(() => setShown(PAGE), [query])
  const asked = rows.filter((r) => r.asked)
  const q = query.trim().toLowerCase()
  const filtered = asked.filter((r) => !q || `${r.contact.name} ${r.contact.email} ${r.contact.account}`.toLowerCase().includes(q))
  const columns: TableColumn<AudienceRow>[] = [
    { key: 'name', header: 'Name', width: '38%', render: (r) => <span className="na-who"><Avatar initial={r.contact.name[0]} size="small" /><span>{r.contact.name}</span></span> },
    { key: 'channel', header: 'Channel', width: '24%', render: (r) => <span className="na-who__ch"><Icon name={CHANNEL_ICON[r.contact.channel]} size={14} />{r.contact.channel === 'chat' ? 'Live chat' : channelLabel(r.contact.channel)}</span> },
    { key: 'account', header: 'Account', render: (r) => r.contact.account },
  ]
  return (
    <>
      <div className={`na-sheet__backdrop${leaving ? ' is-leaving' : ''}`} onClick={onClose} aria-hidden />
      <aside className={`na-sheet${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Contacts who will be asked">
        <div className="na-sheet__head">
          <h2 className="na-sheet__title">{n.toLocaleString('en-US')} contacts match your conditions</h2>
          <Button variant="ghost" size="sm" iconOnly aria-label="Close" onClick={onClose}><Icon name="close" size={16} /></Button>
        </div>
        <div className="na-sheet__filters">
          <div className="na-sheet__search"><Input aria-label="Search contacts" search size="sm" fullWidth placeholder="Search by name, email or account" value={query} onChange={(e) => setQuery(e.target.value)}
            suffix={query ? <button type="button" className="na-clear" aria-label="Clear search" onClick={() => setQuery('')}><Icon name="close" size={14} /></button> : undefined} /></div>
        </div>
        <div className="na-sheet__body">
          {filtered.length === 0
            ? <p className="na-hint na-sheet__empty">No contacts match your search.</p>
            : <Table aria-label="Contacts who will be asked" columns={columns} rows={filtered.slice(0, shown)} getRowId={(r) => r.contact.id} />}
          {filtered.length > shown && (
            <div className="na-sheet__more"><Button variant="secondary" size="sm" onClick={() => setShown((x) => x + PAGE)}>Show {Math.min(PAGE, filtered.length - shown)} more</Button></div>
          )}
        </div>
      </aside>
    </>
  )
}
