// Screen B: prototype controls. Not part of the product: a plain panel to move the date, run the daily check and see
// who is due, who is waiting and why. Also the full-screen viewer for what a due contact sees (chat card, email, page).
import { useState } from 'react'
import { Button } from '../../components/Button'
import { Icon } from '../../icons/Icon'
import { CHANNELS, channelLabel, check, dateOf, useNps } from './store'
import type { Channel, Send } from './store'
import { ChatCard, EmailSurvey, SurveyPage } from './Surveys'
import type { PageState } from './Surveys'
import './PrototypeControls.css'

export function PrototypeControls() {
  const { contacts, today, log, results, runCheck, moveTime, closeConversation, reset, openScreen, saved } = useNps()
  const [open, setOpen] = useState(false)
  const [closeFor, setCloseFor] = useState('meera')
  const [closeOn, setCloseOn] = useState<Channel>('email')

  const openSend = (send: Send) => openScreen({ kind: send.channel === 'chat' ? 'chat' : send.channel === 'email' ? 'email' : 'page', send })
  const target = contacts.find((c) => c.id === closeFor)!
  const targetChannels = CHANNELS.filter((c) => (target.email ? true : c.value === 'slack'))
  const ch = targetChannels.some((c) => c.value === closeOn) ? closeOn : targetChannels[0].value

  return (
    <>
      <button type="button" className="pc-fab" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="settings3" size={16} />Prototype controls
      </button>
      {open && (
        <aside className="pc" aria-label="Prototype controls">
          <div className="pc__head">
            <b>Prototype controls</b>
            <span className="pc__muted">Today: {dateOf(today)} · NPS {saved.enabled ? 'on' : 'off'}</span>
            <button type="button" className="pc__x" aria-label="Close" onClick={() => setOpen(false)}><Icon name="close" size={16} /></button>
          </div>
          <div className="pc__body">
            <div className="pc__pair">
              <Button variant="secondary" size="sm" onClick={() => moveTime(1)}>Next day</Button>
              <Button variant="secondary" size="sm" onClick={() => moveTime(30)}>Move forward 30 days</Button>
            </div>
            <Button variant="primary" size="sm" onClick={runCheck}>Run today’s check</Button>

            <div className="pc__list">
              {contacts.map((c) => {
                const row = results?.find((r) => r.contactId === c.id)
                const status = row?.status ?? check(saved, c, today)
                return (
                  <div key={c.id} className={`pc__contact pc__contact--${status.kind}`}>
                    <span><b>{c.name}</b>{c.handle && <span className="pc__muted"> · {c.handle}</span>}</span>
                    <span>{status.text}</span>
                    {row?.send && <button type="button" className="pc__link" onClick={() => openSend(row.send!)}>Open {row.send.channel === 'chat' ? 'the chat card on their website' : row.send.channel === 'email' ? 'the email' : 'the Slack survey page'}</button>}
                  </div>
                )
              })}
              {!results && <span className="pc__muted">Preview of today’s statuses. Press “Run today’s check” to send to everyone who’s due.</span>}
            </div>

            <div className="pc__group">
              <b>Close a conversation for this contact</b>
              <div className="pc__pair">
                <select value={closeFor} onChange={(e) => setCloseFor(e.target.value)} aria-label="Contact">
                  {contacts.filter((c) => !c.anonymous).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={ch} onChange={(e) => setCloseOn(e.target.value as Channel)} aria-label="Channel">
                  {targetChannels.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <Button variant="secondary" size="sm" onClick={() => closeConversation(closeFor, ch)}>Close a conversation today</Button>
            </div>

            <Button variant="ghost" size="sm" onClick={reset}>Reset prototype</Button>

            <div className="pc__log">
              <b>Log</b>
              {log.length === 0 && <span className="pc__muted">Nothing yet.</span>}
              {log.map((e) => (
                <div key={e.id} className="pc__entry">
                  <span className="pc__muted">{dateOf(e.day)} · {e.contact}{e.channel ? ` · ${channelLabel(e.channel)}` : ''}</span>
                  <span>{e.outcome}</span>
                  {e.lines.map((l) => <span key={l} className="pc__muted">{l}</span>)}
                  {e.send && <button type="button" className="pc__link" onClick={() => openSend(e.send!)}>Open survey</button>}
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}
      <ScreenViewer />
    </>
  )
}

/** What a due contact sees, over the page, at 1440 px or 375 px wide. Answers go back to the store. */
function ScreenViewer() {
  const { screen, openScreen, saved, contacts, answer, markShown } = useNps()
  const [width, setWidth] = useState<'desktop' | 'mobile'>('desktop')
  const [pageState, setPageState] = useState<PageState>('answering')
  if (!screen) return null
  const send = screen.send
  const contact = send ? contacts.find((c) => c.id === send.contactId) : undefined
  const first = contact?.name.split(' ')[0] ?? 'Meera'
  const record = (n: number, comment = '') => { if (send) answer(send, n, comment) }
  const title = screen.kind === 'chat' ? 'Chat card on the customer’s website' : screen.kind === 'email' ? 'NPS email' : send?.channel === 'slack' ? 'Survey page (from Slack)' : 'Survey page'
  return (
    <div className="pc-viewer" role="dialog" aria-modal="true" aria-label={title}>
      <div className="pc-viewer__bar">
        <b>{title}</b>
        {send && <span className="pc__muted">{contact?.name} · {channelLabel(send.channel)}</span>}
        <span className="pc-viewer__spacer" />
        {screen.kind === 'page' && (
          <span className="pc-seg" role="group" aria-label="Survey page state">
            {(['answering', 'thanks', 'expired'] as PageState[]).map((st) => <button key={st} type="button" aria-pressed={pageState === st} onClick={() => setPageState(st)}>{st === 'thanks' ? 'Thank-you' : st[0].toUpperCase() + st.slice(1)}</button>)}
          </span>
        )}
        <span className="pc-seg" role="group" aria-label="Width">
          <button type="button" aria-pressed={width === 'desktop'} onClick={() => setWidth('desktop')}>1440 px</button>
          <button type="button" aria-pressed={width === 'mobile'} onClick={() => setWidth('mobile')}>375 px</button>
        </span>
        <button type="button" className="pc__x" aria-label="Close" onClick={() => { openScreen(null); setPageState('answering') }}><Icon name="close" size={16} /></button>
      </div>
      <div className="pc-viewer__stage">
        <div className={`pc-viewer__device pc-viewer__device--${width} pc-viewer__device--${screen.kind}`}>
          {screen.kind === 'chat' && <ChatCard s={saved} name={first} onShown={() => { if (send) markShown(send) }} onScore={(n) => record(n)} onComment={(n, c) => record(n, c)} />}
          {screen.kind === 'email' && <div className="pc-viewer__mail"><EmailSurvey s={saved} name={first} to={contact?.email} onPick={(n) => { record(n); setPageState('answering'); openScreen({ kind: 'page', send, score: n }) }} /></div>}
          {screen.kind === 'page' && <SurveyPage key={`${screen.score}-${pageState}`} s={saved} channel={send?.channel} state={pageState} initialScore={screen.score ?? null} onScore={(n) => record(n)} onComment={(n, c) => record(n, c)} onDone={() => setPageState('thanks')} />}
        </div>
      </div>
    </div>
  )
}
