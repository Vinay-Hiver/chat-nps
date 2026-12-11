import type { ChatConversation } from '../Conversations/data'
import { RESPONSES, contactById, conversationDate, conversationIdFor } from './data'

const COLORS = ['violet', 'green', 'orange', 'lightBlue', 'purple', 'red', 'yellow'] as const
const at = (iso: string, minutes: number) => new Date(new Date(iso).getTime() - minutes * 60_000)
  .toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** One closed chat per sample NPS answer: the question, the agent's fix and the close. The NPS answer came days later, so it isn't in the thread. */
export function npsConversations(): ChatConversation[] {
  return [...RESPONSES].sort((a, b) => b.date.localeCompare(a.date)).map((r, i) => {
    const contact = contactById(r.contactId)!
    const closed = conversationDate(r)
    return {
      id: conversationIdFor(r), view: 'mine', title: contact.name, avatarColor: COLORS[i % COLORS.length], closed: true, contactId: contact.id,
      date: new Date(closed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      preview: r.topic,
      messages: [
        { kind: 'incoming', text: r.topic, time: at(closed, 14) },
        { kind: 'event', text: 'John Cole joined the conversation', time: at(closed, 13) },
        { kind: 'agent-text', text: r.reply, time: at(closed, 6), sender: 'John Cole' },
        { kind: 'incoming', text: 'Thanks, that works.', time: at(closed, 4) },
        { kind: 'event', text: 'Conversation closed by John Cole', time: at(closed, 3) },
      ],
    }
  })
}
