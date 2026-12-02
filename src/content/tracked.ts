import { z } from 'zod'

// 5.11.0: content that differs per track (e.g. a suspect that a team researches)
// and per difficulty (e.g. a niveau that the host picks for the whole session).
// Shape: { trackId → { difficultyId → variant } }. The ids refer to
// `PublishedGame.difficulties[].id` and, since 5.13.0, to
// `PublishedGame.teamChoice.options[].id` (the team's option); games from 5.11.0 use
// `PublishedGame.tracks[].id` (deprecated). The key name stays `byTrack`.
// A game without tracks/difficulties uses the reserved id "default" on both levels.
export const DEFAULT_TRACK_ID = 'default'
export const DEFAULT_DIFFICULTY_ID = 'default'

export function byTrackSchema<T extends z.ZodTypeAny>(variant: T) {
  return z.record(z.string(), z.record(z.string(), variant))
}

// Text the player sees before (opening) and after (closing) a tracked puzzle,
// plus an optional short briefing (e.g. the police report of the suspect).
// Plain strings: these texts are written per track and niveau, so a Block[]
// per variant would be heavy to author.
export const trackedTextsSchema = z.object({
  opening: z.string().optional(),
  briefing: z
    .array(z.object({ heading: z.string(), text: z.string() }))
    .optional(),
  closing: z.string().optional(),
})
export type TrackedTexts = z.infer<typeof trackedTextsSchema>
