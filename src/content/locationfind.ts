import { z } from 'zod'
import { mediaRefFields } from './media.js'
import { byTrackSchema, trackedTextsSchema } from './tracked.js'

// 5.11.0: "locationfind" — the team chooses a building, then a room of that
// building, and sends the answer. With `singleAttempt` (default true) the answer
// can be sent one time only. ANSWER (`answer`) is stripped from the player-safe
// bundle; the runtime checks it against host-seeded secrets.
//
// 5.14.0 (MBO Level 3):
//  - `steps: 'building_then_room'`: step 1 the team picks the building and checks it;
//    only when the building is right does step 2 (the room) open, and the rooms come
//    from that building only. Absent/'together' = building and room are sent together.
//  - `maxAttempts`: how many tries a team has (per step in two-step mode). Absent =
//    falls back to `singleAttempt` (true = 1 try, false = no limit).
//  - Per building and room: a picture, a short `detail` (MBO: the room's volume,
//    "36 L") and `wrongFeedback` (shown when the team picks it and it is wrong, e.g.
//    "Too far: the agents cannot get there before 14:00"). Feedback text is not an
//    answer, so it stays in the player-safe bundle.
//  - Per variant: `task` (the assignment, which differs per niveau), `helpText` (shown
//    behind a "Need help?" button; absent = no button) and `buildingFoundText` (shown
//    when step 1 is right).
//
// 5.15.0 (MBO BRIGHT-3386), per variant, only with `steps: 'building_then_room'`:
//  - `buildingMode`: 'choose' (absent, as before) = the team picks the building;
//    'given' = the building is told, the team only picks the room (the building is no
//    secret, so `answer.buildingId` stays in the player-safe bundle); 'open' = the
//    team TYPES the building name in step 1.
//  - `answer.buildingAnswer`: for 'open', the accepted spellings separated by "|"
//    (max 4), compared case-insensitive with spaces collapsed. Part of `answer`, so
//    stripped from the player-safe bundle.

export const locationRoomSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  detail: z.string().optional(),
  wrongFeedback: z.string().optional(),
  ...mediaRefFields,
})
export type LocationRoom = z.infer<typeof locationRoomSchema>

export const locationBuildingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  rooms: z.array(locationRoomSchema).min(1),
  detail: z.string().optional(),
  wrongFeedback: z.string().optional(),
  ...mediaRefFields,
})
export type LocationBuilding = z.infer<typeof locationBuildingSchema>

export const locationBuildingModeSchema = z.enum(['choose', 'given', 'open'])
export type LocationBuildingMode = z.infer<typeof locationBuildingModeSchema>

export const locationFindVariantSchema = trackedTextsSchema.extend({
  buildings: z.array(locationBuildingSchema).min(1),
  answer: z.object({
    buildingId: z.string(),
    roomId: z.string(),
    buildingAnswer: z.string().optional(),
  }),
  buildingMode: locationBuildingModeSchema.optional(),
  task: z.string().optional(),
  helpText: z.string().optional(),
  buildingFoundText: z.string().optional(),
})
export type LocationFindVariant = z.infer<typeof locationFindVariantSchema>

export const locationStepsSchema = z.enum(['together', 'building_then_room'])
export type LocationSteps = z.infer<typeof locationStepsSchema>

export const locationFindContentSchema = z.object({
  type: z.literal('locationfind'),
  instructions: z.string().optional(),
  singleAttempt: z.boolean().default(true),
  steps: locationStepsSchema.optional(),
  maxAttempts: z.number().int().positive().optional(),
  byTrack: byTrackSchema(locationFindVariantSchema),
})
export type LocationFindContent = z.infer<typeof locationFindContentSchema>

// The number of tries a team has for one step: a number, or null for no limit.
export function locationMaxAttempts(content: Pick<LocationFindContent, 'maxAttempts' | 'singleAttempt'>): number | null {
  if (content.maxAttempts !== undefined) return content.maxAttempts
  return content.singleAttempt === false ? null : 1
}
