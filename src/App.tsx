// Omni NPS prototype (Product Spec: Omni NPS + Prototype guide). Opens on Admin Panel › Self service › NPS.
// Main nav switches between Conversations, Customers, Analytics (Reports › NPS is the account-level report) and the Admin Panel.
// /chat-interaction is the visitor's side of the earlier chat NPS; /options opens Widget Design with its layout options.
import { useState } from 'react'
import { AnalyticsPage } from './pages/Analytics/AnalyticsPage'
import { ConversationsPage } from './pages/Conversations/ConversationsPage'
import { CustomersPage } from './pages/Customers/CustomersPage'
import { targetFromUrl } from './pages/Nps/nav'
import type { NavTarget } from './pages/Nps/nav'
import { SharedInboxesPage } from './pages/SharedInboxes'
import { WidgetDesignOptionsPage } from './pages/WidgetDesignOptions/WidgetDesignOptionsPage'
import { ChatInteractionPage } from './pages/ChatInteraction/ChatInteractionPage'
import { NpsProvider } from './pages/OmniNps/store'
import { NpsAdminPage } from './pages/OmniNps/NpsAdminPage'
import { adminSections } from './pages/OmniNps/adminSections'
import { AdminSidebar } from './patterns/AdminSidebar'
import { MainNav } from './patterns/MainNav'
import { navSampleFooterItems, navSampleItems } from './patterns/MainNav/sampleData'
import { PageLayout } from './patterns/PageLayout'

const path = window.location.pathname.replace(/\/$/, '')
const isOptions = path === '/options'

type Page = 'conversations' | 'admin' | 'customers' | 'analytics'
const PAGES: Page[] = ['conversations', 'admin', 'customers', 'analytics']
/** The Admin Panel items that open something; the rest of the menu is shown but does nothing. */
type AdminItem = 'nps' | 'shared-inbox'

export default function App() {
  if (path === '/chat-interaction') return <ChatInteractionPage />
  return <NpsProvider><Screens /></NpsProvider>
}

function Screens() {
  // `visit` changes on every navigation, so a link to another account or conversation re-opens the page there.
  // A link opened in a new tab (?page=customers&accountId=…) starts on that page.
  const [route, setRoute] = useState<{ page: Page; target?: NavTarget; visit: number }>(() => {
    const fromUrl = targetFromUrl()
    return fromUrl && PAGES.includes(fromUrl.page as Page) ? { page: fromUrl.page as Page, target: fromUrl.target, visit: 0 } : { page: 'admin', visit: 0 }
  })
  const [adminItem, setAdminItem] = useState<AdminItem>(isOptions ? 'shared-inbox' : 'nps')
  const navigate = (id: string, target?: NavTarget) => {
    if (PAGES.includes(id as Page)) setRoute((r) => ({ page: id as Page, target, visit: r.visit + 1 }))
  }
  const onAdminNavigate = (id: string) => { if (id === 'nps' || id === 'shared-inbox') setAdminItem(id) }
  const key = route.visit
  if (route.page === 'customers') return <CustomersPage key={key} onNavigate={navigate} target={route.target} />
  if (route.page === 'analytics') return <AnalyticsPage key={key} onNavigate={navigate} />
  if (route.page === 'conversations') return <ConversationsPage key={key} onNavigate={navigate} initialConversationId={route.target?.conversationId} />
  if (adminItem === 'nps') {
    return (
      <PageLayout
        variant="admin"
        nav={<MainNav items={navSampleItems} footerItems={navSampleFooterItems} value="admin" onChange={navigate} user={{ initial: 'J', name: 'John Cole' }} />}
        sidebar={<AdminSidebar sections={adminSections} value="nps" onChange={onAdminNavigate} />}
      >
        <NpsAdminPage />
      </PageLayout>
    )
  }
  if (isOptions) {
    return <SharedInboxesPage channel="chat" inboxId="chat-support" settingsItem="widgetDesign" widgetDesign={WidgetDesignOptionsPage} onNavigate={navigate} onAdminNavigate={onAdminNavigate} />
  }
  return <SharedInboxesPage channel="email" onNavigate={navigate} onAdminNavigate={onAdminNavigate} />
}
