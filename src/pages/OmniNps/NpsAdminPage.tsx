// Admin Panel › Self service › NPS. One setup for the whole account: settings on the left, sticky live preview on the right.
// The admin doesn't pick channels: every connected channel can carry NPS, and Hiver picks one per contact.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../components/Button'
import { Checkbox } from '../../components/Checkbox'
import { Dropdown } from '../../components/Dropdown'
import { Input } from '../../components/Input'
import { Popover } from '../../components/Popover'
import { Radio, RadioGroup } from '../../components/Radio'
import { Switch } from '../../components/Switch'
import { Tabs } from '../../components/Tabs'
import { Tag } from '../../components/Tag'
import { Tooltip, TooltipBubble } from '../../components/Tooltip'
import { Icon } from '../../icons/Icon'
import { ACTIVITY_MONTHS, CHANNELS, CHAT_FALLBACK_DAYS, INBOXES, PERIODS, SUBJECT, WAITS, WHATSAPP_TEMPLATES, channelLabel, isDomain, useNps } from './store'
import type { Channel, NpsSettings } from './store'
import { ChatCard, EmailSurvey, SlackSurvey, SmsSurvey, SurveyPage, WhatsAppSurvey } from './Surveys'
import type { PageState } from './Surveys'
import './NpsAdminPage.css'

type Set = <K extends keyof NpsSettings>(k: K, v: NpsSettings[K]) => void
type PreviewTab = Channel | 'page'
const periodValid = (n: number) => Number.isInteger(n) && n >= 1 && n <= 365

/** How each channel carries NPS, shown in the Channels card. */
const CHANNEL_HOW: Record<Channel, string> = {
  email: 'When their latest conversation was by email. Sent from the inbox they last wrote to.',
  chat: `When their latest conversation was in chat. Shown on their next visit, or emailed after ${CHAT_FALLBACK_DAYS} days.`,
  slack: 'When their latest conversation was in Slack. Customers rate their experience using 0–10 buttons.',
  whatsapp: 'When their latest conversation was on WhatsApp. Sent using an approved template with a 0–10 rating scale.',
  sms: 'When their latest conversation was by text. A text message with a link to the survey.',
}

export function NpsAdminPage() {
  const { saved, save, setEnabled, connected } = useNps()
  const [draft, setDraft] = useState<NpsSettings>(saved)
  const [toast, setToast] = useState<string | null>(null)
  const [preview, setPreview] = useState<PreviewTab>('email')
  // The survey page only exists when email or SMS can link to it.
  const hasPage = connected.includes('email') || connected.includes('sms')
  const tab: PreviewTab = preview === 'page' ? (hasPage ? 'page' : connected[0]) : connected.includes(preview) ? preview : connected[0]
  // The switch saves straight away; keep the draft's copy of it in step.
  useEffect(() => setDraft((d) => ({ ...d, enabled: saved.enabled })), [saved.enabled])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t) }, [toast])

  const set: Set = (k, v) => setDraft((d) => ({ ...d, [k]: v }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const invalid = !draft.question.trim() || !draft.lowLabel.trim() || !draft.highLabel.trim() || !periodValid(draft.period)
  const on = saved.enabled

  return (
    <div className="na">
      <header className="na-head">
        <div className="na-head__text">
          <h1 className="na-head__title">NPS <Tag color={on ? 'green' : 'default'}>{on ? 'On' : 'Off'}</Tag></h1>
          <p className="na-head__sub">Ask your customers how likely they are to recommend you. Set it up once: each customer gets the survey on one channel, chosen by Hiver.</p>
        </div>
        <div className="na-head__side">
          <ConnectedPicker />
          <Switch size="large" checked={on} onChange={(e) => setEnabled(e.target.checked)} aria-label="NPS survey" />
        </div>
      </header>

      <div className="na-scroll">
        {!on && <div className="na-banner" role="status"><Icon name="info" size={16} />NPS is off. Turn it on to start asking customers.</div>}
        <div className="na-cols">
          <div className="na-settings">
            <fieldset className={`na-fieldset${on ? '' : ' na-fieldset--off'}`} disabled={!on}>
              <SurveyCard s={draft} set={set} />
              <ChannelsCard s={draft} set={set} readOnly={!on} connected={connected} previewing={tab} onPreview={setPreview} />
              <WhoCard s={draft} set={set} readOnly={!on} />
              <WhenCard s={draft} set={set} readOnly={!on} />
              {hasPage && <SurveyPageCard s={draft} set={set} readOnly={!on} onPreview={() => setPreview('page')} />}
            </fieldset>
          </div>
          <Preview s={draft} tab={tab} onTab={setPreview} connected={connected} hasPage={hasPage} />
        </div>
      </div>

      <div className="na-actions" role="region" aria-label="Form actions">
        <Button variant="secondary" size="sm" disabled={!dirty} onClick={() => setDraft(saved)}>Discard</Button>
        <Button variant="primary" size="sm" disabled={!dirty || invalid} onClick={() => { save(draft); setToast('NPS settings saved') }}>Save</Button>
      </div>

      {toast && <div className="na-toast" role="status"><TooltipBubble>{toast}</TooltipBubble></div>}
    </div>
  )
}

/** A card that folds from its header. */
function Card({ title, subtitle, intro, children, note, flush }: { title: string; subtitle?: ReactNode; intro?: ReactNode; children: ReactNode; note?: ReactNode; flush?: boolean }) {
  const [open, setOpen] = useState(true)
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
          <div className={flush ? 'na-card__flush' : 'na-card__body'}>
            {intro && <p className={`na-card__intro${flush ? ' na-card__intro--flush' : ''}`}>{intro}</p>}
            {children}
          </div>
          {note && <p className="na-card__note"><Icon name="info" size={14} />{note}</p>}
        </div>
      </div>
    </section>
  )
}

