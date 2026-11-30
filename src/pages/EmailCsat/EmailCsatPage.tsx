import { useState } from 'react'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Radio, RadioGroup } from '../../components/Radio'
import { Switch } from '../../components/Switch'
import { PageBar } from '../SharedInboxes/SharedInboxesPage'
import '../WidgetDesign/WidgetDesignPage.css'
import '../WidgetDesignOptions/WidgetDesignOptionsPage.css'
import '../ChatCsat/ChatCsatPage.css'
import './EmailCsatPage.css'

type Frequency = 'all-replies' | 'manual' | 'on-close'
type Settings = {
  enabled: boolean
  frequency: Frequency
  headline: string
  style: 'emoji' | 'text'
  order: 'bad-first' | 'good-first'
  placeholder: string
  button: string
  thanks: string
  /** The answer labels, edited when the style is Text Snippet (also shown under the emoji). */
  bad: string
  okay: string
  good: string
}
type TextKey = 'headline' | 'placeholder' | 'button' | 'thanks' | 'bad' | 'okay' | 'good'

const DEFAULTS: Settings = {
  enabled: true,
  frequency: 'all-replies',
  headline: 'How satisfied are you with our service?',
  style: 'emoji',
  order: 'good-first',
  placeholder: 'Would you like to add any comments?',
  button: 'Submit',
  thanks: 'Thank you for your feedback!',
  bad: 'Not satisfied',
  okay: 'Okay',
  good: 'Satisfied',
}
const LIMITS: Record<TextKey, number> = { headline: 50, placeholder: 50, button: 25, thanks: 100, bad: 20, okay: 20, good: 20 }
const REQUIRED: TextKey[] = ['headline', 'button', 'thanks', 'bad', 'okay', 'good']

const FREQUENCIES: { value: Frequency; title: string; desc: string }[] = [
  { value: 'all-replies', title: 'Automatically add CSAT in all replies', desc: 'CSAT survey is added by default in all replies.' },
  { value: 'manual', title: 'Manually add CSAT to chosen email replies', desc: 'CSAT survey can be added manually in all emails.' },
  { value: 'on-close', title: 'Automatically send survey email after a conversation is “Closed”', desc: 'An email with CSAT snippet will be sent on the same conversation when status is changed to closed' },
]

/**
 * Admin panel > Shared Inbox > an email inbox > CSAT, as it is in the product today: the survey switch, how often the
 * survey goes out with replies, and the form (headline, emoji or text snippet, order, placeholder, button, thanks) with
 * a live preview of the snippet as it appears in the email.
 */
export function EmailCsatPage() {
  const [saved, setSaved] = useState<Settings>(DEFAULTS)
  const [s, setS] = useState<Settings>(DEFAULTS)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((cur) => ({ ...cur, [k]: v }))
  const dirty = JSON.stringify(s) !== JSON.stringify(saved)
  const invalid = REQUIRED.some((k) => !s[k].trim())

  return (
    <div className="hot-wd">
      <PageBar
        title="Customer Satisfaction Survey"
        action={<Switch checked={s.enabled} onChange={(e) => set('enabled', e.target.checked)} aria-label="Customer Satisfaction Survey" />}
      />
      <div className="hot-wd__body ecs-body">
        {s.enabled ? (
          <>
            <section className="cs-group" aria-labelledby="ecs-freq-title">
              <h2 className="cs-title" id="ecs-freq-title">Select the frequency for seeking CSAT score</h2>
              <RadioGroup name="ecs-frequency" value={s.frequency} onChange={(v) => set('frequency', v as Frequency)}>
                {FREQUENCIES.map((f) => (
                  <Radio key={f.value} value={f.value} label={<span className="cs-option"><span className="cs-option__title">{f.title}</span><span className="cs-option__desc">{f.desc}</span></span>} />
                ))}
              </RadioGroup>
            </section>
            <hr className="cs-divider" />
            <section className="cs-group" aria-labelledby="ecs-form-title">
              <h2 className="cs-title" id="ecs-form-title">Form Details</h2>
              <div className="ecs-split">
                <div className="cs-fields ecs-fields">
                  <TextField s={s} set={set} k="headline" label="Headline" />
                  <div className="ecs-style">
                    <RadioGroup label="Choose a snippet style" name="ecs-style" value={s.style} onChange={(v) => set('style', v as Settings['style'])}>
                      <Radio value="emoji" label="Emoji" />
                      <Radio value="text" label="Text Snippet" />
                    </RadioGroup>
                    {/* Text Snippet: the three answer labels can be edited, indented under the option */}
                    {s.style === 'text' && (
                      <div className="ecs-labels">
                        <TextField s={s} set={set} k="bad" label="Not satisfied label" hideLabel />
                        <TextField s={s} set={set} k="okay" label="Okay label" hideLabel />
                        <TextField s={s} set={set} k="good" label="Satisfied label" hideLabel />
                      </div>
                    )}
                  </div>
                  <RadioGroup label="Choose a snippet order" name="ecs-order" value={s.order} onChange={(v) => set('order', v as Settings['order'])}>
                    <Radio value="bad-first" label="Bad to Good" />
                    <Radio value="good-first" label="Good to Bad" />
                  </RadioGroup>
                  <TextField s={s} set={set} k="placeholder" label="Description placeholder text" />
                  <TextField s={s} set={set} k="button" label="Button text" />
                  <TextField s={s} set={set} k="thanks" label="Thank you message" />
                </div>
                <div className="ecs-preview" aria-label="Snippet preview">
                  <SnippetPreview s={s} />
                </div>
              </div>
            </section>
          </>
        ) : (
          <p className="wd-hint wd-hint--body">The survey is off. Customers aren’t asked to rate your replies.</p>
        )}
      </div>
      <div className="hot-wd__actions">
        <Button variant="primary" size="sm" disabled={!dirty || invalid} onClick={() => setSaved(s)}>Save</Button>
      </div>
    </div>
  )
}

