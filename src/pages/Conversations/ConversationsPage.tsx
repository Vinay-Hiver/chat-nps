import { useState } from 'react'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/iconData'
import { ConversationsSidebar } from '../../patterns/ConversationsSidebar'
import type { ConversationsSidebarSection } from '../../patterns/ConversationsSidebar'
import { channelViews, myWorkViews, personalViews, viewLibrary } from '../../patterns/ConversationsSidebar/data'
import { EmailConversation } from '../../patterns/EmailConversation'
import type { EmailThreadMessage } from '../../patterns/EmailConversation'
import { agentEmail, scheduleEmailReply } from '../../patterns/EmailConversation/emailThread'
import { EmptyState } from '../../patterns/EmptyState'
import { MainNav } from '../../patterns/MainNav'
import { navSampleFooterItems, navSampleItems } from '../../patterns/MainNav/sampleData'
import { PageLayout } from '../../patterns/PageLayout'
import { ChannelRightPanel } from '../../patterns/RightPanel/ChannelRightPanel'
import { SlackConversation } from '../../patterns/SlackConversation'
import type { SlackThreadItem } from '../../patterns/SlackConversation'
import { addReaction, agentMessage, deleteMessage, removeReaction, scheduleSlackReply } from '../../patterns/SlackConversation/slackThread'
import { ChatPanel } from './ChatPanel'
import { CHAT_INBOX, EMAIL_INBOX, SLACK_INBOX, chatConversations, emailConversations, slackConversations } from './data'
import type { ChatConversation, ChatMessage, EmailConversationItem, SlackConversationItem } from './data'
import { ME, updateLiveChat, useLiveChats } from './liveChats'
import type { LiveChat } from './liveChats'
import { NpsAccountRows, NpsContactRows, contactValues } from '../Nps/NpsContactSection'
import type { Navigate } from '../Nps/nav'
import './ConversationsPage.css'

type InboxChannel = 'chat' | 'email' | 'slack'

const INBOX_META: Record<InboxChannel, { id: string; name: string; icon: IconName }> = {
  chat: { id: CHAT_INBOX.id, name: CHAT_INBOX.name, icon: 'chatinbox' },
  email: { id: EMAIL_INBOX.id, name: EMAIL_INBOX.name, icon: 'mailbox' },
  slack: { id: SLACK_INBOX.id, name: SLACK_INBOX.name, icon: 'slack' },
}

const inboxViewId = (inboxId: string, view: string) => `${inboxId}-${view}`

const parseViewId = (id: string): { channel: InboxChannel; view: string } | undefined => {
  for (const ch of ['chat', 'email', 'slack'] as const) {
    const prefix = `${INBOX_META[ch].id}-`
    if (id.startsWith(prefix)) return { channel: ch, view: id.slice(prefix.length) }
  }
  return undefined
}

