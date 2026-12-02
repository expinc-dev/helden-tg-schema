import { z } from 'zod'

// 5.13.0: TEAM CHOICE PHASE — the moment in the game where every team gets its Team
// Choice option (PublishedGame.teamChoice; MBO: the suspect a team investigates). A phase
// of its own so the author decides WHERE in the flow the choice happens (MBO: right after
// the intro video, before the first puzzle) and what the screens say.
//
// The options themselves are NOT here: they are game-level (PublishedGame.teamChoice), so
// content of other phases can refer to them (tracked content, onlyForOptions,
// expectedByOption). A game with a `teamchoice` phase must have a teamChoice (checked in
// publishedGameSchema).
//
// Screens (runtime):
//   player   the option cards (name, subtitle, description, picture); an option taken by
//            another team is disabled unless teamChoice.allowSameOption. With
//            teamChoice.assignedBy 'host' the player only waits for the host.
//   central  every option with the team(s) that hold it, and how many teams have one.
//   host     every team with its option; the host can set or change it, then continues.
// All texts are optional; the runtime has defaults.
export const teamChoiceContentSchema = z.object({
  type: z.literal('teamchoice'),
  // Heading on all three screens. Absent = the phase title.
  heading: z.string().optional(),
  // Instruction under the heading on the player and central screens
  // (MBO: "Kies allemaal een verdachte en open jullie eerste dossier.").
  intro: z.string().optional(),
  // Shown on the player device once the team has its option. "{option}" is replaced
  // with the option name (MBO: "Jullie onderzoeken {option}.").
  pickedText: z.string().optional(),
  // Shown on the player device while the host still has to assign the option
  // (assignedBy 'host').
  waitText: z.string().optional(),
  // Ask the team to confirm its pick before it is saved (default true). A pick
  // cannot be undone by the team itself, only by the host.
  confirm: z.boolean().optional(),
})
export type TeamChoiceContent = z.infer<typeof teamChoiceContentSchema>
