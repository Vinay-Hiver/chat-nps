# Prototype starter (HOT design system)

A ready Vite and React project with the HOT components, tokens and icons.

```bash
npm install
npm run dev
```

`COMPONENTS.md` is the list of components, tokens and page recipes. `CLAUDE.md` tells Claude how to use them. This folder is refreshed from the main repo by `npm run agent-docs`, so do not edit the component folders here: change them in the Storybook repo.

## Omni NPS prototype

Built from the "Omni NPS PRD" and "Prototype" tabs of the Omni NPS doc. NPS here is **relationship NPS**: each contact is asked on their own schedule, away from support moments, never at the end of a chat or as a reply. The app opens on Admin Panel › Self service › NPS. Everything runs on mock data in memory: a reload resets it.

- **A. Admin NPS page:** `src/pages/OmniNps/NpsAdminPage.tsx`
- **B. Prototype controls:** the floating button at the bottom right of every screen (`PrototypeControls.tsx`). The daily check is `check()` in `store.tsx`.
- **C. Chat card** on a mock customer website, **D. NPS email and survey page:** `Surveys.tsx`, shown in the Admin page preview and in the full-screen viewer opened from the controls (1440 px and 375 px).
- **E. NPS report:** Analytics › Reports › NPS (`OmniNpsReport` in `src/pages/Analytics/AnalyticsPage.tsx`, data in `reportData.ts`).

### Assumptions

- NPS starts **off**, as the PRD says. Turn it on before running the check, or every contact reads "Not asked: NPS is off".
- The NPS switch saves straight away after its confirmation. The other settings go through the unsaved-changes bar, and the controls use the saved settings.
- Before "Run today's check" is pressed, the controls show a preview of each contact's status for today. Running the check sends to everyone due: email and Slack start the timer straight away; chat waits for the contact's next visit.
- Order of the check: anonymous, NPS off, excluded domain, no conversation in the activity window, known for too short, asked within the period, open conversation, wait after a conversation closes. The first that applies is the status shown.
- Chat: opening "the chat card on their website" counts as the visit; the card is shown and the timer starts then, whether or not they answer or close it. If the check finds the chat card still unseen after the "send by email after" days (14 by default), it sends by email instead (when the contact has an email address and Email is included).
- Contacts already due when NPS is turned on are spread over the first 30 days in the product. With eight mock contacts, the prototype sends to all of them on the first check.
- The estimate counts the mock contacts who would become due on any day in the next 30, with the current (unsaved) settings. It ignores whether NPS is on.
- "Close a conversation for this contact" adds a closed conversation today on the chosen channel, in that channel's first inbox. Slack-only contacts (Lena Fox) can only close on Slack.
- The daily check runs only when "Run today's check" is pressed, not automatically when the date moves.
- With "Ask for a comment" off, the thank-you message appears under the scale as soon as a score is picked, and the score can still be changed.
- The preview has a **Slack** tab as well as Email, Chat and Survey page (added on request). The Slack message's wording isn't in the PRD: it reuses the email's line and the question, sent by the Hiver Omni app in the Slack inbox's channel, with an "Answer the survey" button.
- A Slack survey opens the survey page with no score picked yet. From the email, the clicked score is already saved.
- Answers given in the viewer are added to the report (dated today) and to the controls' log, with what would appear on the contact and account.
- Report: date ranges are Last 4 weeks and Last 12 weeks (default); the change on each card compares with the period before. NPS is worked out from the rounded shares shown, so promoters % − detractors % always equals the NPS shown.
- Clicking a summary card opens the Contacts tab filtered to that group. The Contacts filter reuses the existing "Show:" group filter.
- Missing HOT components, built plainly from tokens: **Toast** (uses the Tooltip bubble), **Banner** (the "NPS is off" note), a **backdrop** behind the confirmation Modal, and the **mock customer website** with the widget launcher. The Admin sidebar has no "New" badge, so Hiver MCP has none.
- The earlier chat-only report (`NpsReport`) and the end-of-chat survey from NPS style chat CSAT stay in the code (Shared Inbox › Chat › CSAT) but aren't part of this prototype.
