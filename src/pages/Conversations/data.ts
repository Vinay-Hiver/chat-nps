import type { ComponentProps } from 'react'
import type { Avatar, AvatarColor } from '../../components/Avatar'
import type { EmailThreadMessage } from '../../patterns/EmailConversation'
import { emailAgentAddress } from '../../patterns/EmailConversation/emailThread'
import type { SlackThreadItem } from '../../patterns/SlackConversation'
import { npsConversations } from '../Nps/conversations'

/** The shared inboxes shown in Conversations, matching Admin panel > Shared Inboxes. */
export const CHAT_INBOX = { id: 'chat-support', name: 'Chat-Support' }
export const EMAIL_INBOX = { id: 'email-support', name: 'Customer Support', email: 'support@northwind.io' }
export const SLACK_INBOX = { id: 'slack-escalations', name: 'Customer Escalations' }

/** `event` is a line across the thread, such as "John Cole has joined the conversation". */
export type ChatMessage =
  | { kind: 'incoming' | 'agent-text' | 'event'; text: string; time: string; sender?: string }
  /** The visitor's NPS answer, shown in the conversation's activity (NPS spec §7). */
  | { kind: 'nps'; score: number; comment?: string; time: string }

export type ChatConversation = {
  id: string
  /** The sidebar view it sits in. */
  view: 'unassigned' | 'bot' | 'mine'
  title: string
  avatarColor: ComponentProps<typeof Avatar>['color']
  date: string
  preview: string
  messages: ChatMessage[]
  /** Started from /chat-interaction: replies go to the visitor's tab instead of a canned answer. */
  live?: boolean
  /** Live chats only: who it is assigned to (`none` while the bot has it). */
  assignee?: string
  /** Live chats only: ended by either side. */
  closed?: boolean
  /** Sample NPS chats: the contact who answered, for the right panel's NPS section. */
  contactId?: string
}

/**
 * Closed chats that ended with an NPS answer, in Mine, newest first. Chats from /chat-interaction are added on top
 * (see liveChats.ts).
 */
export const chatConversations: ChatConversation[] = npsConversations()

export type EmailConversationItem = {
  id: string
  view: 'mine' | 'unassigned' | 'team' | 'tickets'
  title: string
  email: string
  subject: string
  avatarColor: AvatarColor
  date: string
  preview: string
  contactId?: string
  messages: EmailThreadMessage[]
}

export const emailConversations: EmailConversationItem[] = [
  {
    id: 'email-1',
    view: 'mine',
    title: 'Priya Nair',
    email: 'priya@rivermill.com',
    subject: 'Question about invoice #4821 and meter calibration',
    avatarColor: 'violet',
    date: 'Nov 14',
    preview: 'Thank you. How long will the refund take?',
    contactId: 'priya',
    messages: [
      { id: 'e1-1', email: 'priya@rivermill.com', avatarColor: 'violet', time: 'Nov 14, 09:20 AM', body: 'Hi Support,\n\nWe were billed twice for our annual sensor calibration plan on invoice #4821. Could you check and refund the duplicate charge?' },
      { id: 'e1-2', email: emailAgentAddress, avatarColor: 'lightBlue', time: 'Nov 14, 09:45 AM', body: 'Hello Priya,\n\nThanks for flagging this. I verified the duplicate charge on invoice #4821 and have initiated a refund for the second payment.' },
      { id: 'e1-3', email: 'priya@rivermill.com', avatarColor: 'violet', time: 'Nov 14, 10:02 AM', body: 'Thank you. How long will the refund take to reflect on our card?' },
    ],
  },
  {
    id: 'email-2',
    view: 'unassigned',
    title: 'Sam Ortiz',
    email: 'sam@northgatefoods.com',
    subject: 'Adding 12 operators ahead of the Q4 shift rollout',
    avatarColor: 'green',
    date: 'Nov 13',
    preview: 'Can we bulk import their emails via CSV?',
    contactId: 'sam',
    messages: [
      { id: 'e2-1', email: 'sam@northgatefoods.com', avatarColor: 'green', time: 'Nov 13, 02:15 PM', body: 'Hi team,\n\nWe are onboarding 12 new shift supervisors next Monday. Can we bulk import their email addresses via CSV or do we need to invite them one by one?' },
    ],
  },
  {
    id: 'email-3',
    view: 'mine',
    title: 'Owen Hart',
    email: 'owen@bluefinpack.com',
    subject: 'Re: Sensor install diagram for Line 3',
    avatarColor: 'orange',
    date: 'Nov 11',
    preview: 'Confirmed the clamp placement on the motor feed.',
    contactId: 'owen',
    messages: [
      { id: 'e3-1', email: 'owen@bluefinpack.com', avatarColor: 'orange', time: 'Nov 11, 11:05 AM', body: 'Hi John,\n\nOur maintenance lead is wiring Line 3 today. Could you confirm whether the CT clamp goes on the motor feed or the main breaker?' },
      { id: 'e3-2', email: emailAgentAddress, avatarColor: 'lightBlue', time: 'Nov 11, 11:22 AM', body: 'Hi Owen,\n\nIt goes on the motor feed downstream of the VFD. Let me know once readings start appearing on the dashboard.' },
    ],
  },
  {
    id: 'email-4',
    view: 'team',
    title: 'Ivan Petrov',
    email: 'ivan@corvex.io',
    subject: 'Gateway firmware schedule for Plant B',
    avatarColor: 'lightBlue',
    date: 'Nov 10',
    preview: 'Please push updates during our Sunday maintenance window.',
    contactId: 'ivan',
    messages: [
      { id: 'e4-1', email: 'ivan@corvex.io', avatarColor: 'lightBlue', time: 'Nov 10, 08:40 AM', body: 'Hello,\n\nOur Plant B gateways rebooted at 2 AM during a run. Could we move automatic firmware updates to Sundays between 6 AM and 8 AM CET?' },
      { id: 'e4-2', email: emailAgentAddress, avatarColor: 'lightBlue', time: 'Nov 10, 09:05 AM', body: 'Hi Ivan,\n\nI have moved Plant B to the Sunday 6–8 AM CET maintenance window so weekday runs stay uninterrupted.' },
    ],
  },
]

