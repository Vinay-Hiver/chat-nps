import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Checkbox } from '../../components/Checkbox'
import { Input } from '../../components/Input'
import { Radio, RadioGroup } from '../../components/Radio'
import { Switch } from '../../components/Switch'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/iconData'
import { PageBar } from '../SharedInboxes/SharedInboxesPage'
import '../WidgetDesign/WidgetDesignPage.css'
import '../WidgetDesignOptions/WidgetDesignOptionsPage.css'
import '../ChatCsat/ChatCsatPage.css'
import './SlackCsatPage.css'

type Sender = 'member' | 'app'
/** The four ready-made bot avatars, or an uploaded image. */
type AvatarChoice = 'blue' | 'green' | 'orange' | 'pink' | 'custom'
type Settings = { enabled: boolean; sender: Sender; avatar: AvatarChoice; message: string }

const DEFAULTS: Settings = { enabled: true, sender: 'app', avatar: 'blue', message: 'Please rate your experience with our team.' }
const MESSAGE_MAX = 50
const PRESETS: Exclude<AvatarChoice, 'custom'>[] = ['blue', 'green', 'orange', 'pink']
/** Who closes the conversation in the preview when the survey goes from the team member. */
const MEMBER = 'John Cole'

/**
 * Admin panel > Shared Inbox > a Slack inbox > CSAT, as it is in the product today: when a conversation is closed the
 * customer is asked to rate it in the Slack thread, sent either by the team member who closed it or by the Hiver Omni
 * app (with a bot avatar), with an editable survey message. The preview is the Slack thread.
 */
export function SlackCsatPage() {
  const [saved, setSaved] = useState<Settings>(DEFAULTS)
  const [s, setS] = useState<Settings>(DEFAULTS)
  const [upload, setUpload] = useState<string | null>(null)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((cur) => ({ ...cur, [k]: v }))
  const dirty = JSON.stringify(s) !== JSON.stringify(saved) || (s.avatar === 'custom' && saved.avatar !== 'custom')
  const invalid = !s.message.trim() || (s.avatar === 'custom' && !upload)

  return (
    <div className="hot-wd">
      <PageBar
        title="Customer Satisfaction Survey"
        action={<Switch checked={s.enabled} onChange={(e) => set('enabled', e.target.checked)} aria-label="Customer Satisfaction Survey" />}
      />
      <div className="hot-wd__body scs-body">
        {s.enabled ? (
          <div className="hot-wd__form cs-form scs-form">
            <section className="cs-group" aria-labelledby="scs-title">
              <h2 className="cs-title" id="scs-title">Ask customers for feedback when a conversation is closed</h2>
              <RadioGroup label="Send the survey from:" name="scs-sender" value={s.sender} onChange={(v) => set('sender', v as Sender)}>
                <Radio value="member" label={<span className="cs-option"><span className="cs-option__title">Team member</span><span className="cs-option__desc">Survey is sent from the member who closed the conversation</span></span>} />
                <Radio value="app" label={<span className="cs-option"><span className="cs-option__title">The Hiver Omni app</span><span className="cs-option__desc">Survey is sent from Hiver Omni</span></span>} />
              </RadioGroup>
              {s.sender === 'app' && <AvatarPicker value={s.avatar} upload={upload} onChange={(v) => set('avatar', v)} onUpload={(url) => { setUpload(url); set('avatar', 'custom') }} />}
            </section>
            <hr className="cs-divider" />
            <div className="wd-field wd-field--stretch">
              <Input
                label="Survey message" value={s.message} maxLength={MESSAGE_MAX} suffix={{ count: true }} fullWidth placeholder={DEFAULTS.message}
                error={!s.message.trim()} helperText={!s.message.trim() ? 'Survey message can’t be empty.' : undefined}
                onChange={(e) => set('message', e.target.value)}
              />
            </div>
          </div>
        ) : (
          <p className="wd-hint wd-hint--body">The survey is off. Customers aren’t asked for feedback when a conversation is closed.</p>
        )}
        {s.enabled && (
          <div className="scs-preview">
            <SlackThread s={s} upload={upload} />
            <span className="scs-preview__caption">{s.sender === 'app' ? 'Send as Bot' : 'Send as team member'} (Slack preview)</span>
          </div>
        )}
      </div>
      <div className="hot-wd__actions">
        <Button variant="primary" size="sm" disabled={!dirty || invalid} onClick={() => setSaved(s)}>Save</Button>
      </div>
    </div>
  )
}

/** A bot avatar: one of the presets, or the uploaded image. */
function BotAvatar({ choice, upload, size = 36 }: { choice: AvatarChoice; upload: string | null; size?: number }) {
  if (choice === 'custom' && upload) return <img className="scs-bot scs-bot--img" src={upload} alt="" style={{ width: size, height: size }} />
  return <span className={`scs-bot scs-bot--${choice === 'custom' ? 'blue' : choice}`} style={{ width: size, height: size }} aria-hidden="true"><Icon name="bot" size={size > 30 ? 16 : 14} /></span>
}

