// Screen A: Admin Panel › Self service › NPS. Settings on the left, sticky live preview on the right.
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
import { TooltipBubble } from '../../components/Tooltip'
import { Icon } from '../../icons/Icon'
import { ACTIVITY_MONTHS, CHANNELS, CHAT_FALLBACKS, INBOXES, KNOWN_FOR, PERIODS, WAITS, channelLabel, estimate, isDomain, useNps } from './store'
import type { Channel, NpsSettings } from './store'
import { ChatCard, EmailSurvey, SlackSurvey, SurveyPage } from './Surveys'
import type { PageState } from './Surveys'
import './NpsAdminPage.css'

type Set = <K extends keyof NpsSettings>(k: K, v: NpsSettings[K]) => void

export function NpsAdminPage() {
  const { saved, save, setEnabled, contacts, today } = useNps()
  const [draft, setDraft] = useState<NpsSettings>(saved)
  const [toast, setToast] = useState<string | null>(null)
  const [activeChannel, setActiveChannel] = useState<Channel | null>('email')
  const [previewChannel, setPreviewChannel] = useState<Channel>('email')
  const [previewView, setPreviewView] = useState<'message' | 'page'>('message')
  const [previewModal, setPreviewModal] = useState<Channel | null>(null)
  // The switch saves straight away; keep the draft's copy of it in step.
  useEffect(() => setDraft((d) => ({ ...d, enabled: saved.enabled })), [saved.enabled])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t) }, [toast])

  const set: Set = (k, v) => setDraft((d) => ({ ...d, [k]: v }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const invalid = !draft.question.trim() || draft.channels.some((c) => draft.channelQuestions[c] !== undefined && !draft.channelQuestions[c]!.trim())
  const on = saved.enabled

  const selectChannel = (channel: Channel, expand: boolean) => {
    setActiveChannel((cur) => (expand ? channel : cur === channel ? null : channel))
    setPreviewChannel(channel)
    setPreviewView('message')
  }

  return (
    <div className="na">
      <header className="na-head">
        <div className="na-head__text">
          <h1 className="na-head__title">NPS <Tag color={on ? 'green' : 'default'}>{on ? 'On' : 'Off'}</Tag></h1>
          <p className="na-head__sub">Ask your active customers how likely they are to recommend you, on a regular schedule.</p>
        </div>
        <Switch size="large" checked={on} onChange={(e) => setEnabled(e.target.checked)} aria-label="NPS survey" />
      </header>

      <div className="na-scroll">
        {!on && <div className="na-banner" role="status"><Icon name="info" size={16} />NPS is off. Turn it on to start asking customers.</div>}
        <div className="na-cols">
          <div className="na-settings">
            <fieldset className={`na-fieldset${on ? '' : ' na-fieldset--off'}`} disabled={!on}>
              <SurveyCard s={draft} set={set} />
              <ChannelsCard s={draft} set={set} readOnly={!on} expanded={activeChannel} onSelect={selectChannel} />
              <WhoCard s={draft} set={set} readOnly={!on} />
              <WhenCard s={draft} set={set} readOnly={!on} />
            </fieldset>
            <p className="na-estimate"><Icon name="team" size={16} />About {estimate(draft, contacts, today)} contacts will be asked in the next 30 days</p>
            <div><Button variant="secondary" size="sm" iconLeft={<Icon name="view" size={16} />} disabled={invalid} onClick={() => setPreviewModal(previewChannel)}>Preview survey</Button></div>
          </div>
          <Preview
            s={draft}
            channel={previewChannel}
            onChannelChange={(c) => { setPreviewChannel(c); setPreviewView('message') }}
            view={previewView}
            onViewChange={setPreviewView}
          />
        </div>
      </div>

      <div className="na-actions" role="region" aria-label="Form actions">
        <Button variant="secondary" size="sm" disabled={!dirty} onClick={() => setDraft(saved)}>Discard</Button>
        <Button variant="primary" size="sm" disabled={!dirty || invalid} onClick={() => { save(draft); setToast('NPS settings saved') }}>Save</Button>
      </div>

      {toast && <div className="na-toast" role="status"><TooltipBubble>{toast}</TooltipBubble></div>}
      {previewModal && <PreviewSurveyModal s={draft} channel={previewModal} onClose={() => setPreviewModal(null)} />}
    </div>
  )
}

function Card({ title, subtitle, children, note, flush }: { title: string; subtitle?: ReactNode; children: ReactNode; note?: ReactNode; flush?: boolean }) {
  return (
    <section className="na-card" aria-label={title}>
      <div className="na-card__head">
        <h2 className="na-card__title">{title}</h2>
        {subtitle && <p className="na-card__sub">{subtitle}</p>}
      </div>
      <div className={flush ? 'na-card__flush' : 'na-card__body'}>{children}</div>
      {note && <p className="na-card__note"><Icon name="info" size={14} />{note}</p>}
    </section>
  )
}

function SurveyCard({ s, set }: { s: NpsSettings; set: Set }) {
  const empty = !s.question.trim()
  return (
    <Card title="Survey">
      <div className="na-question-group">
        <Input label="Question" fullWidth value={s.question} onChange={(e) => set('question', e.target.value)} error={empty} helperText={empty ? 'The question can’t be empty.' : undefined} />
        <div className="na-subcard">
          <div className="na-subcard__head">
            <Switch checked={s.askComment} onChange={(e) => set('askComment', e.target.checked)} label="Ask for a comment" />
          </div>
          {s.askComment && (
            <div className="na-subcard__body">
              <Input label="Detractors (0 to 6)" fullWidth value={s.detractorPrompt} onChange={(e) => set('detractorPrompt', e.target.value)} />
              <Input label="Passives (7 and 8)" fullWidth value={s.passivePrompt} onChange={(e) => set('passivePrompt', e.target.value)} />
              <Input label="Promoters (9 and 10)" fullWidth value={s.promoterPrompt} onChange={(e) => set('promoterPrompt', e.target.value)} />
            </div>
          )}
        </div>
      </div>
      <Input label="Thank-you message" fullWidth value={s.thanks} onChange={(e) => set('thanks', e.target.value)} />
    </Card>
  )
}

function ChannelsCard({ s, set, readOnly, expanded, onSelect }: {
  s: NpsSettings
  set: Set
  readOnly: boolean
  expanded: Channel | null
  onSelect: (c: Channel, expand: boolean) => void
}) {
  const emailInboxes = INBOXES.filter((i) => i.channel === 'email')
  const fromInbox = emailInboxes.find((i) => i.id === s.sendFrom) ?? emailInboxes[0]

  const toggleChannel = (c: Channel, enabled: boolean) => {
    set('channels', enabled ? CHANNELS.map((x) => x.value).filter((v) => v === c || s.channels.includes(v)) : s.channels.filter((v) => v !== c))
    if (enabled) onSelect(c, true)
  }

  const toggleCustomQuestion = (c: Channel, custom: boolean) => {
    const next = { ...s.channelQuestions }
    if (custom) next[c] = next[c] ?? s.question
    else delete next[c]
    set('channelQuestions', next)
  }

  const setChannelQuestion = (c: Channel, value: string) => {
    set('channelQuestions', { ...s.channelQuestions, [c]: value })
  }

  return (
    <Card
      title="Channels"
      subtitle="Set up the channels you want to use. Each contact is asked on only one—the enabled channel they use most."
      flush
    >
      <div className="na-channel-list">
        {CHANNELS.map((c) => {
          const enabled = s.channels.includes(c.value)
          const open = expanded === c.value
          const fieldDisabled = readOnly || !enabled
          const customQuestion = s.channelQuestions[c.value]
          const hasCustom = customQuestion !== undefined
          return (
            <div key={c.value} className={`na-channel${open ? ' na-channel--open' : ''}`}>
              <div className="na-channel__head">
                <div
                  role="button" tabIndex={0} aria-expanded={open}
                  className="na-channel__trigger"
                  onClick={() => onSelect(c.value, false)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(c.value, false) } }}
                >
                  <Icon name={open ? 'chevrondown' : 'chevronright'} size={16} />
                  <span className="na-channel__name">{c.label}</span>
                </div>
                <div className="na-channel__switch" onClick={(e) => e.stopPropagation()}>
                  <Switch checked={enabled} onChange={(e) => toggleChannel(c.value, e.target.checked)} aria-label={`Enable ${c.label} for NPS`} />
                </div>
              </div>

              {open && (
                <div className={`na-channel__body${!enabled ? ' na-channel__body--off' : ''}`}>
                  {!enabled && <p className="na-hint">Turn on {c.label} to include it in NPS surveys.</p>}
                  {c.value === 'email' && (
                    <>
                      <SelectField
                        label="Send NPS emails from" text={fromInbox.name} readOnly={fieldDisabled} width={320}
                        menu={(close) => <Dropdown variant="radio" value={s.sendFrom} options={emailInboxes.map((i) => ({ value: i.id, label: i.name, description: i.email }))} onChange={(v) => { set('sendFrom', Array.isArray(v) ? v[0] : v); close() }} />}
                      />
                      <Input label="Email subject" fullWidth disabled={fieldDisabled} value={s.subject} onChange={(e) => set('subject', e.target.value)} />
                    </>
                  )}
                  {c.value === 'chat' && (
                    <SelectField
                      label="If a chat contact doesn’t visit, send by email after"
                      helper={`Sends by email if they don’t visit in time.${!s.channels.includes('email') ? ' (Turn on Email.)' : ''}`}
                      text={`${s.chatFallbackDays} days`} readOnly={fieldDisabled} width={420}
                      menu={(close) => <Dropdown variant="radio" value={String(s.chatFallbackDays)} options={CHAT_FALLBACKS.map((d) => ({ value: String(d), label: `${d} days` }))} onChange={(v) => { set('chatFallbackDays', Number(Array.isArray(v) ? v[0] : v)); close() }} />}
                    />
                  )}
                  {c.value === 'slack' && (
                    <p className="na-hint">Sent by the Hiver Omni app in the contact’s Slack inbox channel.</p>
                  )}
                  <div className="na-custom-q">
                    <Checkbox
                      checked={hasCustom}
                      disabled={fieldDisabled}
                      onChange={(e) => toggleCustomQuestion(c.value, e.target.checked)}
                      label={`Customize question for ${c.label}`}
                    />
                    {hasCustom && (
                      <Input
                        label="Question" fullWidth disabled={fieldDisabled}
                        value={customQuestion}
                        error={enabled && !customQuestion.trim()}
                        helperText={enabled && !customQuestion.trim() ? 'The question can’t be empty.' : 'Overrides the default survey question for this channel.'}
                        onChange={(e) => setChannelQuestion(c.value, e.target.value)}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function WhoCard({ s, set, readOnly }: { s: NpsSettings; set: Set; readOnly: boolean }) {
  const [domainError, setDomainError] = useState<string | null>(null)
  const excludedText = s.excludedInboxes.length === 0 ? 'Choose inboxes' : s.excludedInboxes.map((id) => INBOXES.find((i) => i.id === id)?.name).join(', ')
  return (
    <Card title="Who gets it">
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
      <div className="na-field">
        <Switch checked={s.knownForOn} onChange={(e) => set('knownForOn', e.target.checked)} label="Only ask contacts known for at least" />
        {s.knownForOn && (
          <div className="na-indent">
            <SelectField label="Known for at least" hideLabel text={`${s.knownForDays} days`} readOnly={readOnly} width={160}
              menu={(close) => <Dropdown variant="radio" value={String(s.knownForDays)} options={KNOWN_FOR.map((d) => ({ value: String(d), label: `${d} days` }))} onChange={(v) => { set('knownForDays', Number(Array.isArray(v) ? v[0] : v)); close() }} />} />
          </div>
        )}
        <span className="na-hint">Gives new contacts time to experience your product before asking.</span>
      </div>
      <Input
        label="Excluded email domains" fullWidth placeholder="Type a domain and press Enter" tags={s.excludedDomains}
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
    <Card title="When and how often">
      <SelectField label="Ask each contact once every" helper="Counted across all enabled channels." text={`${s.period} days`} readOnly={readOnly} width={320}
        menu={(close) => <Dropdown variant="radio" value={String(s.period)} options={PERIODS.map((d) => ({ value: String(d), label: `${d} days` }))} onChange={(v) => { set('period', Number(Array.isArray(v) ? v[0] : v)); close() }} />} />
      <SelectField label="Wait after a conversation closes" helper="Skips contacts with an open or recent conversation." text={`${s.waitDays} days`} readOnly={readOnly} width={320}
        menu={(close) => <Dropdown variant="radio" value={String(s.waitDays)} options={WAITS.map((d) => ({ value: String(d), label: `${d} days` }))} onChange={(v) => { set('waitDays', Number(Array.isArray(v) ? v[0] : v)); close() }} />} />
    </Card>
  )
}

/** A read-only Input that opens a Dropdown under it; the whole field is clickable. */
function SelectField({ label, hideLabel, helper, text, menu, readOnly, width }: { label: string; hideLabel?: boolean; helper?: string; text: string; menu: (close: () => void) => ReactNode; readOnly?: boolean; width: number }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className="na-select" style={{ width }}>
      <div ref={ref} onClick={(e) => { if (!readOnly && (e.target as HTMLElement).closest('.hot-field__box')) setOpen((o) => !o) }}>
        <Input
          label={hideLabel ? undefined : label} aria-label={hideLabel ? label : undefined} value={text} readOnly fullWidth helperText={helper}
          suffix={<Icon name={open ? 'chevrontop' : 'chevrondown'} size={16} />} aria-haspopup="listbox" aria-expanded={open}
          onKeyDown={(e) => { if (!readOnly && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); setOpen(true) } }}
        />
      </div>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} matchAnchorWidth>{menu(() => setOpen(false))}</Popover>
    </div>
  )
}

/** The sticky preview: channel selector (scalable to 6+ channels) + optional Survey page sub-view. */
function Preview({ s, channel, onChannelChange, view, onViewChange }: {
  s: NpsSettings
  channel: Channel
  onChannelChange: (c: Channel) => void
  view: 'message' | 'page'
  onViewChange: (v: 'message' | 'page') => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLSpanElement>(null)
  const [pageState, setPageState] = useState<PageState>('answering')
  const [pageScore, setPageScore] = useState<number | null>(8)

  const current = CHANNELS.find((c) => c.value === channel)!
  const channelEnabled = s.channels.includes(channel)
  const hasSurveyPage = channel === 'email' || channel === 'slack'
  const showPage = hasSurveyPage && view === 'page'
  const stageKind = showPage ? 'page' : channel

  return (
    <aside className="na-preview" aria-label="Preview">
      <div className="na-preview__head">
        <span className="na-preview__title">
          <span className="na-label">Preview</span>
          {!channelEnabled && <Tag color="default">Off</Tag>}
        </span>
        <span ref={menuRef}>
          <Button
            variant="secondary" size="sm"
            aria-haspopup="listbox" aria-expanded={menuOpen} aria-label={`Preview channel: ${current.label}`}
            iconLeft={<Icon name={current.icon} size={16} />}
            iconRight={<Icon name={menuOpen ? 'chevrontop' : 'chevrondown'} size={16} />}
            onClick={() => setMenuOpen((o) => !o)}
          >{current.label}</Button>
          <Popover open={menuOpen} onClose={() => setMenuOpen(false)} anchorRef={menuRef} placement="bottom-end">
            <Dropdown
              variant="radio" value={channel}
              options={CHANNELS.map((c) => ({ value: c.value, label: c.label, description: s.channels.includes(c.value) ? 'Enabled' : 'Off' }))}
              onChange={(v) => { onChannelChange((Array.isArray(v) ? v[0] : v) as Channel); setMenuOpen(false) }}
            />
          </Popover>
        </span>
      </div>

      {hasSurveyPage && (
        <div className="na-preview__bar">
          <Tabs
            variant="filled"
            tabs={[{ value: 'message', label: channel === 'email' ? 'Email' : 'Slack message' }, { value: 'page', label: 'Survey page' }]}
            value={view} onChange={(v) => onViewChange(v as 'message' | 'page')} aria-label="Preview step"
          />
          {showPage && (
            <Tabs
              tabs={[{ value: 'answering', label: 'Answering' }, { value: 'thanks', label: 'Thank-you' }, { value: 'expired', label: 'Expired' }]}
              value={pageState} onChange={(v) => setPageState(v as PageState)} aria-label="Survey page state"
            />
          )}
        </div>
      )}

      <div className={`na-preview__stage na-preview__stage--${stageKind}`}>
        {stageKind === 'chat' && <ChatCard key={`${s.askComment}`} s={s} />}
        {stageKind === 'email' && <EmailSurvey s={s} onPick={(n) => { setPageScore(n); setPageState('answering'); onViewChange('page') }} />}
        {stageKind === 'slack' && <SlackSurvey s={s} onPick={(n) => { setPageScore(n); setPageState('answering'); onViewChange('page') }} />}
        {stageKind === 'page' && <SurveyPage key={`${channel}-${pageScore}-${pageState}`} s={s} channel={channel} state={pageState} initialScore={pageScore} onDone={() => setPageState('thanks')} />}
      </div>

      {(stageKind === 'email' || stageKind === 'slack') && <p className="na-hint">Click a number to open the survey page with that score saved.</p>}
    </aside>
  )
}

/** Interactive modal preview opened by "Preview survey", using the current draft settings. */
function PreviewSurveyModal({ s, channel: initialChannel, onClose }: { s: NpsSettings; channel: Channel; onClose: () => void }) {
  const [channel, setChannel] = useState<Channel>(initialChannel)
  const [step, setStep] = useState<'message' | 'page'>('message')
  const [pageScore, setPageScore] = useState<number | null>(null)
  const [pageState, setPageState] = useState<PageState>('answering')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const showPage = (channel === 'email' || channel === 'slack') && step === 'page'

  return (
    <div className="na-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="na-modal__box" role="dialog" aria-modal="true" aria-label="Preview survey">
        <header className="na-modal__bar">
          <div className="na-modal__left">
            <h2 className="na-modal__title">Preview survey</h2>
            <Tabs
              variant="filled"
              tabs={CHANNELS.map((c) => ({ value: c.value, label: c.label }))}
              value={channel}
              onChange={(v) => { setChannel(v as Channel); setStep('message'); setPageState('answering') }}
              aria-label="Preview channel"
            />
          </div>
          <div className="na-modal__controls">
            {showPage && (
              <Button variant="secondary" size="sm" iconLeft={<Icon name="arrowback" size={14} />} onClick={() => setStep('message')}>
                Back to {channel === 'email' ? 'email' : 'Slack'}
              </Button>
            )}
            <Button iconOnly variant="ghost" size="sm" aria-label="Close preview" onClick={onClose}>
              <Icon name="close" size={16} />
            </Button>
          </div>
        </header>
        <div className={`na-modal__stage na-modal__stage--${showPage ? 'page' : channel}`}>
          {channel === 'chat' && <ChatCard key={`modal-chat-${s.askComment}`} s={s} name="John" />}
          {channel === 'email' && !showPage && (
            <div className="na-modal__card">
              <EmailSurvey s={s} name="John" to="john.cole@northwind.io" onPick={(n) => { setPageScore(n); setPageState('answering'); setStep('page') }} />
            </div>
          )}
          {channel === 'slack' && !showPage && (
            <div className="na-modal__card">
              <SlackSurvey s={s} handle="john" onPick={(n) => { setPageScore(n); setPageState('answering'); setStep('page') }} />
            </div>
          )}
          {showPage && (
            <SurveyPage
              key={`modal-page-${channel}-${pageScore}-${pageState}`}
              s={s}
              channel={channel}
              state={pageState}
              initialScore={pageScore}
              onDone={() => setPageState('thanks')}
            />
          )}
        </div>
      </div>
    </div>
  )
}
