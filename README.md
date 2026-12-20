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
- **NPS belongs to the contact, not a conversation:** the survey goes out days after a conversation closes, so the score is about the relationship. Conversations show no score (no line in the thread, no tag on conversation cards). The contact's Activity tab shows "Answered NPS" as its own event, dated when they answered, alongside their closed conversations. The account's NPS signal lists the contacts who answered and opens the contact.
- **Connected channels (prototype control):** the "Connected:" picker at the top right of the NPS page sets which channels the account has. Only those are listed under Channels and in the preview, and NPS goes out only on them: the latest conversation on a connected channel, else email if we have the address, else not asked. The Survey page card and tab show only when Email or SMS is connected. No status tags: a listed channel is a working one.
- Ask period: 30, 60, 90 or 180 days, or Custom period (a number field, 1 to 365 days; empty or invalid blocks Save).
- **new-nps (from the PM's "NPS in Omni" prototype):** the admin page now has four cards in the PM's order. **Survey**: question (120 characters, `{company}`), labels under 0 and 10, a follow-up per group, and a message after answering per group. **Audience and schedule**: ask every 30/60/90/6 months or a custom date range, "Replace CSAT with NPS when a conversation closes", inboxes (WhatsApp, SMS and Phone are "not available yet") and "Who to ask" conditions on account, contact or conversation fields. **How it's sent**: Email, Live chat and Slack only; a follow-up if there's no answer; widget pages, embed code and NPS link. **Responses and alerts**: saved on the contact and account, no conversation created; copies to agents and email addresses. The right column adds an estimate of who will be asked.
- Previews follow the PM: the email is a reply in the contact's last thread with "Stop these surveys"; chat shows the question in the widget when the chat ends (tick "Visitor left before the chat ended" for the email fallback); Slack posts in the thread, mentioning the requester.
- Customers: Contacts show NPS score, NPS group and NPS date as separate columns and read-only fields (with a lock note); the account's NPS row has "See who answered".
- From the admin review (Dec 18): the question is plain text the admin edits (no `{company}`); "Start sending from" and "Stop sending" (Never / On a date) sit under Ask every (hidden for a custom date range); a "Never ask" group (email domains, accounts, contacts); a switch per channel in How it's sent (a contact whose last conversation was on a channel that's off isn't asked that period); and "See who matches" / "View list" open a side sheet of sample contacts who will and won't be asked, with the reason. The estimate is scaled from that sample (`AUDIENCE` in `store.tsx`). HOT has no side sheet component, so the sheet is plain markup with tokens.
- Cards (Dec 18): Survey; Audience (each channel's switch with its inboxes as checkboxes, Who to ask with a drill-in field picker, Never ask); Schedule and sending (Ask every, start and stop, follow-up survey, Replace CSAT, website and in-app); Responses and alerts. "See all X contacts that match" opens a side sheet; the count and the list come from the same ~1,200 sample contacts.
- Left out on purpose for now: moving the NPS report into Customers, and the contact's score in the agent's conversation list.
- **Account-level setup (overall-nps-2, from the Dec 9 review with Vertika):** one question, follow-ups and thank-you for every channel; no channel switches and no per-channel questions. The Channels card lists Email, Chat, Slack, WhatsApp and SMS as ready. Voice isn't listed (not used for NPS).
- **Which channel (assumption, to confirm):** the channel of the contact's latest conversation. "Email first" can't hold with Slack in M1, since Slack contacts nearly always have an email. Phone-only contacts get WhatsApp if they've used it, else SMS. Contacts without a verified email or phone aren't asked.
- Email goes from the inbox of the contact's latest email conversation (no "Send from" setting). The subject is fixed by Hiver and shown read-only.
- Chat: opening "the chat card on their website" counts as the visit; the card is shown and the timer starts then, whether or not they answer or close it. If it's still unseen after 14 days (fixed), the check sends by email instead, when the contact has an email address.
- WhatsApp: the admin picks an approved template; templates waiting for Meta are listed but can't be picked. The 0–10 list has 11 rows, and Meta's list limit is believed to be 10: to check.
- Slack: 0–10 number buttons in the message, like Slack CSAT; the score is saved in Slack and the follow-up is asked in the thread (no link).
- SMS: a text with a link to the survey page, which opens with no score picked.
- Survey page: shows the uploaded logo (kept only for the session), else the company name. No Hiver branding.
- Contacts already due when NPS is turned on are spread over the first 30 days in the product. With eight mock contacts, the prototype sends to all of them on the first check.
- The estimate counts the mock contacts who would become due on any day in the next 30, with the current (unsaved) settings. It ignores whether NPS is on.
- "Close a conversation for this contact" adds a closed conversation today on the chosen channel, in that channel's first inbox. Slack-only contacts (Lena Fox) can only close on Slack.
- The daily check runs only when "Run today's check" is pressed, not automatically when the date moves.
- With "Ask for a comment" off, the thank-you message appears under the scale as soon as a score is picked, and the score can still be changed.
- The preview has a tab for each channel plus the Survey page; each channel row's "Preview" opens its tab. From the email, the clicked score is already saved on the survey page.
- The mock report includes WhatsApp and SMS answers.
- Answers given in the viewer are added to the report (dated today) and to the controls' log, with what would appear on the contact and account.
- Report: date ranges are Last 4 weeks and Last 12 weeks (default); the change on each card compares with the period before. NPS is worked out from the rounded shares shown, so promoters % − detractors % always equals the NPS shown.
- Clicking a summary card opens the Contacts tab filtered to that group. The Contacts filter reuses the existing "Show:" group filter.
- Missing HOT components, built plainly from tokens: **Toast** (uses the Tooltip bubble), **Banner** (the "NPS is off" note), a **backdrop** behind the confirmation Modal, and the **mock customer website** with the widget launcher. The Admin sidebar has no "New" badge, so Hiver MCP has none.
- The earlier chat-only report (`NpsReport`) and the end-of-chat survey from NPS style chat CSAT stay in the code (Shared Inbox › Chat › CSAT) but aren't part of this prototype.