function TextField({ s, set, k, label, hideLabel }: { s: Settings; set: <K extends keyof Settings>(k: K, v: Settings[K]) => void; k: TextKey; label: string; hideLabel?: boolean }) {
  const required = REQUIRED.includes(k)
  const empty = required && !s[k].trim()
  return (
    <div className="wd-field wd-field--stretch">
      <Input
        label={hideLabel ? undefined : required ? <>{label} <span className="cs-req">*</span></> : label} aria-label={hideLabel ? label : undefined} value={s[k]} maxLength={LIMITS[k]} suffix={{ count: true }} fullWidth
        placeholder={DEFAULTS[k]} error={empty} helperText={empty ? `${label} can’t be empty.` : undefined}
        onChange={(e) => set(k, e.target.value)}
      />
    </div>
  )
}

/** The snippet as the customer sees it in the email; it can be tried: pick an answer, then Submit shows the thanks. */
function SnippetPreview({ s }: { s: Settings }) {
  const [pick, setPick] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const answers = [
    { value: 'good', emoji: '🙂', label: s.good.trim() || DEFAULTS.good },
    { value: 'okay', emoji: '😐', label: s.okay.trim() || DEFAULTS.okay },
    { value: 'bad', emoji: '🙁', label: s.bad.trim() || DEFAULTS.bad },
  ]
  if (s.order === 'bad-first') answers.reverse()
  return (
    <div className="ecs-card">
      {done ? (
        <div className="ecs-thanks">
          <p>{s.thanks.trim() || DEFAULTS.thanks}</p>
          <button type="button" className="ecs-again" onClick={() => { setDone(false); setPick(null) }}>Try again</button>
        </div>
      ) : (
        <>
          <p className="ecs-card__q" id="ecs-q">{s.headline.trim() || DEFAULTS.headline}</p>
          <div className={`ecs-answers ecs-answers--${s.style}`} role="radiogroup" aria-labelledby="ecs-q">
            {answers.map((a) => (
              <button key={a.value} type="button" role="radio" aria-checked={pick === a.value} className={`ecs-answer ecs-answer--${a.value}${pick === a.value ? ' ecs-answer--on' : ''}`} onClick={() => setPick(a.value)}>
                {s.style === 'emoji' && <span className="ecs-answer__emoji" aria-hidden>{a.emoji}</span>}
                <span className="ecs-answer__label">{a.label}</span>
              </button>
            ))}
          </div>
          <textarea className="ecs-comment" placeholder={s.placeholder.trim() || DEFAULTS.placeholder} aria-label="Comments" />
          <button type="button" className="ecs-submit" disabled={!pick} onClick={() => setDone(true)}>{s.button.trim() || DEFAULTS.button}</button>
        </>
      )}
    </div>
  )
}