function SurveyCard({ s, set }: { s: NpsSettings; set: Set }) {
  const empty = !s.question.trim()
  return (
    <Card title="Survey settings">
      <div className="na-qgroup">
        <Input label="Question" fullWidth value={s.question} onChange={(e) => set('question', e.target.value)} error={empty} helperText={empty ? 'The question can’t be empty.' : undefined} />
        <div className="na-follow">
          <Checkbox checked={s.askComment} onChange={(e) => set('askComment', e.target.checked)} label="Ask a follow-up question, based on the score" />
          <div className={`na-reveal${s.askComment ? ' na-reveal--open' : ''}`} inert={!s.askComment}>
            <div className="na-reveal__clip">
              <div className="na-prompts">
                <Input label="Detractors (0 to 6)" fullWidth value={s.detractorPrompt} onChange={(e) => set('detractorPrompt', e.target.value)} />
                <Input label="Passives (7 and 8)" fullWidth value={s.passivePrompt} onChange={(e) => set('passivePrompt', e.target.value)} />
                <Input label="Promoters (9 and 10)" fullWidth value={s.promoterPrompt} onChange={(e) => set('promoterPrompt', e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="na-ends">
        <Input label="Low score label (0)" fullWidth value={s.lowLabel} onChange={(e) => set('lowLabel', e.target.value)} error={!s.lowLabel.trim()} helperText={!s.lowLabel.trim() ? 'Required.' : undefined} />
        <Input label="High score label (10)" fullWidth value={s.highLabel} onChange={(e) => set('highLabel', e.target.value)} error={!s.highLabel.trim()} helperText={!s.highLabel.trim() ? 'Required.' : undefined} />
      </div>
      <Input label="Thank-you message" fullWidth value={s.thanks} onChange={(e) => set('thanks', e.target.value)} />
    </Card>
  )
}

function ChannelsCard({ s, set, readOnly, connected, previewing, onPreview }: { s: NpsSettings; set: Set; readOnly: boolean; connected: Channel[]; previewing: PreviewTab; onPreview: (c: Channel) => void }) {
  const template = WHATSAPP_TEMPLATES.find((t) => t.id === s.whatsappTemplate)!
  return (
    <Card
      title="Channels"
      intro="Each customer gets one survey, on the channel of their latest conversation. Here’s how it’s sent on each."
      flush
    >
      <ul className="na-chlist">
        {CHANNELS.filter((c) => connected.includes(c.value)).map((c) => (
          <li key={c.value} className="na-ch">
            <span className="na-ch__icon" aria-hidden><Icon name={c.icon} size={16} /></span>
            <div className="na-ch__main">
              <span className="na-ch__name">{c.label}</span>
              <span className="na-ch__how">{CHANNEL_HOW[c.value]}</span>
              {c.value === 'email' && <span className="na-hint">Subject: “{SUBJECT}” (set by Hiver)</span>}
              {c.value === 'whatsapp' && (
                <div className="na-ch__extra">
                  <SelectField
                    label="Template" text={`${template.id} · ${template.language}`} readOnly={readOnly} width={320}
                    helper="Only templates Meta has approved can be used."
                    menu={(close) => (
                      <Dropdown variant="radio" value={s.whatsappTemplate}
                        options={WHATSAPP_TEMPLATES.map((t) => ({ value: t.id, label: t.id, description: `${t.language} · ${t.status === 'approved' ? 'Approved' : 'Waiting for Meta approval'}`, disabled: t.status !== 'approved' }))}
                        onChange={(v) => { set('whatsappTemplate', Array.isArray(v) ? v[0] : v); close() }}
                      />
                    )}
                  />
                </div>
              )}
            </div>
            <div className="na-ch__side">
              <Button variant="ghost" size="sm" aria-pressed={previewing === c.value} onClick={() => onPreview(c.value)}>Preview</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function WhoCard({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  const [domainError, setDomainError] = useState<string | null>(null)
  const excludedText = s.excludedInboxes.length === 0 ? 'Choose inboxes' : s.excludedInboxes.map((id) => INBOXES.find((i) => i.id === id)?.name).join(', ')
  return (
    <Card title="Who to ask" intro="Only saved contacts with a verified email, phone number or Slack account.">
      <SelectField label="Only contacts with a conversation in the last" helper="Skips inactive contacts who haven’t reached out recently." text={`${s.activityMonths} months`} readOnly={readOnly} width={320}
        menu={(close) => <Dropdown variant="radio" value={String(s.activityMonths)} options={ACTIVITY_MONTHS.map((m) => ({ value: String(m), label: `${m} months` }))} onChange={(v) => { set('activityMonths', Number(Array.isArray(v) ? v[0] : v)); close() }} />} />
      <div className="na-field">
        <RadioGroup label="Inboxes" name="na-inboxes" value={s.inboxMode} onChange={(v) => set('inboxMode', v as NpsSettings['inboxMode'])} disabled={readOnly}>
          <Radio value="all" label="All inboxes" />
          <Radio value="except" label="All inboxes except..." />
        </RadioGroup>
        {s.inboxMode === 'except' && (
          <div className="na-indent">
            <SelectField
              label="Excluded inboxes" text={excludedText} readOnly={readOnly} width={320}
              helper="Conversations in these inboxes don’t count, and NPS is never sent from them."
              menu={() => (
                <Dropdown variant="checkbox" value={s.excludedInboxes}
                  options={INBOXES.map((i) => ({ value: i.id, label: i.name, description: channelLabel(i.channel) }))}
                  onChange={(v) => set('excludedInboxes', Array.isArray(v) ? v : [v])}
                />
              )}
            />
          </div>
        )}
      </div>
      <Input
        label="Never ask these email domains" fullWidth placeholder="Type a domain and press Enter" tags={s.excludedDomains}
        error={!!domainError} helperText={domainError ?? 'Contacts with these email domains are never asked.'}
        onTagsChange={(next) => {
          const bad = next.find((t) => !isDomain(t))
          setDomainError(bad ? `“${bad}” isn’t a domain. Use something like acmerobotics.com.` : null)
          set('excludedDomains', next.filter(isDomain).map((t) => t.trim().toLowerCase()).filter((t, i, a) => a.indexOf(t) === i))
        }}
      />
    </Card>
  )
}

function WhenCard({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  return (
    <Card title="Frequency and scheduling" intro="Set how often a contact can be asked and how long to wait after a support conversation.">
      <PeriodField s={s} set={set} readOnly={readOnly} />
      <SelectField label="Wait after a conversation closes" tip="Keeps NPS from landing right after CSAT." text={`${s.waitDays} days`} readOnly={readOnly} width={320}
        menu={(close) => <Dropdown variant="radio" value={String(s.waitDays)} options={WAITS.map((d) => ({ value: String(d), label: `${d} days` }))} onChange={(v) => { set('waitDays', Number(Array.isArray(v) ? v[0] : v)); close() }} />} />
    </Card>
  )
}

/**
 * Prototype control: which channels this account has connected. Only those are listed in Channels and previewed,
 * and NPS goes out only on them. At least one stays selected.
 */
function ConnectedPicker() {
  const { connected, setConnected } = useNps()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const text = connected.length === CHANNELS.length ? 'All channels' : CHANNELS.filter((c) => connected.includes(c.value)).map((c) => c.label).join(', ')
  return (
    <span ref={ref} className="na-picker">
      <Button
        variant="secondary" size="sm" aria-haspopup="listbox" aria-expanded={open}
        iconLeft={<Icon name="settings" size={16} />} iconRight={<Icon name={open ? 'chevrontop' : 'chevrondown'} size={16} />}
        onClick={() => setOpen((o) => !o)}
      >Connected: {text}</Button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} placement="bottom-end">
        <Dropdown
          variant="checkbox" value={connected}
          options={CHANNELS.map((c) => ({ value: c.value, label: c.label, disabled: connected.length === 1 && connected[0] === c.value }))}
          onChange={(v) => { const next = (Array.isArray(v) ? v : [v]) as Channel[]; if (next.length) setConnected(CHANNELS.map((c) => c.value).filter((c) => next.includes(c))) }}
        />
      </Popover>
    </span>
  )
}

/** How often a contact is asked: 30, 60, 90 or 180 days, or a custom number of days (1 to 365). An empty or invalid custom value blocks Save. */
function PeriodField({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  const preset = (PERIODS as readonly number[]).includes(s.period)
  const [custom, setCustom] = useState(!preset)
  const [draft, setDraft] = useState(preset ? '' : String(s.period || ''))
  // Discard puts back a preset: leave custom mode.
  useEffect(() => { if ((PERIODS as readonly number[]).includes(s.period) && custom && s.period !== 0) { setCustom(false); setDraft('') } }, [s.period]) // eslint-disable-line react-hooks/exhaustive-deps
  const valid = periodValid(s.period)
  return (
    <SelectField
      label="Ask each contact once every" text={custom ? 'Custom period' : `${s.period} days`} readOnly={readOnly} width={320}
      tip="Counted across all channels."
      menu={(close) => (
        <Dropdown variant="radio" value={custom ? 'custom' : String(s.period)}
          options={[...PERIODS.map((d) => ({ value: String(d), label: `${d} days` })), { value: 'custom', label: 'Custom period' }]}
          onChange={(v) => {
            const value = Array.isArray(v) ? v[0] : v
            if (value === 'custom') { setCustom(true); setDraft(''); set('period', 0) } else { setCustom(false); setDraft(''); set('period', Number(value)) }
            close()
          }}
        />
      )}
    >
      {custom && (
        <div className="na-select__custom">
          <Input
            aria-label="Number of days" inputMode="numeric" placeholder="Enter the number of days" suffix="days" autoFocus fullWidth disabled={readOnly}
            value={draft} error={draft !== '' && !valid} helperText={draft !== '' && !valid ? 'Enter a whole number from 1 to 365.' : undefined}
            onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ''); setDraft(v); set('period', v ? Number(v) : 0) }}
          />
        </div>
      )}
    </SelectField>
  )
}

/** The survey page opened from email and SMS links: the admin's logo, no Hiver branding. */
function SurveyPageCard({ s, set, readOnly, onPreview }: { s: NpsSettings; set: Set; readOnly: boolean; onPreview: () => void }) {
  const file = useRef<HTMLInputElement>(null)
  return (
    <Card title="Survey web page" intro="Opens from the links in email and SMS. It shows your logo and no Hiver branding.">
      <div className="na-logo">
        <div className="na-logo__box">{s.logo ? <img src={s.logo} alt="Your logo" /> : <span className="na-hint">No logo</span>}</div>
        <div className="na-logo__actions">
          <div className="na-logo__buttons">
            <Button variant="secondary" size="sm" iconLeft={<Icon name="fileimage" size={16} />} disabled={readOnly} onClick={() => file.current?.click()}>{s.logo ? 'Replace logo' : 'Upload logo'}</Button>
            {s.logo && <Button variant="ghost" size="sm" disabled={readOnly} onClick={() => set('logo', null)}>Remove</Button>}
            <Button variant="ghost" size="sm" onClick={onPreview}>Preview page</Button>
          </div>
          <span className="na-hint">PNG or SVG, at least 240 px wide. Without a logo, the page shows your company name.</span>
        </div>
        <input ref={file} type="file" accept="image/png,image/svg+xml,image/jpeg" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) set('logo', URL.createObjectURL(f)); e.target.value = '' }} />
      </div>
    </Card>
  )
}

/** A read-only Input that opens a Dropdown right under the field; the whole field is clickable. The helper sits below, outside the anchor. */
function SelectField({ label, hideLabel, helper, tip, text, menu, readOnly, width, children }: { label: string; hideLabel?: boolean; helper?: string; tip?: string; text: string; menu: (close: () => void) => ReactNode; readOnly?: boolean; width: number; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className="na-select" style={{ width }}>
      <div ref={ref} onClick={(e) => { if (!readOnly && (e.target as HTMLElement).closest('.hot-field__box')) setOpen((o) => !o) }}>
        <Input
          label={hideLabel ? undefined : tip ? <span className="na-tiplabel">{label}<Tooltip content={tip} portal><span className="na-tip" tabIndex={0} aria-label={tip}><Icon name="info" size={14} /></span></Tooltip></span> : label} aria-label={hideLabel ? label : undefined} value={text} readOnly fullWidth
          suffix={<Icon name={open ? 'chevrontop' : 'chevrondown'} size={16} />} aria-haspopup="listbox" aria-expanded={open}
          onKeyDown={(e) => { if (!readOnly && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); setOpen(true) } }}
        />
      </div>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} matchAnchorWidth>{menu(() => setOpen(false))}</Popover>
      {children}
      {helper && <p className="na-select__help">{helper}</p>}
    </div>
  )
}

const HINTS: Record<PreviewTab, string> = {
  email: 'Click a number to open the survey page with that score saved.',
  chat: 'Shown on the customer’s next visit, above the chat launcher.',
  slack: 'Pick a number: the score is saved in Slack and the follow-up is asked in the thread.',
  whatsapp: 'Tap “Pick a score” to open the list.',
  sms: 'Click the link to open the survey page with no score picked.',
  page: 'Opened from an email score link or an SMS link. After 7 days the link shows “This survey has closed.”',
}

/** The sticky preview: a tab per channel plus the survey page. */
function Preview({ s, tab, onTab, connected, hasPage }: { s: NpsSettings; tab: PreviewTab; onTab: (t: PreviewTab) => void; connected: Channel[]; hasPage: boolean }) {
  const [pageState, setPageState] = useState<PageState>('answering')
  const [pageScore, setPageScore] = useState<number | null>(8)
  const openPage = (score: number | null) => { setPageScore(score); setPageState('answering'); onTab('page') }
  return (
    <aside className="na-preview" aria-label="Preview">
      <div className="na-preview__head">
        <span className="na-label">Preview</span>
        {tab === 'page' && (
          <Tabs
            tabs={[{ value: 'answering', label: 'Answering' }, { value: 'thanks', label: 'Thank-you' }, { value: 'expired', label: 'Expired' }]}
            value={pageState} onChange={(v) => setPageState(v as PageState)} aria-label="Survey page state"
          />
        )}
      </div>
      <div className="na-preview__bar">
        <Tabs
          variant="filled"
          tabs={[...CHANNELS.filter((c) => connected.includes(c.value)).map((c) => ({ value: c.value, label: c.label })), ...(hasPage ? [{ value: 'page', label: 'Survey page' }] : [])]}
          value={tab} onChange={(v) => onTab(v as PreviewTab)} aria-label="Preview channel"
        />
      </div>
      <div className={`na-preview__stage na-preview__stage--${tab}`}>
        {tab === 'chat' && <ChatCard key={`${s.askComment}`} s={s} />}
        {tab === 'email' && <EmailSurvey s={s} onPick={(n) => openPage(n)} />}
        {tab === 'slack' && <SlackSurvey key={`${s.askComment}`} s={s} />}
        {tab === 'whatsapp' && <WhatsAppSurvey key={`${s.askComment}`} s={s} />}
        {tab === 'sms' && <SmsSurvey s={s} onOpen={() => openPage(null)} />}
        {tab === 'page' && <SurveyPage key={`${pageScore}-${pageState}`} s={s} state={pageState} initialScore={pageScore} onDone={() => setPageState('thanks')} />}
      </div>
      <p className="na-hint">{HINTS[tab]}</p>
    </aside>
  )
}
