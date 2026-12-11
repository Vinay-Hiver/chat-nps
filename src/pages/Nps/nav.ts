/** Where a link between Conversations, Customers and Analytics should land. */
export type NavTarget = {
  accountId?: string
  contactId?: string
  contactTab?: 'conversations' | 'activity'
  conversationId?: string
  customersView?: 'accounts' | 'contacts'
}
export type Navigate = (id: string, target?: NavTarget) => void
