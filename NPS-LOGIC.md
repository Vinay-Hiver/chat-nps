# Omni NPS: logic and edge cases

How relationship NPS decides **who** is asked, **when**, **on which channel**, and **what happens after**. It covers the setup at Admin Panel → Self service → NPS: one setup for the whole account, for all channels.

Each rule is tagged:
- **Built:** works this way in the prototype today.
- **Proposed:** a sensible default that nobody has confirmed yet.
- **Open:** needs a decision.

Code references: `src/pages/OmniNps/store.tsx` (`check()`, `audienceFor()`) and `src/pages/OmniNps/NpsAdminPage.tsx`.

---

## 1. Settings and defaults

| Setting | Default | Notes |
|---|---|---|
| NPS on/off | Off | Disabled when NPS isn't on the account's plan. |
| Question | "How likely are you to recommend Acme Robotics to a friend or colleague?" | Plain text with the company name filled in, max 120 characters. Can't be empty. |
| Scale end labels | "Not at all likely" / "Extremely likely" | Fixed for now. They come back with language support. |
| Follow-up question | On | One question per group: detractors (0–6), passives (7–8), promoters (9–10). |
| Thank-you message | One message for all | Or a different message for each group. |
| Channels | Email, Live chat, Slack all on | WhatsApp, SMS and voice aren't available yet. At least one channel must stay on. |
| Inboxes | Support, Customer Success, Website chat, Customer Slack channels | Billing is off. You can only tick an inbox under a channel that's on. |
| Who to ask (conditions) | None | No conditions means everyone with a conversation in the chosen inboxes. |
| Never ask | Domain `acmerobotics.com` | Also accounts and contacts picked by hand. |
| Ask every | 90 days | 30 / 60 / 90 / 180, or a custom number of days from 1 to 365. |
| Start sending / Stop sending | Immediately; stop "Never" | Or start on a custom date, and stop "On a date", which must be after the start date. |
| Resend if no answer | On, after 48 hours | 24 h / 48 h / 3 days, or custom 1–30 days. Only once. |
| Website and in-app pages | `app.acmerobotics.com/*`, `acmerobotics.com/pricing` | Logged-in users only. You can also use the embed code or the NPS link. |
| Send a copy of each response | Every response, to Kavya and `cs-leads@` | Or detractors only, or only responses with a follow-up answer. |

---

## 2. Who is asked

The daily check runs these steps for each contact, in this order. **The first step that fails decides the reason** shown in "See all … contacts that match".

1. **An identified contact.** Anonymous chat visitors are never asked. **Built**
2. **Reachable.** The contact needs a verified email, a phone number, or a Slack conversation. **Built**
3. **NPS is on.** **Built**
4. **Not in Never ask.** Checked against the contact, then their account, then their email domain. Never ask always beats Who to ask. **Built** in the audience list; see gap G1.
5. **Recent activity.** At least one conversation in a chosen inbox within the last **180 days**. An open conversation counts however old it is. **Built**
6. **Channel available.** The channel of that conversation must be supported (email, chat or Slack), connected on the account, and switched on in NPS settings. If the latest conversation is on a channel that's off, the contact's latest conversation on a channel that's on (within 180 days) is used instead. They're skipped only when there's none. **Built** (decided Dec 20).
7. **Matches Who to ask.** Conditions run top to bottom. Each AND or OR joins a row to the result so far, so there is no grouping. A condition with no value, or on a field the contact has no data for, doesn't narrow the list. **Built** in the audience list; see gap G1.
8. **Within the sending window.** Today is on or after "Start sending from", and on or before "Last day" if one is set. **Proposed:** the setting is built, but the check doesn't use it yet (G1).

The number in **"See all X contacts that match"** and the list in the side sheet use the same rules. They count contacts who would be asked; they aren't a send forecast.

---

## 3. When they're asked