export type SlackConversationItem = {
  id: string
  view: 'unassigned' | 'mine' | 'allAssigned' | 'pending' | 'closed'
  title: string
  slackChannel: string
  avatarColor: AvatarColor
  date: string
  preview: string
  contactId?: string
  items: SlackThreadItem[]
}

export const slackConversations: SlackConversationItem[] = [
  {
    id: 'slack-1',
    view: 'mine',
    title: 'Ana Lopez',
    slackChannel: 'plant-alerts',
    avatarColor: 'orange',
    date: 'Nov 15',
    preview: 'Awesome, we see the test alert in #plant-alerts now 🙌',
    contactId: 'ana',
    items: [
      { id: 's1-1', from: 'user', text: 'Hey team, our #plant-alerts webhook missed two downtime triggers this morning.', time: 'Nov 15, 04:11 PM' },
      { id: 's1-2', from: 'agent', text: 'Checking on that now — looks like the Slack webhook token rotated overnight. I have reconnected it for you!', time: 'Nov 15, 04:13 PM', reactions: { '✅': 1 } },
      { id: 's1-3', from: 'user', text: 'Awesome, we see the test alert in #plant-alerts now 🙌', time: 'Nov 15, 04:16 PM' },
    ],
  },
  {
    id: 'slack-2',
    view: 'unassigned',
    title: 'Hannah Moore',
    slackChannel: 'escalations',
    avatarColor: 'red',
    date: 'Nov 15',
    preview: 'Can someone look at our break-schedule alert rules today?',
    contactId: 'hannah',
    items: [
      { id: 's2-1', from: 'user', text: 'Can someone look at our break-schedule alert rules today? Alerts are still firing during shift handover.', time: 'Nov 15, 11:02 AM' },
    ],
  },
  {
    id: 'slack-3',
    view: 'mine',
    title: 'Zara Ali',
    slackChannel: 'support',
    avatarColor: 'green',
    date: 'Nov 12',
    preview: 'You can schedule a Monday digest under Reports › Schedules › Slack.',
    contactId: 'zara',
    items: [
      { id: 's3-1', from: 'user', text: 'Quick question — can we export weekly OEE straight to Slack every Monday morning?', time: 'Nov 12, 02:30 PM' },
      { id: 's3-2', from: 'agent', text: 'Yes! You can schedule a Monday digest under Reports › Schedules › Slack.', time: 'Nov 12, 02:35 PM', reactions: { '👍': 1 } },
    ],
  },
]
