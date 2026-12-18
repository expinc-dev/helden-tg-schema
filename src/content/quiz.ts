import { z } from 'zod'
import { questionSchema } from '../blocks.js'

export const quizContentSchema = z.object({
  type: z.literal('quiz'),
  // on_device = Q&A on player; central_prompt = Q on central, answer field on player.
  // 5.14.0: host_pick = Q on central, the class discusses it and the teacher picks ONE
  // option for the whole class, on the host or by tapping it on central (MBO: the
  // class's hoofdverdachte). The players do not answer. The pick is stored in
  // sessions/{id}/classPick/{phaseId} (rtdb.ts classPickSchema).
  mode: z.enum(['on_device', 'central_prompt', 'host_pick']),
  // 5.14.0 (host_pick): this pick is the final one of the game; the End screen shows
  // it (MBO: the eindkeuze after Burgerschap 3). Absent/false = an ordinary pick.
  finalChoice: z.boolean().optional(),
  questions: z.array(questionSchema),
  revealAnswers: z.boolean(),
  // 5.6.0: show the score of this quiz's block (a Kennisquiz block) to the players.
  // The block is the group of phases that share `phase.blockId` (5.7.0), or just this
  // phase when it has none. Absent/false = no block score, as before.
  showBlockScore: z.boolean().optional(),
  // 5.8.0 (Kennisquiz): when the right answers and each question's `review` are shown.
  // 'afterRound' = in the review after the last phase of the round (`phase.blockId`):
  // the tablets wait and the host clicks through the questions on the central screen.
  // 'afterQuestion' = right after each question (Ronde 6). Absent = no review step,
  // as before.
  reviewTiming: z.enum(['afterRound', 'afterQuestion']).optional(),
  // 5.8.0 (Kennisquiz Ronde 6): a wheel of fortune on the central screen.
  // `labels[i]` is the topic of questions[i]. 5.18.0 (BRIGHT-3534): the wheel turns once
  // for each team and gives that team its own question (rtdb.ts wheelLiveSchema); all
  // teams then answer at the same time.
  wheel: z.object({ labels: z.array(z.string()).min(1) }).optional(),
  // Answering phase: options appear on player devices.
  answeringTimerSeconds: z.number().int().positive().optional(),
  // Legacy alias — treated as answeringTimerSeconds if answeringTimerSeconds absent.
  perQuestionTimerSeconds: z.number().int().positive().optional(),
})
export type QuizContent = z.infer<typeof quizContentSchema>