- **Once per period, across all channels.** A contact asked on any channel isn't asked again until the period has passed, for example 90 days. **Built**
- **Sends are spread across the period** so answers come in steadily, not all on day one. **Proposed:** shown in the UI, not modelled.
- **Wait after a conversation.** No survey while the contact has an open conversation. An open conversation that has been quiet for **14 days** stops holding the survey back. After a conversation closes, NPS waits **7 days**. **Built**
- **Start and stop.** Nothing goes out before the start date. After the last day, NPS stops sending; existing answers stay. **Proposed:** when the last day passes, the NPS switch turns itself off and the admin is notified.
- **Resend.** If there's no answer after the chosen delay, the same survey is sent **once** more on the same channel. It isn't resent if the contact answered, opened a new conversation, or was added to Never ask in the meantime. **Proposed:** the setting is built, but the logic isn't (G1).

---

## 4. Which channel

- **Built:** the survey goes on the channel of the contact's **latest conversation** in a chosen inbox within the 180 days.
- **Built:** if that channel is turned off for NPS, it falls back to their latest conversation on a channel that's on. The sample in "See all … contacts" only knows each contact's last conversation, so there it shows the skip reason instead.
- **Email:**
  - **Built:** it's sent from the inbox of the contact's latest email conversation, so it comes from an address they know.
  - **Open:** the code holds two conflicting notes. One says the subject is fixed ("Quick question from Acme Robotics"); the other says the email is a reply in their last thread. Pick one (open decision 2).
- **Live chat:**
  - **Built:** the card waits for the contact's next visit. If they don't visit within **14 days** and they have an email address and email is connected, it goes by email instead; otherwise it keeps waiting.
  - **Built:** the contact counts as asked when the card is shown, not when it's queued.
- **Slack:** **Built:** it's posted in the customer's Slack channel where their last conversation was.
- **Website and in-app:**
  - **Proposed:** the widget shows NPS on the listed pages to logged-in users who are due. That counts as being asked, the same as any other channel.
  - **Proposed:** answers through the NPS link are saved on the contact if they're logged in or their email is known. Otherwise they're stored without a contact.

---

## 5. After they answer

- **Built:** the score and comment are saved on the **contact** and roll up to their **account**. No conversation is created.
- **Built:** a contact with no account counts under "No account" in the report.
- **Built:** answering the same survey again replaces the earlier answer. Only the latest answer per survey counts.
- **Built:** the contact's latest NPS score, group and date are contact fields, so they can be used in Automations.
- **Built:** copies are emailed to the chosen agents and addresses, according to "For": every response, detractors only, or only responses with a follow-up answer.
- **Built:** the follow-up question and the thank-you message depend on the score group.

---

## 6. Edge cases

| # | Case | Behaviour | Status |
|---|---|---|---|
| E1 | Contact on the company's own domain | Never asked: `acmerobotics.com` is in Never ask by default. | Built |
| E2 | Contact in Never ask who also matches Who to ask | Never ask wins. | Built |
| E3 | Contact is anonymous (chat visitor without email) | Never asked. | Built |
| E4 | Last conversation is in an inbox that isn't chosen | The latest conversation in a **chosen** inbox decides the channel. If there's none within 180 days, they aren't asked. | Built (see G2) |
| E5 | Last conversation is on WhatsApp, SMS or voice | Not asked yet: "not available yet". | Built |
| E6 | Channel is turned off in NPS | Fall back to their latest conversation on a channel that's on, within 180 days. Skipped only if there's none. | Built |
| E7 | Channel isn't connected on the account | Not asked. | Built |
| E8 | Admin switches off the last channel that's on | Blocked, with the tooltip "NPS needs at least one channel." | Built |
| E9 | Every inbox under the channels that are on is unticked | Can't save: "Choose at least one inbox." | Built |
| E10 | Asked on email, then chats a week later | Not asked on chat: the period is shared across channels. | Built |
| E11 | Open conversation when NPS is due | Waits until it closes, plus 7 days. If it has been quiet for 14 days, it no longer blocks. | Built |
| E12 | Chat card queued, but the contact never visits | After 14 days it goes by email, if possible. | Built |
| E13 | Contact answers, then the admin changes the question | Old answers keep the question they were asked. New surveys use the new text. | Proposed |
| E14 | Settings change mid-period (conditions, channels, Never ask) | Applies from the next daily check. Surveys already sent stay valid and their answers count. | Proposed |
| E15 | NPS is switched off and on again | The period clock is kept: contacts asked recently aren't asked again early. | Proposed |
| E16 | Period shortened, for example from 90 to 30 days | Contacts last asked over 30 days ago become due at the next check. Their sends are spread out, not all at once. | Proposed |
| E17 | Contact belongs to more than one account | Their answer counts for their primary account only. | Proposed |
| E18 | Two contacts are merged | The merged contact keeps the most recent "last asked" date and every answer. | Proposed |
| E19 | Contact answers after the stop date | The answer is still saved: stopping only stops new sends. | Proposed |
| E20 | Customer replies to the NPS email with text | **Open**: see open decision 1. | Open |
| E21 | Customer wants to stop getting NPS | The NPS email has an Unsubscribe link. Unsubscribing stops NPS for the contact on every channel, not just email. Chat and Slack have no link; admins can add anyone to Never ask. | Decided |
| E22 | Contact is due for NPS when a conversation closes that also sends CSAT | Both can go out: CSAT is about the conversation, NPS about the relationship. The Replace CSAT setting was removed. | Decided |
| E23 | Start date in the past | Sending starts at the next daily check. | Proposed |
| E24 | Condition with an empty value | Ignored: it doesn't narrow the list. | Built |
| E25 | Unanswered resend, then the contact opens a new conversation | No resend: the new conversation resets the wait. | Proposed |

