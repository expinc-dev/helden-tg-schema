import { z } from 'zod'
import { mediaRefFields } from './media.js'
import { byTrackSchema, trackedTextsSchema } from './tracked.js'

// 5.11.0: "lettercorrect" — the team reads letters with errors in them, clicks a
// wrong word and types the right word. A damaged letter has gaps ({{gapId}} in the
// text) that the team fills. Done when every error is corrected and every gap is
// filled. ANSWERS (`right`, `gaps[].word`) are stripped from the player-safe
// bundle; the runtime checks them against host-seeded secrets.

export const letterErrorSchema = z.object({
  // The wrong word as it is written in `text`.
  wrong: z.string().min(1),
  // The right word.
  right: z.string().min(1),
  // Which occurrence of `wrong` in `text` is the error (1-based). Default 1.
  occurrence: z.number().int().positive().optional(),
  // Kind of error, for the host overview (e.g. "d/t", "die/dat").
  kind: z.string().optional(),
})
export type LetterError = z.infer<typeof letterErrorSchema>

export const correctableLetterSchema = z.object({
  title: z.string(),
  text: z.string(),
  errors: z.array(letterErrorSchema),
})
export type CorrectableLetter = z.infer<typeof correctableLetterSchema>

export const letterGapSchema = z.object({
  id: z.string().min(1), // matches {{id}} in the text
  word: z.string().min(1),
  // Optional choices: when present the player picks a word instead of typing.
  options: z.array(z.string()).optional(),
})
export type LetterGap = z.infer<typeof letterGapSchema>

export const gapLetterSchema = z.object({
  title: z.string(),
  note: z.string().optional(),
  text: z.string(), // contains {{gapId}} markers
  gaps: z.array(letterGapSchema),
  // 5.14.0: a picture of the damaged letter (burnt, torn, stained), shown with it.
  ...mediaRefFields,
})
export type GapLetter = z.infer<typeof gapLetterSchema>

export const letterCorrectVariantSchema = trackedTextsSchema.extend({
  letters: z.array(correctableLetterSchema),
  gapLetter: gapLetterSchema.optional(),
})
export type LetterCorrectVariant = z.infer<typeof letterCorrectVariantSchema>

// 5.14.0: how a wrong try is reported. 'item' = the wrong word or gap is marked (as
// before). 'count' = only how many errors or open gaps are still left in that letter,
// so the team does not learn which one is wrong.
export const letterFeedbackSchema = z.enum(['item', 'count'])
export type LetterFeedback = z.infer<typeof letterFeedbackSchema>

export const letterCorrectContentSchema = z.object({
  type: z.literal('lettercorrect'),
  instructions: z.string().optional(),
  // 5.14.0: the letters open one after the other: the next letter (and then the
  // damaged letter) opens when the one before is fully correct. Absent/false = all
  // letters show at once, as before.
  sequential: z.boolean().optional(),
  // 5.14.0: see letterFeedbackSchema. Absent = 'item'.
  feedback: letterFeedbackSchema.optional(),
  // 5.14.0: false = the variant's `briefing` (e.g. the police report, which the teams
  // have on paper) is not shown on the team's device; the host still sees it.
  // Absent/true = shown, as before.
  briefingOnDevice: z.boolean().optional(),
  byTrack: byTrackSchema(letterCorrectVariantSchema),
})
export type LetterCorrectContent = z.infer<typeof letterCorrectContentSchema>
