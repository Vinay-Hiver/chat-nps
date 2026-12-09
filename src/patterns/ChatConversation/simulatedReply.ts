/** Generic things a customer might answer, mimicking a live conversation in the prototype. */
const userReplies = [
  'Thanks, got it!',
  'Okay, will do.',
  'Great, thanks for the update.',
  'Perfect, appreciate it.',
  'Sounds good.',
  'Sure, let me check and get back to you.',
  'Thank you, that helps.',
]

/** Delay before the customer answers, in milliseconds. */
export const userReplyDelay = 2000

/** The time shown on a message sent right now, for example `Nov 12, 10:05 AM`. */
export const nowLabel = () => new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(' at', ',')

/** Calls `add` with a generic customer reply a moment after the agent sends a message. */
export function scheduleUserReplyText(add: (text: string) => void) {
  setTimeout(() => add(userReplies[Math.floor(Math.random() * userReplies.length)]), userReplyDelay)
}