---

## 7. Decisions

**Decided on Dec 20:**
- **Channel switched off:** fall back to the contact's most recent conversation on a channel that's on, within 180 days. Skip them this period only if there's none.
- **Replace CSAT with NPS:** removed. CSAT and NPS stay separate.
- **Opting out:** the NPS email has an Unsubscribe link (shown in the email preview). An unsubscribe applies to the contact on every channel. Admins can also use Never ask.
- **Saving while live:** every save after the first one following switching NPS on shows "Save changes?": changes apply to surveys sent from now on; surveys already sent, and their answers, stay as they are.
- **Conditions:** grouping and value pickers are done.
- **Report:** separate Accounts and Contacts sections; each opens in a new tab. Delivery by channel removed. The empty state is already handled in production.

**Questions for the PM** (open as of Dec 20, most important first):

*Behaviour*
1. **Replies to the NPS email.** Does a text reply become a new conversation in the inbox it was sent from, or a comment on their NPS answer? *Suggested: a new conversation, tagged NPS, with no score recorded.*
2. **Email subject.** A fixed subject ("Quick question from {company}") or a reply in the contact's last thread? *Suggested: a fixed subject; a reply in an old thread can reopen it.*
3. **Anonymous answers from the embed code or link.** Do they count toward NPS, show apart, or not count? Does the period rule apply, or can one person answer every day?
4. **Slack shared channels.** The survey is posted where the whole customer team sees it. Who can answer, and whose answer counts for the contact?
5. **Contact in more than one account.** Does their answer count for their primary account only (E17)?

*What admins see*

6. **The 6-month "recent conversation" rule.** Only conversations in the chosen inboxes from the last 180 days (or still open) can trigger a survey or be used for the channel fallback. Keep it hidden, explain it in a line under Who to ask, or make it a setting?
7. **The waiting rules.** The 7-day wait after a conversation closes, and the hold while one is open. Should the page explain them?
8. **Follow-up on copies.** Who owns the follow-up on a detractor's copied answer? Is an owner or assignment needed?

*Rules to sign off* (proposed in the edge cases above)

9. Changing the question: old answers keep their question; new surveys use the new text (E13).
10. Switching NPS off and on keeps each contact's "last asked" date (E15).
11. Shortening the period: contacts who become due are spread out, not all sent at once (E16).
12. Merged contacts keep the latest "last asked" date and every answer (E18).
13. An answer after the stop date is still saved (E19).
14. An unanswered resend is cancelled if the contact opens a new conversation (E25).

---

## 8. Gaps between the prototype and these rules

- **G1:** the daily check (`check()`) doesn't yet use Never ask accounts or contacts, Who to ask conditions, the start and stop dates, or resends. Only the audience list (`audienceFor()`) applies Never ask and the conditions.
- **G2:** `audienceFor()` uses the contact's single last inbox. `check()` uses their latest conversation in a **chosen** inbox. These should be the same rule, the one in E4.