function AvatarPicker({ value, upload, onChange, onUpload }: { value: AvatarChoice; upload: string | null; onChange: (v: AvatarChoice) => void; onUpload: (url: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <div className="scs-avatar">
      <span className="scs-avatar__label" id="scs-avatar-label">Bot avatar <span className="cs-req">*</span></span>
      <div className="scs-avatar__row" role="radiogroup" aria-labelledby="scs-avatar-label">
        {PRESETS.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={value === p} aria-label={`${p} bot`} className={`scs-avatar__opt${value === p ? ' scs-avatar__opt--on' : ''}`} onClick={() => onChange(p)}>
            <BotAvatar choice={p} upload={null} size={32} />
          </button>
        ))}
        {upload && (
          <button type="button" role="radio" aria-checked={value === 'custom'} aria-label="Uploaded avatar" className={`scs-avatar__opt${value === 'custom' ? ' scs-avatar__opt--on' : ''}`} onClick={() => onChange('custom')}>
            <BotAvatar choice="custom" upload={upload} size={32} />
          </button>
        )}
        <button type="button" className="scs-avatar__upload" aria-label="Upload an avatar" onClick={() => fileRef.current?.click()}><Icon name="add" size={16} /></button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(URL.createObjectURL(f)); e.target.value = '' }} />
        <span className="scs-avatar__hint">Max supported size: 250x250 pixels.</span>
      </div>
    </div>
  )
}

/** The Slack thread the customer sees: their message, the closing reply, then the survey with three faces. */
function SlackThread({ s, upload }: { s: Settings; upload: string | null }) {
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => setPick(null), [s.message])
  const fromApp = s.sender === 'app'
  const who = fromApp
    ? { name: 'Hiver Omni', badge: true, avatar: <BotAvatar choice={s.avatar} upload={upload} /> }
    : { name: MEMBER, badge: false, avatar: <span className="scs-person scs-person--member" aria-hidden="true">{MEMBER[0]}</span> }
  const faces = [{ v: 'good', e: '😀', l: 'Satisfied' }, { v: 'okay', e: '😐', l: 'Okay' }, { v: 'bad', e: '🙁', l: 'Not satisfied' }]
  const tools: IconName[] = ['text', 'emoji', 'alias']
  return (
    <div className="scs-thread" aria-label="Slack thread preview">
      <div className="scs-thread__head">
        <span className="scs-thread__title">Thread</span>
        <span className="scs-thread__icons" aria-hidden="true"><Icon name="aisummarizer" size={16} /><Icon name="vmore" size={16} /><Icon name="close" size={16} /></span>
      </div>
      <div className="scs-thread__body">
        <Msg avatar={<span className="scs-person" aria-hidden="true"><Icon name="user" size={16} /></span>} name="Mark" time="10 minutes ago" text="Hey, thanks a lot. This issue is resolved." />
        <Msg avatar={who.avatar} name={who.name} badge={who.badge} time="9 minutes ago" text="Glad I could help! Have a great day." />
        <Msg avatar={who.avatar} name={who.name} badge={who.badge} time="8 minutes ago" text={s.message.trim() || DEFAULTS.message}>
          <div className="scs-faces" role="radiogroup" aria-label="Rating">
            {faces.map((f) => (
              <button key={f.v} type="button" role="radio" aria-checked={pick === f.v} aria-label={f.l} className={`scs-face${pick === f.v ? ' scs-face--on' : ''}`} onClick={() => setPick(f.v)}>{f.e}</button>
            ))}
          </div>
        </Msg>
      </div>
      <div className="scs-reply">
        <span className="scs-reply__placeholder">Reply…</span>
        <Checkbox label="Also send as direct message" />
        <div className="scs-reply__tools" aria-hidden="true">
          <span className="scs-reply__plus"><Icon name="add" size={16} /></span>
          {tools.map((t) => <Icon key={t} name={t} size={16} />)}
          <span className="scs-reply__sep" />
          <Icon name="voice" size={16} />
          <span className="scs-reply__spacer" />
          <Icon name="send" size={16} />
          <Icon name="chevrondown" size={14} />
        </div>
      </div>
    </div>
  )
}

function Msg({ avatar, name, badge, time, text, children }: { avatar: React.ReactNode; name: string; badge?: boolean; time: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="scs-msg">
      {avatar}
      <div className="scs-msg__main">
        <span className="scs-msg__top"><span className="scs-msg__name">{name}</span>{badge && <span className="scs-msg__badge">APP</span>}<span className="scs-msg__time">{time}</span></span>
        <span className="scs-msg__text">{text}</span>
        {children}
      </div>
    </div>
  )
}
