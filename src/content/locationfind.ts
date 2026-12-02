import { z } from 'zod'
import { byTrackSchema, trackedTextsSchema } from './tracked.js'

// 5.11.0: "locationfind" — the team chooses a building, then a room of that
// building, and sends the answer. With `singleAttempt` (default true) the answer
// can be sent one time only. ANSWER (`answer`) is stripped from the player-safe
// bundle; the runtime checks it against host-seeded secrets.

export const locationRoomSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
})
export type LocationRoom = z.infer<typeof locationRoomSchema>

export const locationBuildingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  rooms: z.array(locationRoomSchema).min(1),
})
export type LocationBuilding = z.infer<typeof locationBuildingSchema>

export const locationFindVariantSchema = trackedTextsSchema.extend({
  buildings: z.array(locationBuildingSchema).min(1),
  answer: z.object({ buildingId: z.string(), roomId: z.string() }),
})
export type LocationFindVariant = z.infer<typeof locationFindVariantSchema>

export const locationFindContentSchema = z.object({
  type: z.literal('locationfind'),
  instructions: z.string().optional(),
  singleAttempt: z.boolean().default(true),
  byTrack: byTrackSchema(locationFindVariantSchema),
})
export type LocationFindContent = z.infer<typeof locationFindContentSchema>
