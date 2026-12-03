import { z } from 'zod'
import { mediaRefSchema } from './media.js'
import { byTrackSchema, trackedTextsSchema } from './tracked.js'

// 5.11.0: "safelocks" — a safe with up to 4 locks that open one after the other:
//   order     = put the parts in the right order
//   dial      = turn a dial left/right to numbers
//   swipe     = swipe each action left (do not do it) or right (do it)
//   voicemail = listen to a voicemail (max plays) and type the code
// A wrong try resets the lock. Hints translate one hard word each. After the
// last lock the letter from the safe shows. ANSWERS (`order.solution`,
// `dial.steps`, `swipe.cards[].side`, `voicemail.code`) are stripped from the
// player-safe bundle; the runtime checks them against host-seeded secrets.

export const lockKindSchema = z.enum(['order', 'dial', 'swipe', 'voicemail'])
export type LockKind = z.infer<typeof lockKindSchema>

export const orderLockSchema = z.object({
  instruction: z.string(),
  items: z.array(z.string().min(1)).min(2), // shown shuffled
  solution: z.array(z.string().min(1)).min(2), // items in the right order
  // Optional extra fact the instruction refers to (e.g. the button is "green").
  note: z.string().optional(),
  // 5.14.0: a picture per item, keyed by the item text (MBO: the parts of the safe).
  // With pictures the runtime shows image blocks that the team drags into a row from
  // left to right. An item without a picture shows its text.
  images: z.record(z.string(), mediaRefSchema).optional(),
})
export type OrderLock = z.infer<typeof orderLockSchema>

export const dialStepSchema = z.object({
  dir: z.enum(['left', 'right']),
  to: z.number().int().nonnegative(),
  // The turn must pass 0 on the way (e.g. "past the 9 and the 0 to the second 9").
  passZero: z.boolean().optional(),
})
export type DialStep = z.infer<typeof dialStepSchema>

export const dialLockSchema = z.object({
  instruction: z.string(),
  positions: z.number().int().min(2).default(10), // numbers 0..positions-1
  start: z.number().int().nonnegative().default(0),
  steps: z.array(dialStepSchema).min(1),
})
export type DialLock = z.infer<typeof dialLockSchema>

export const swipeLockCardSchema = z.object({
  text: z.string().min(1),
  side: z.enum(['left', 'right']), // right = do it, left = do not do it
})
export type SwipeLockCard = z.infer<typeof swipeLockCardSchema>

export const swipeLockSchema = z.object({
  instruction: z.string(),
  cards: z.array(swipeLockCardSchema).min(1),
})
export type SwipeLock = z.infer<typeof swipeLockSchema>

export const voicemailLockSchema = z.object({
  instruction: z.string().optional(),
  audioMediaId: z.string().optional(),
  audioUrl: z.string().optional(),
  transcript: z.string().optional(), // host-only reference; stripped for players
  maxPlays: z.number().int().positive().default(3),
  code: z.string().min(1),
})
export type VoicemailLock = z.infer<typeof voicemailLockSchema>

export const safeHintSchema = z.object({
  id: z.string().min(1),
  word: z.string().min(1),
  translation: z.string().min(1),
  // 5.14.0: the lock this hint belongs to; the hint button of that lock offers it.
  // Absent = a hint for the whole safe (offered at every lock), as before.
  lock: lockKindSchema.optional(),
})
export type SafeHint = z.infer<typeof safeHintSchema>

export const safeLocksVariantSchema = trackedTextsSchema.extend({
  locks: z.object({
    order: orderLockSchema.optional(),
    dial: dialLockSchema.optional(),
    swipe: swipeLockSchema.optional(),
    voicemail: voicemailLockSchema.optional(),
  }),
  hints: z.array(safeHintSchema).optional(),
  // 5.14.0: a screen before the first lock that splits the team into roles (MBO: one
  // reads the English instructions aloud, the other operates the safe; swap roles per
  // lock). Per variant, so the text can differ per niveau. Absent = no role screen.
  roleScreen: z
    .object({
      title: z.string().optional(),
      text: z.string().min(1),
    })
    .optional(),
  // The letter that shows when the safe is open.
  letter: z.object({ title: z.string().optional(), text: z.string() }).optional(),
})
export type SafeLocksVariant = z.infer<typeof safeLocksVariantSchema>

export const safeLocksContentSchema = z.object({
  type: z.literal('safelocks'),
  instructions: z.string().optional(),
  byTrack: byTrackSchema(safeLocksVariantSchema),
})
export type SafeLocksContent = z.infer<typeof safeLocksContentSchema>
