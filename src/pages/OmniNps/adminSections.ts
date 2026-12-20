import type { AdminSidebarSection } from '../../patterns/AdminSidebar'

/** The Admin Panel menu as in the product, with NPS under Self service after Customer Portal. */
export const adminSections: AdminSidebarSection[] = [
  { items: [{ id: 'shared-inbox', label: 'Shared Inbox', icon: 'sminbox' }] },
  {
    title: 'AI',
    items: [
      { id: 'assist-agent', label: 'Assist Agent', icon: 'magic' },
      { id: 'frontline-agent', label: 'Frontline Agent', icon: 'support' },
      { id: 'knowledge-hub', label: 'Knowledge Hub', icon: 'book' },
      { id: 'qa', label: 'QA', icon: 'identity' },
    ],
  },
  {
    title: 'Self service',
    items: [
      { id: 'help-center', label: 'Help Center', icon: 'file' },
      { id: 'web-forms', label: 'Web Forms', icon: 'webform' },
      { id: 'customer-portal', label: 'Customer Portal', icon: 'customerportal' },
      { id: 'nps', label: 'Net Promoter Score', icon: 'csat' },
    ],
  },
  {
    title: 'Data & Integrations',
    items: [
      { id: 'custom-objects', label: 'Custom Objects', icon: 'customobject' },
      { id: 'apps', label: 'Apps', icon: 'apps1' },
      { id: 'developer', label: 'Developer', icon: 'developer' },
      { id: 'hiver-mcp', label: 'Hiver MCP', icon: 'connectors' },
    ],
  },
  { title: 'Organization', items: [{ id: 'users', label: 'Users', icon: 'user' }, { id: 'schedule', label: 'Schedule', icon: 'clock' }, { id: 'settings', label: 'Settings', icon: 'setting' }] },
]
