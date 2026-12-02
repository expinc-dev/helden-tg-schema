import { z } from 'zod'
import { phaseSchema } from './phase.js'
import { collectOptionRefs, teamChoiceSchema } from './teamchoice.js'

// Game-level flow. Per-phase syncMode + teamMode already exist; flowMode says
// how the host progresses BETWEEN phases:
//   sequential           = linear next through phaseOrder (host clicks Next).
//   modular-open         = level picker; host jumps to ANY non-played phase.
//                          Played cards are marked "Sudah Dimainkan".
//   modular-progressive  = level picker with progressive unlock. Only the
//                          next-unplayed phase in phaseOrder is tappable; all
//                          later phases show "Locked" until their predecessor
//                          is played. Same picker anchor + End-level model as
//                          modular-open; differs only in which cards are
//                          tappable at a given moment.
// Both modular modes require phaseOrder[0] to be an idle phase (picker anchor).
// Default 'sequential' keeps bundles with no flowMode set working unchanged.
//
// v3 BREAKING RENAME: the pre-3.0 value 'modular' is gone. Bundles that used
// it must migrate to 'modular-open' (identical semantics).
export const flowModeSchema = z.enum(['sequential', 'modular-open', 'modular-progressive'])
export type FlowMode = z.infer<typeof flowModeSchema>

// Firestore Timestamp is not portable into this pure library. Use a Zod branding
// approach: any object with .toDate() OR an ISO string OR a number. Consumers
// (tg-cms/tg-runtime) can refine on their side.
const timestampSchema = z.union([
  z.string(), // ISO
  z.number(), // ms since epoch
  z.object({ seconds: z.number(), nanoseconds: z.number() }).passthrough(), // Firestore Timestamp shape
])
export type SchemaTimestamp = z.infer<typeof timestampSchema>

// 5.11.0: LEVELS — a level groups phases. Off by default (`useLevels: false`), so
// games without levels keep working unchanged. With levels on:
//   - every phase is in exactly one level, except the lobby (phaseOrder[0], idle)
//     and the End phase (last in phaseOrder) which stay outside any level;
//   - `phaseOrder` is still the full flat order (lobby, the phases of level 1,
//     level 2, ..., End) so code that does not know levels still works;
//   - `flowMode` governs how the host moves BETWEEN levels (sequential: next level;
//     modular-*: the host picks a level). Inside a level all phases play in order.
export const levelSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  thumbnailMediaId: z.string().optional(),
  durationMin: z.number().nonnegative().optional(),
  phaseIds: z.array(z.string()), // in play order
})
export type Level = z.infer<typeof levelSchema>

// 5.11.0: DIFFICULTY — the host picks one for the whole session (MBO: "niveau").
// Named "difficulty" in code because "level" (group of phases) and "niveau" are
// the same word in Dutch.
export const difficultySchema = z.object({
  id: z.string(),
  label: z.string(),
})
export type Difficulty = z.infer<typeof difficultySchema>

// 5.11.0: TRACK — each team picks one track (MBO: a suspect); two teams cannot
// pick the same track. Tracked content (content/tracked.ts) is keyed by track id.
// DEPRECATED in 5.13.0: use `teamChoice` (teamchoice.ts) instead; tracked content is
// then keyed by option id. Still parsed so games published with tracks keep working;
// a game should not have both (the runtime prefers teamChoice).
export const trackSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().optional(),
  thumbnailMediaId: z.string().optional(),
})
export type Track = z.infer<typeof trackSchema>

// 5.11.0: GAME TIMER — one countdown for the whole game. Starts when the game
// starts; at 0 it shows 00:00 and does NOT stop the game (the host ends it).
// Live state: sessions/{id}/gameClock (rtdb.ts gameClockSchema).
export const gameTimerSchema = z.object({
  minutes: z.number().int().positive(),
  visibleTo: z.array(z.enum(['host', 'central', 'player'])),
})
export type GameTimer = z.infer<typeof gameTimerSchema>

// Fields shared by GameDraft and PublishedGame (5.11.0). All optional/defaulted.
const gameSetupFields = {
  useLevels: z.boolean().default(false),
  levels: z.array(levelSchema).default([]),
  difficulties: z.array(difficultySchema).optional(),
  tracks: z.array(trackSchema).optional(),
  gameTimer: gameTimerSchema.optional(),
}

// GameDraft — mutable authoring doc (Firestore /games/{gameId}).
export const gameDraftSchema = z.object({
  id: z.string(),
  orgId: z.string(), // the owning Client's id — Client is the tenant/org boundary
  title: z.string(),
  schemaVersion: z.string(),
  phaseOrder: z.array(z.string()),
  flowMode: flowModeSchema.default('sequential'),
  defaults: z.object({
    maxPlayers: z.number().int().positive(),
    maxCentralScreens: z.number().int().positive(),
  }),
  updatedAt: timestampSchema,
  latestPublishedVersionId: z.string().optional(),
  // 5.12.0: Team Choice options of the game (see teamchoice.ts). Absent = no options.
  teamChoice: teamChoiceSchema.optional(),
  ...gameSetupFields,
})
export type GameDraft = z.infer<typeof gameDraftSchema>

// PublishedGame — immutable compiled bundle (Firestore /publishedGames/{gameVersionId}).
// Fully resolved, no lazy refs. Runtime loads exactly this.
export const publishedGameSchema = z.object({
  id: z.string(), // gameVersionId
  gameId: z.string(),
  schemaVersion: z.string(),
  title: z.string(),
  phaseOrder: z.array(z.string()),
  flowMode: flowModeSchema.default('sequential'),
  phases: z.record(z.string(), phaseSchema),
  // 5.12.0: Team Choice options of the game (see teamchoice.ts). Absent = no options and
  // the game plays exactly as before.
  teamChoice: teamChoiceSchema.optional(),
  publishedAt: timestampSchema,
  publishedBy: z.string(),
  ...gameSetupFields,
}).superRefine((game, ctx) => {
  // 5.12.0: every option id used in a phase or block (`onlyForOptions`) or as a key of a
  // code input's `expectedByOption` must be an option of this game. A typo would otherwise
  // hide content from every team without any error. A game that uses none of these fields
  // is not checked, so bundles from before 5.12.0 parse exactly as before.
  // 5.13.0: a `teamchoice` phase needs options to choose from.
  for (const [phaseId, phase] of Object.entries(game.phases)) {
    if (phase.content.type === 'teamchoice' && !game.teamChoice) {
      ctx.addIssue({
        code: 'custom',
        path: ['phases', phaseId, 'content', 'type'],
        message: 'a teamchoice phase needs game.teamChoice (the options to choose from)',
      })
    }
  }
  const refs = collectOptionRefs(game.phases)
  if (refs.length === 0) return
  const known = new Set((game.teamChoice?.options ?? []).map((option) => option.id))
  for (const ref of refs) {
    if (known.has(ref.optionId)) continue
    ctx.addIssue({
      code: 'custom',
      path: ['phases', ...ref.path],
      message: game.teamChoice
        ? `unknown option id "${ref.optionId}": it is not one of teamChoice.options`
        : `option id "${ref.optionId}" is used but the game has no teamChoice`,
    })
  }
})
export type PublishedGame = z.infer<typeof publishedGameSchema>
