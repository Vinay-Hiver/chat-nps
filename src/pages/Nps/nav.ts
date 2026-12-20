/** Where a link between Conversations, Customers and Analytics should land. */
export type NavTarget = {
  accountId?: string
  contactId?: string
  contactTab?: 'conversations' | 'activity'
  conversationId?: string
  customersView?: 'accounts' | 'contacts'
}
export type Navigate = (id: string, target?: NavTarget) => void

/** A link that opens the prototype on a page, for example Customers at one account or contact. The app reads it on load. */
export function pageUrl(page: string, target: NavTarget = {}) {
  const q = new URLSearchParams({ page })
  Object.entries(target).forEach(([k, v]) => { if (v) q.set(k, v) })
  return `${window.location.pathname}?${q}`
}
export const openInNewTab = (page: string, target?: NavTarget) => window.open(pageUrl(page, target), '_blank', 'noopener')

/** The page and target from the address, when the app was opened from such a link. */
export function targetFromUrl(): { page: string; target: NavTarget } | null {
  const q = new URLSearchParams(window.location.search)
  const page = q.get('page')
  if (!page) return null
  const target: NavTarget = {}
  ;(['accountId', 'contactId', 'contactTab', 'conversationId', 'customersView'] as const).forEach((k) => { const v = q.get(k); if (v) (target as Record<string, string>)[k] = v })
  return { page, target }
}
