import { z } from 'zod'

// 5.14.0: a picture or sound attached to content. `mediaId` is the Media Library item
// (CMS bookkeeping) and `mediaUrl` its resolved public URL, copied at pick-time: the
// runtime uses the URL directly and never reads Firestore mid-session (same pattern
// as TeamOption.mediaUrl). Only http(s) URLs are accepted: no javascript:, data: or
// file: URLs.
export const httpUrlSchema = z
  .string()
  .refine((s) => /^https?:\/\//i.test(s), { message: 'mediaUrl must start with http:// or https://' })

export const mediaRefSchema = z.object({
  mediaId: z.string().optional(),
  mediaUrl: httpUrlSchema.optional(),
})
export type MediaRef = z.infer<typeof mediaRefSchema>

export const mediaRefFields = mediaRefSchema.shape