const time = (t: number) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** A chat from /chat-interaction, in the shape the list and thread use. */
const fromLive = (c: LiveChat): ChatConversation => ({
  id: c.id, view: c.view, title: c.name, avatarColor: 'violet', live: true, assignee: c.assignee, closed: !!c.closed,
  date: new Date(c.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  preview: [...c.messages].reverse().find((m) => m.from !== 'event')?.text ?? '',
  messages: c.messages.map((m): ChatMessage => m.from === 'event' ? { kind: 'event', text: m.text, time: time(m.at) }
    : m.from === 'visitor' ? { kind: 'incoming', text: m.text, time: time(m.at) }
    : { kind: 'agent-text', text: m.text, time: time(m.at), sender: m.from === 'ai' ? 'AI Agent' : ME.name })
    // Closed from here: one line for the agent; the visitor's own "Conversation Closed" is already in the thread.
    .concat(c.closed?.by === 'agent' ? [{ kind: 'event' as const, text: 'Conversation closed by you', time: time(c.closed.at) }] : []),
})

/** The sidebar: My Work and Personal, Shared Inboxes (Chat-Support, Customer Support Email, Customer Escalations Slack), then More. */
const makeSections = (chats: ChatConversation[], emails: EmailConversationItem[], slacks: SlackConversationItem[]): ConversationsSidebarSection[] => {
  const viewsFor = (channel: InboxChannel, items: { view: string }[]) =>
    channelViews[channel].map((k) => {
      const v = viewLibrary[k]
      return { id: inboxViewId(INBOX_META[channel].id, v.id), label: v.label, icon: v.icon, count: v.hasCount ? items.filter((c) => c.view === v.id).length : undefined }
    })
  return [
    {
      items: [
        { id: 'my-work', label: 'My Work', icon: 'sminbox', views: myWorkViews.map((v) => ({ id: `my-work-${v.id}`, label: v.label, icon: v.icon })), hoverIcon: 'settings3' },
        { id: 'personal', label: 'Personal', icon: 'personal', views: personalViews.map((k) => ({ id: `personal-${k}`, label: viewLibrary[k].label, icon: viewLibrary[k].icon })) },
      ],
    },
    {
      title: 'Shared Inbox',
      items: [
        { id: CHAT_INBOX.id, label: CHAT_INBOX.name, icon: 'chatinbox', defaultExpanded: true, views: viewsFor('chat', chats) },
        { id: EMAIL_INBOX.id, label: EMAIL_INBOX.name, icon: 'mailbox', views: viewsFor('email', emails) },
        { id: SLACK_INBOX.id, label: SLACK_INBOX.name, icon: 'slack', views: viewsFor('slack', slacks) },
      ],
    },
    {
      title: 'More',
      items: [{ id: 'sent', label: 'Sent', icon: 'send' }, { id: 'drafts', label: 'Drafts', icon: 'document' }, { id: 'spam', label: 'Spam', icon: 'spam' }, { id: 'all-mail', label: 'All mail', icon: 'allmails' }],
    },
  ]
}

const viewLabel = (sections: ConversationsSidebarSection[], id: string) => sections.flatMap((s) => s.items.flatMap((i) => [i, ...(i.views ?? [])])).find((x) => x.id === id)

export type ConversationsPageProps = {
  /** Called with the id of the Main nav item that was pressed (for example `admin`). */
  onNavigate?: Navigate
  /** Opens this conversation straight away, for example from an NPS score in Customers or Analytics. */
  initialConversationId?: string
}

/**
 * Conversations: Shared Inboxes for Chat-Support, Email (Customer Support) and Slack (Customer Escalations),
 * with conversation list, channel thread and right panel.
 */
export function ConversationsPage({ onNavigate, initialConversationId }: ConversationsPageProps) {
  const live = useLiveChats()
  const allChats = [...live.map(fromLive), ...chatConversations]
  const [emailThreads, setEmailThreads] = useState<Record<string, EmailThreadMessage[]>>(() =>
    Object.fromEntries(emailConversations.map((c) => [c.id, c.messages])),
  )
  const [slackThreads, setSlackThreads] = useState<Record<string, SlackThreadItem[]>>(() =>
    Object.fromEntries(slackConversations.map((c) => [c.id, c.items])),
  )

  const initialChat = initialConversationId ? allChats.find((c) => c.id === initialConversationId) : undefined
  const initialEmail = initialConversationId ? emailConversations.find((c) => c.id === initialConversationId) : undefined
  const initialSlack = initialConversationId ? slackConversations.find((c) => c.id === initialConversationId) : undefined

  const defaultViewId = initialChat
    ? inboxViewId(CHAT_INBOX.id, initialChat.view)
    : initialEmail
      ? inboxViewId(EMAIL_INBOX.id, initialEmail.view)
      : initialSlack
        ? inboxViewId(SLACK_INBOX.id, initialSlack.view)
        : inboxViewId(CHAT_INBOX.id, 'unassigned')

  const [viewId, setViewId] = useState(defaultViewId)
  const parsed = parseViewId(viewId)
  const channel: InboxChannel = parsed?.channel ?? 'chat'
  const view = parsed?.view

  const sections = makeSections(allChats, emailConversations, slackConversations)
  const current = viewLabel(sections, viewId)

  const chatList = parsed?.channel === 'chat' ? allChats.filter((c) => c.view === view) : []
  const emailList = parsed?.channel === 'email' ? emailConversations.filter((c) => c.view === view) : []
  const slackList = parsed?.channel === 'slack' ? slackConversations.filter((c) => c.view === view) : []

  const listItems = parsed?.channel === 'email'
    ? emailList.map((c) => {
        const thread = emailThreads[c.id] ?? c.messages
        return { id: c.id, title: c.title, date: c.date, preview: c.subject, latest: thread[thread.length - 1]?.body ?? c.preview, contactId: c.contactId }
      })
    : parsed?.channel === 'slack'
      ? slackList.map((c) => {
          const thread = slackThreads[c.id] ?? c.items
          return { id: c.id, title: c.title, date: c.date, preview: thread[thread.length - 1]?.text ?? c.preview, contactId: c.contactId }
        })
      : chatList.map((c) => ({ id: c.id, title: c.title, date: c.date, preview: c.preview, contactId: c.contactId }))

  const [selected, setSelected] = useState<string | undefined>(initialConversationId ?? listItems[0]?.id)
  const activeId = listItems.find((c) => c.id === selected)?.id ?? listItems[0]?.id

  const selectedChat = channel === 'chat' ? chatList.find((c) => c.id === activeId) : undefined
  const selectedEmail = channel === 'email' ? emailList.find((c) => c.id === activeId) : undefined
  const selectedSlack = channel === 'slack' ? slackList.find((c) => c.id === activeId) : undefined
  const activeContactId = selectedChat?.contactId ?? selectedEmail?.contactId ?? selectedSlack?.contactId

  const changeView = (id: string) => {
    setViewId(id)
    const next = parseViewId(id)
    if (!next) { setSelected(undefined); return }
    if (next.channel === 'chat') setSelected(allChats.find((c) => c.view === next.view)?.id)
    else if (next.channel === 'email') setSelected(emailConversations.find((c) => c.view === next.view)?.id)
    else setSelected(slackConversations.find((c) => c.view === next.view)?.id)
  }

  const openConversation = (id: string) => {
    const c = allChats.find((x) => x.id === id)
    if (c) { setViewId(inboxViewId(CHAT_INBOX.id, c.view)); setSelected(c.id); return }
    const e = emailConversations.find((x) => x.id === id)
    if (e) { setViewId(inboxViewId(EMAIL_INBOX.id, e.view)); setSelected(e.id); return }
    const s = slackConversations.find((x) => x.id === id)
    if (s) { setViewId(inboxViewId(SLACK_INBOX.id, s.view)); setSelected(s.id) }
  }

  // Assigning a live chat to John Cole moves it to Mine; back to None returns it to the bot.
  // Closing a live chat adds "Conversation closed by you" here and ends it in the visitor's tab, which then shows CSAT.
  const setLiveStatus = (status: 'open' | 'pending' | 'closed') => {
    if (!selectedChat?.live) return
    updateLiveChat(selectedChat.id, (c) => ({ closed: status === 'closed' ? c.closed ?? { by: 'agent', at: Date.now() } : undefined }))
  }
  const assignLive = (value: string) => {
    if (selectedChat?.live) updateLiveChat(selectedChat.id, () => ({ assignee: value === ME.value ? ME.value : 'none', view: value === ME.value ? 'mine' : 'bot' }))
  }

  const hasSelected = !!(selectedChat || selectedEmail || selectedSlack)
  const rightPanelSections = activeId ? (
    <ChannelRightPanel
      channel={channel}
      inboxName={INBOX_META[channel].name}
      unassigned={view === 'unassigned'}
      conversationId={activeId}
      assignee={selectedChat?.live ? selectedChat.assignee : undefined}
      onAssigneeChange={selectedChat?.live ? assignLive : undefined}
      status={selectedChat?.live ? (selectedChat.closed ? 'closed' : 'open') : selectedChat?.closed ? 'closed' : undefined}
      onStatusChange={selectedChat?.live ? setLiveStatus : undefined}
      values={contactValues(activeContactId)}
      expandedSections={channel === 'email' ? ['emailContact', 'emailAccount'] : ['contact', 'account']}
      sectionExtras={{
        contact: <NpsContactRows key={activeId} contactId={activeContactId} onOpenConversation={openConversation} onOpenAccount={(accountId) => onNavigate?.('customers', { accountId })} />,
        account: <NpsAccountRows key={activeId} contactId={activeContactId} onOpenAccount={(accountId) => onNavigate?.('customers', { accountId })} />,
        emailContact: <NpsContactRows key={activeId} contactId={activeContactId} onOpenConversation={openConversation} onOpenAccount={(accountId) => onNavigate?.('customers', { accountId })} />,
        emailAccount: <NpsAccountRows key={activeId} contactId={activeContactId} onOpenAccount={(accountId) => onNavigate?.('customers', { accountId })} />,
      }}
    />
  ) : undefined

  const onExpandInbox = (id: string, expanded: boolean) => {
    if (!expanded) return
    if (id !== CHAT_INBOX.id && id !== EMAIL_INBOX.id && id !== SLACK_INBOX.id) return
    const firstView = sections.flatMap((s) => s.items).find((i) => i.id === id)?.views?.[0]?.id
    if (firstView) changeView(firstView)
  }

  return (
    <PageLayout
      variant="home"
      nav={<MainNav items={navSampleItems} footerItems={navSampleFooterItems} value="conversations" onChange={(id) => onNavigate?.(id)} user={{ initial: 'J', name: ME.name }} />}
      sidebar={<ConversationsSidebar sections={sections} value={viewId} onChange={changeView} onExpandedChange={onExpandInbox} />}
      rightPanel={hasSelected ? rightPanelSections : undefined}
    >
      <div className="hot-conversations">
        <div className="hot-conversations__list">
          <div className="hot-conversations__list-header">
            {current && 'icon' in current && current.icon && <Icon name={current.icon} size={16} />}
            <span>{current?.label}</span>
          </div>
          <div className="hot-conversations__list-body">
            {listItems.map((c) => (
              <div key={c.id} className="hot-conversations__item-wrap">
                <button type="button" className={`hot-conversations__item${c.id === activeId ? ' hot-conversations__item--selected' : ''}`} onClick={() => setSelected(c.id)}>
                  <span className="hot-conversations__row">
                    <Icon name={INBOX_META[channel].icon} size={16} />
                    <span className="hot-conversations__name">{c.title}</span>
                    <span className="hot-conversations__date">{c.date}</span>
                  </span>
                  <span className="hot-conversations__preview">{c.preview}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
        {selectedChat && <ChatPanel key={selectedChat.id} conversation={selectedChat} />}
        {selectedEmail && (
          <EmailConversation
            key={selectedEmail.id}
            subject={selectedEmail.subject}
            inboxEmail={EMAIL_INBOX.email}
            messages={emailThreads[selectedEmail.id] ?? selectedEmail.messages}
            onSend={(text) => {
              const id = selectedEmail.id
              setEmailThreads((prev) => ({ ...prev, [id]: [...(prev[id] ?? selectedEmail.messages), agentEmail(text)] }))
              scheduleEmailReply(selectedEmail.email, selectedEmail.avatarColor, (reply) =>
                setEmailThreads((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), reply] })),
              )
            }}
          />
        )}
        {selectedSlack && (
          <SlackConversation
            key={selectedSlack.id}
            name={selectedSlack.title}
            channelName={selectedSlack.slackChannel}
            avatarColor={selectedSlack.avatarColor}
            items={slackThreads[selectedSlack.id] ?? selectedSlack.items}
            onSend={(text) => {
              const id = selectedSlack.id
              setSlackThreads((prev) => ({ ...prev, [id]: [...(prev[id] ?? selectedSlack.items), agentMessage(text)] }))
              scheduleSlackReply((reply) =>
                setSlackThreads((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), reply] })),
              )
            }}
            onAddReaction={(mid, emoji) =>
              setSlackThreads((prev) => ({ ...prev, [selectedSlack.id]: addReaction(prev[selectedSlack.id] ?? [], mid, emoji) }))
            }
            onRemoveReaction={(mid, emoji) =>
              setSlackThreads((prev) => ({ ...prev, [selectedSlack.id]: removeReaction(prev[selectedSlack.id] ?? [], mid, emoji) }))
            }
            onDelete={(mid) =>
              setSlackThreads((prev) => ({ ...prev, [selectedSlack.id]: deleteMessage(prev[selectedSlack.id] ?? [], mid) }))
            }
          />
        )}
        {!hasSelected && (
          <div className="hot-conversations__empty">
            <EmptyState icon={channel === 'email' ? 'email' : channel === 'slack' ? 'slack' : 'chat'} title="No conversations" description={`There are no conversations in ${current?.label ?? 'this view'}.`} />
          </div>
        )}
      </div>
    </PageLayout>
  )
}
