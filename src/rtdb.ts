import { z } from 'zod'
import { optionIdSchema } from './teamchoice.js'

// Shape of /sessions/{sessionId}/* in RTDB. See BLUEPRINT_schema §5.

export const sessionStatusSchema = z.enum(['lobby', 'live', 'paused', 'ended'])
export type SessionStatus = z.infer<typeof sessionStatusSchema>

export const sessionMetaSchema = z.object({
  gameVersionId: z.string(),
  hostUid: z.string(),
  status: sessionStatusSchema,
  createdAt: z.number(), // epoch ms
  name: z.string().optional(),
})
export type SessionMeta = z.infer<typeof sessionMetaSchema>

// /stats/players — cumulative count of player first-joins in THIS RTDB. Under the
// 1-deploy-per-client model each client owns its RTDB, so this is that client's
// running player total. Bumped by presence.joinPresence via a +1 transaction and
// read by the CMS dashboard (Players card). Top-level node, sibling of /sessions.
export const rtdbStatsSchema = z.object({
  players: z.number().int().nonnegative().optional(),
})
export type RtdbStats = z.infer<typeof rtdbStatsSchema>

// /events/{eventId}/sessionIds — write-once index of every session created for
// this event. RTDB rules can grant read access to a node's children, but there
// is no way to grant "list the keys under sessions/" without exposing the
// sessions subtree itself; this sibling index exists purely so a reader that
// only knows the eventId (e.g. the CMS dashboard) can enumerate session ids
// without walking the live session tree. Map, not array, same reasoning as
// Team.memberIds: a per-key write-once rule is all RTDB rules can express.
export const sessionIndexSchema = z.record(z.string(), z.literal(true))
export type SessionIndex = z.infer<typeof sessionIndexSchema>

export const sessionConfigSchema = z.object({
  maxPlayers: z.number().int().positive(),
  maxCentralScreens: z.number().int().positive(),
  joinCode: z.string().length(6),
  // Team Mode: when true the runtime shows a team create/join gate after join and
  // renders team-aware phases (codeinput) against per-team state. Absent/false =
  // the whole session is a single group (legacy behaviour).
  allowTeams: z.boolean().optional(),
  // Optional cap on team roster size (counts memberIds incl. owner). Absent = no
  // cap. Enforced by transaction on teams/{teamId}.memberIds, like maxPlayers.
  maxMembers: z.number().int().positive().optional(),
  // 5.11.0: the difficulty (MBO: niveau) the host picked at create time. Refers to
  // PublishedGame.difficulties[].id. Host-only write, frozen once status is live.
  difficultyId: z.string().optional(),
  // 5.11.0: the number of teams the host chose. Absent = no cap. Enforced by
  // transaction on team create, like maxPlayers.
  maxTeams: z.number().int().positive().optional(),
  // 5.13.0: copy of PublishedGame.teamChoice.allowSameOption, written when the session is
  // created, so the security rules (which cannot read the bundle) know whether a team
  // must hold the option's claim (optionClaims) before it may set its optionId.
  // Absent = false (every option belongs to one team).
  allowSameOption: z.boolean().optional(),
})
export type SessionConfig = z.infer<typeof sessionConfigSchema>

export const centralPresenceSchema = z.object({
  connected: z.boolean(),
  lastSeen: z.number(),
})
export type CentralPresence = z.infer<typeof centralPresenceSchema>

export const playerPresenceSchema = z.object({
  name: z.string(),
  connected: z.boolean(),
  lastSeen: z.number(),
  joinedAt: z.number(),
  // Team Mode: which team this player belongs to. Single source of team
  // membership — a team's roster is derived by filtering players on teamId.
  teamId: z.string().optional(),
})
export type PlayerPresence = z.infer<typeof playerPresenceSchema>

export const phasePointerSchema = z.object({
  activePhaseId: z.string(),
  changedAt: z.number(),
  changedBy: z.string(),
})
export type PhasePointer = z.infer<typeof phasePointerSchema>

// Video-phase playback state — sessions/{sessionId}/videoPlayback. Host-only
// write via rules (same shape of guard as phasePointer/timer); readable by
// central + host. Written by control.ts on video phase open (paused, 0) and
// toggled by the host's Play/Pause button. Central listens and drives its
// <video> or Vimeo iframe accordingly. updatedAt lets future work reason
// about elapsed play time; today the pilot only reads `state`.
export const videoPlaybackSchema = z.object({
  state: z.enum(['playing', 'paused']),
  updatedAt: z.number(),
  // Host is the position authority: on every play/pause click, host writes
  // its own <video>.currentTime here (seconds from video start). All devices
  // seek to this value before applying state — this snaps central and host
  // preview to the same frame on every state transition. Drift accumulates
  // BETWEEN transitions but any pause/play resets everyone. Optional for
  // backward compat; absent = "no explicit position, keep local time".
  positionSec: z.number().nonnegative().optional(),
})
export type VideoPlayback = z.infer<typeof videoPlaybackSchema>

// Server-authoritative timer: /sessions/{sessionId}/timer. Written ONCE by the
// host when a timed phase opens — endsAt is an absolute epoch-ms deadline the host
// computes offset-corrected. Every device renders endsAt − (now + serverTimeOffset),
// so no device trusts its local clock and none runs its own authoritative countdown.
// phaseId guards against a stale timer from a previous phase.
export const sessionTimerSchema = z.object({
  phaseId: z.string(),
  endsAt: z.number(), // epoch ms
})
export type SessionTimer = z.infer<typeof sessionTimerSchema>

export const centralStepSchema = z.object({
  step: z.number().int().nonnegative(),
  // Quiz 3-stage machine: answering → reveal → leaderboard. Question and
  // answer choices show together from the start (no separate prep/reading
  // step); leaderboard is its own stage so it can't show mid-reveal.
  // 'question'/'analytics' are Unlocking's 2-stage machine per step: player
  // free-text input, then the per-word answer chart. Optional so non-staged
  // lockstep phases (presentation) keep writing just { step }.
  stage: z.enum(['answering', 'reveal', 'leaderboard', 'question', 'analytics']).optional(),
  // Correct answer id, written on reveal so central/player can highlight it.
  correctId: z.string().optional(),
})
export const playerSharedStepSchema = z.object({ step: z.number().int().nonnegative() })

export const playerLiveStatusSchema = z.enum(['active', 'done', 'idle'])
export type PlayerLiveStatus = z.infer<typeof playerLiveStatusSchema>

export const playerAnswerSchema = z.object({
  value: z.unknown(), // shape depends on Question qType
  submittedAt: z.number(),
})
export type PlayerAnswer = z.infer<typeof playerAnswerSchema>

export const playerLiveSchema = z.object({
  selfStep: z.number().int().nonnegative().optional(),
  status: playerLiveStatusSchema,
  answers: z.record(z.string(), playerAnswerSchema).optional(),
})
export type PlayerLive = z.infer<typeof playerLiveSchema>

export const codeInputLiveSchema = z.object({
  attempts: z.number().int().nonnegative(),
  solved: z.boolean(),
  solvedAt: z.number().optional(),
  lastGuessNormalized: z.string().optional(),
})
export type CodeInputLive = z.infer<typeof codeInputLiveSchema>

// Frozen at phase-open (control.ts#openPhaseFragmentOrder) — CodePiece's
// distribution + each player's "piece N of M" are a pure function of this
// list plus the phase's own content, so reconnect never reshuffles who has
// which fragment. Ordering basis: joinedAt ascending (stable, already
// tracked on every player — no new field needed to define it).
// individual mode -> sessions/{sessionId}/codepiece/{phaseId}/fragmentOrder
// team modes      -> sessions/{sessionId}/teams/{teamId}/codepiece/{phaseId}/fragmentOrder
export const fragmentOrderSchema = z.array(z.string())
export type FragmentOrder = z.infer<typeof fragmentOrderSchema>

export const codePieceLiveSchema = z.object({ fragmentOrder: fragmentOrderSchema })
export type CodePieceLive = z.infer<typeof codePieceLiveSchema>

// Unlocking phase's jigsaw board — session-wide (not per-team), unlocks are
// permanent for the life of the phase: an item stays revealed across steps
// once any player has matched one of its accepted words. Keyed by phaseId
// (sessions/{sessionId}/unlocking/{phaseId}), same reasoning as codepiece/
// codeinput being keyed by phaseId — a session could revisit the phase type
// more than once. Per-step answers/chart reuse playerLiveSchema.answers and
// liveAggregatesSchema.distribution (keyed by stepId), no new field needed.
export const unlockingLiveSchema = z.object({
  unlockedItemIds: z.record(z.string(), z.number()), // itemId -> unlockedAt (epoch ms)
})
export type UnlockingLive = z.infer<typeof unlockingLiveSchema>

// Word cloud phase — sessions/{sessionId}/wordCloud/{phaseId}. Keyed by phaseId
// for the same reason as unlocking/codepiece: a session can revisit the phase type.
// Every field is optional because RTDB does not store an empty object or a false
// value, so a freshly opened phase has none of them. Counts shown on the host panel (submitted / hidden) are
// derived from these two maps, never stored.
//
// `hiddenWordIds` is a separate node from `words` on purpose: a player writes only
// their own word, the host writes only the hidden marker. Two nodes with two
// different writers is something database.rules.json can express; one shared word
// object with a host-edited `hidden` flag is not. Same MAP-not-array reasoning as
// Team.memberIds / answeredBy.
export const wordCloudWordSchema = z.object({
  playerId: z.string(),
  // Raw text as typed. Length vs the phase's maxWordLen and case-insensitive
  // grouping are the runtime's job, not enforced by this shape.
  text: z.string(),
  submittedAt: z.number(), // epoch ms
})
export type WordCloudWord = z.infer<typeof wordCloudWordSchema>

export const wordCloudLiveSchema = z.object({
  // wordId (push id) -> submission. One player may own several entries.
  words: z.record(z.string(), wordCloudWordSchema).optional(),
  // wordId -> true. Key present = hidden by the host; absent = visible.
  hiddenWordIds: z.record(z.string(), z.literal(true)).optional(),
  // Key present = the host closed the input, no new words accepted; absent = open.
  // Written ONLY by the host, so database.rules.json can tell the writers apart and
  // reject a new word once this is set. `true`-or-absent (not a boolean) for the same
  // reason as hiddenWordIds: RTDB does not store a false/empty value.
  closed: z.literal(true).optional(),
  // 5.6.0: key present = the host removed the blur of a `blurred` word cloud; absent
  // = still blurred. Host-only writer, `true`-or-absent like `closed`.
  blurRemoved: z.literal(true).optional(),
})
export type WordCloudLive = z.infer<typeof wordCloudLiveSchema>

// Quizmaster state for a quiz phase — sessions/{sessionId}/quizHost/{phaseId}
// (5.6.0, COA Kennisquiz). Written ONLY by the host; central and host read it. The
// correct answers themselves are NOT stored here: central renders them from the
// full bundle (host + central get it, players never do), this node only says when.
// Keys are the question ids the runtime already uses for `distribution` and
// `answeredBy` (the question's index as a string). Every field is optional because
// RTDB does not store an empty object or a false value.
export const quizHostLiveSchema = z.object({
  // questionId -> true: the host pressed "show correct answers" for that question,
  // so central shows them.
  correctShown: z.record(z.string(), z.literal(true)).optional(),
  // questionId whose per-team answer lists central shows right now (the host picks
  // one); absent = central shows no team answers.
  teamAnswersShownFor: z.string().optional(),
})
export type QuizHostLive = z.infer<typeof quizHostLiveSchema>

// 5.14.0: the option the teacher picked for the whole class in a quiz phase with
// mode 'host_pick' — sessions/{sessionId}/classPick/{phaseId}. Written by the host or
// by a central screen (the teacher taps an option on the digibord), so it is a node of
// its own: quizHost stays host-only. The teacher can change the pick until the phase
// ends; `by` says which screen wrote it last.
export const classPickSchema = z.object({
  questionId: z.string(), // the question's index as a string, like quizHost keys
  optionId: z.string(),
  pickedAt: z.number(),
  by: z.enum(['host', 'central']),
})
export type ClassPick = z.infer<typeof classPickSchema>

// Review of a round — sessions/{sessionId}/roundReview (5.8.0, COA Kennisquiz,
// quiz.reviewTiming 'afterRound'). Written ONLY by the host. While it exists the
// tablets show a waiting screen, and the host clicks through the questions of the
// round on the central screen. `items` is the ordered list the host clicks through,
// built when the review starts: each entry is a phaseId plus the question key
// (`${phaseId}_q${index}`, the qId the scores use; a word cloud phase has `_q0`).
// The right answers and the `review` content come from the full bundle (host and
// central only), never from this node. Removed (set to null) when the review ends.
export const roundReviewItemSchema = z.object({
  phaseId: z.string(),
  qId: z.string(),
})
export const roundReviewLiveSchema = z.object({
  // The round (phase.blockId, or the phase id of a lone phase) being reviewed.
  blockId: z.string(),
  items: z.array(roundReviewItemSchema).min(1),
  // Index into `items` that central shows now.
  current: z.number().int().nonnegative(),
  // The host also shows the answers of the teams and their points for this item.
  showTeamAnswers: z.boolean().optional(),
  // The last step of the review: central shows the score of the round.
  showRoundScore: z.boolean().optional(),
  // 5.10.0: how central shows the teams' answers. Absent = automatic (compact from about 6
  // teams); 'compact' = one short card per team; 'full' = every answer in full. Set by the host.
  teamsView: z.enum(['compact', 'full']).optional(),
})
export type RoundReviewLive = z.infer<typeof roundReviewLiveSchema>

// Points from the quizmaster — sessions/{sessionId}/manualPoints/{qId}/{keyId}
// (5.8.0, item scoring rule 'manual'). Written ONLY by the host, 0..maxPoints of
// the question. keyId is the teamId (team modes) or playerId (individual), same as
// `teamScores` / `scores`. The flush folds them into questionScores like any other
// question score, so they count in the block and total score.
export const manualPointsLiveSchema = z.record(
  z.string(), // qId
  z.record(z.string(), z.number().nonnegative()), // keyId -> points
)
export type ManualPointsLive = z.infer<typeof manualPointsLiveSchema>

// Wheel of fortune — sessions/{sessionId}/wheel/{phaseId} (5.8.0, quiz.wheel,
// Ronde 6). Written ONLY by the host.
// 5.18.0 (BRIGHT-3534): the wheel turns once for each team and gives that team its own
// question. `teams` = teamId -> question index (a topic can come again when there are
// more teams than topics); `spinningTo`/`spinningTeam` = the last spin (central animates
// it); `spins` = how many spins so far (a new spin to the same topic still turns);
// `started` = the host opened the questions for all teams. A team's answer is stored
// under the qId of its own question (`{phaseId}_q{index}`).
// `done` (5.8.0: question indexes played in the fixed order) is no longer written.
export const wheelLiveSchema = z.object({
  spinningTo: z.number().int().nonnegative().optional(),
  spinningTeam: z.string().optional(),
  spins: z.number().int().nonnegative().optional(),
  teams: z.record(z.string(), z.number().int().nonnegative()).optional(),
  started: z.boolean().optional(),
  done: z.record(z.string(), z.literal(true)).optional(),
})
export type WheelLive = z.infer<typeof wheelLiveSchema>

// Team Mode node: /sessions/{sessionId}/teams/{teamId}. FLAT membership relation:
// every device stays an equal players/{playerId}; this node just points at the
// members. memberIds is the authoritative roster (owner included) and the anchor
// for the maxMembers transaction. player.teamId points back here. codeinput is
// keyed by phaseId so one team can solve several codeinput phases.
//
// memberIds is a MAP (playerId -> true), not an array — deliberately, so it can
// be validated the same way playerOwners/answeredBy are in database.rules.json.
// RTDB security rules have no numChildren()/.length/indexing for list-shaped
// values (confirmed against the live Rules Playground while building this), so
// an array here would mean "only the owner may touch this field at all" is the
// best rules can do — a per-key map lets a NEW member self-join by writing only
// their own key, exactly like answeredBy's per-key write-once pattern.
// 5.11.0: one check of a tracked puzzle (a corrected error, a filled gap, a lock,
// a location). Same idea as codeInputLiveSchema: the team writes its normalized
// `guess` and asks `solved: true`; database.rules.json allows `solved: true` only
// when the guess equals the host-seeded secret (puzzleSecretsSchema).
// Key = the check key, e.g. "l0t12" (letter 0, token 12), "g1" (gap), "lock:order",
// "location".
export const puzzleCheckLiveSchema = z.object({
  attempts: z.number().int().nonnegative(),
  solved: z.boolean(),
  solvedAt: z.number().optional(),
  guess: z.string().optional(),
})
export type PuzzleCheckLive = z.infer<typeof puzzleCheckLiveSchema>

// 5.11.0: live state of one tracked puzzle phase for one team:
// sessions/{sessionId}/teams/{teamId}/puzzles/{phaseId}.
export const puzzleLiveSchema = z.object({
  checks: z.record(z.string(), puzzleCheckLiveSchema).optional(),
  // Hints the team opened: { hintId → true }.
  hints: z.record(z.string(), z.literal(true)).optional(),
  // Voicemail plays used (safelocks lock 4).
  plays: z.number().int().nonnegative().optional(),
  // Set by the team when every check is solved (or the single attempt is used).
  doneAt: z.number().optional(),
  // 5.14.0: 'host' = the host marked this team done (skipped a team that is stuck),
  // with `doneAt` set at the same time. Absent = the team finished itself.
  doneBy: z.literal('host').optional(),
})
export type PuzzleLive = z.infer<typeof puzzleLiveSchema>

// 5.11.0: answers of the tracked puzzles, seeded by the host when the game starts:
// sessions/{sessionId}/puzzleSecrets/{phaseId}/{trackId}/{checkKey} = normalized answer.
// NOT readable by players (rules); only used by rules to validate `solved`.
export const puzzleSecretsSchema = z.record(
  z.string(),
  z.record(z.string(), z.record(z.string(), z.string())),
)
export type PuzzleSecrets = z.infer<typeof puzzleSecretsSchema>

export const teamSchema = z.object({
  ownerPlayerId: z.string(),
  memberIds: z.record(z.string(), z.literal(true)), // includes the owner
  teamName: z.string().optional(),
  // 5.12.0 (Team Choice): the option this team picked, an id of PublishedGame.teamChoice.
  // Written by the team leader (or, 5.13.0, by the host: teamChoice.assignedBy 'host', or
  // a correction) in the teamchoice phase, or before the first phase when the game has
  // none. Absent = the team has no option (not picked yet, or no Team Choice).
  optionId: optionIdSchema.optional(),
  createdAt: z.number(),
  codeinput: z.record(z.string(), codeInputLiveSchema).optional(),
  // Keyed by phaseId, same reasoning as `codeinput` above — a team can play
  // several codepiece phases across a session.
  codepiece: z.record(z.string(), codePieceLiveSchema).optional(),
  // DEPRECATED 5.13.0 (use optionId).
  // 5.11.0: the track (MBO: suspect) this team picked. Write-once; two teams cannot
  // hold the same track (claimed via sessions/{id}/trackClaims/{trackId} = teamId).
  trackId: z.string().optional(),
  // 5.11.0: live state of the tracked puzzles, keyed by phaseId.
  puzzles: z.record(z.string(), puzzleLiveSchema).optional(),
})
export type Team = z.infer<typeof teamSchema>

// DEPRECATED 5.13.0 (use optionClaims).
// 5.11.0: sessions/{sessionId}/trackClaims/{trackId} = teamId. Write-once lock so
// two teams cannot pick the same track.
export const trackClaimsSchema = z.record(z.string(), z.string())
export type TrackClaims = z.infer<typeof trackClaimsSchema>

// 5.11.0: sessions/{sessionId}/levelState — host-only write. `currentLevelId` is the
// level that plays now (absent in the lobby/picker and at End); `played` marks the
// levels that were played (or skipped by the host when `skipped` has the id).
export const levelStateSchema = z.object({
  currentLevelId: z.string().optional(),
  played: z.record(z.string(), z.literal(true)).optional(),
  skipped: z.record(z.string(), z.literal(true)).optional(),
})
export type LevelState = z.infer<typeof levelStateSchema>

// 5.11.0: sessions/{sessionId}/gameClock — host-only write. The countdown of the
// whole game (PublishedGame.gameTimer). Written when the game starts.
// 5.16.0 (MBO BRIGHT-3387): the clock can be paused. While `pausedAt` is set the
// time left is frozen at `endsAt - pausedAt`. On resume the host adds the pause to
// `endsAt` and to `pausedMs` (total paused time, so the played time is
// end - startedAt - pausedMs) and removes `pausedAt`/`pausedBy`. `pausedBy`:
// 'host' = the teacher paused by hand, 'auto' = the runtime paused it (e.g. during
// a class talk) and may resume it by itself.
export const gameClockSchema = z.object({
  startedAt: z.number(), // epoch ms
  endsAt: z.number(), // epoch ms
  pausedAt: z.number().optional(), // epoch ms
  pausedMs: z.number().nonnegative().optional(),
  pausedBy: z.enum(['host', 'auto']).optional(),
})
export type GameClock = z.infer<typeof gameClockSchema>

export const liveAggregatesSchema = z.object({
  answeredCount: z.record(z.string(), z.number().int().nonnegative()).optional(),
  // Keyed by playerId — phases with teamMode "individual" (or absent) write here.
  scores: z.record(z.string(), z.number()).optional(),
  // Keyed by teamId — phases with teamMode "team_leader_only"/"team_collaborative"
  // write here instead of `scores`, so a team's score is attributed once, not
  // duplicated per member.
  teamScores: z.record(z.string(), z.number()).optional(),
  // Set-marker keeping `answeredCount` honest across duplicate submits and team
  // modes: {qId → {keyId → true}} where keyId is playerId (individual) or teamId
  // (team modes). The submit transaction bumps answeredCount ONLY when the
  // marker was absent, so 3 devices in the same team = 1 count.
  answeredBy: z.record(z.string(), z.record(z.string(), z.literal(true))).optional(),
  // 5.6.0 / 5.7.0: score of each block, per key: { blockId → { keyId → points } }
  // where keyId is playerId (individual) or teamId (team modes), same keying as
  // `scores` / `teamScores`. blockId is `phase.blockId`, or the phase's own id when
  // the phase has none (so a lone quiz phase is a block of one). A block that spans
  // several phases (quiz + word clouds) sums them. Shown to the players when a quiz
  // phase of the block has showBlockScore.
  blockScores: z.record(z.string(), z.record(z.string(), z.number())).optional(),
  // Quiz answer distribution: { questionId → { optionId → count } }. Written by
  // submitAnswer transaction so central/host can show live bar charts per option.
  distribution: z.record(z.string(), z.record(z.string(), z.number().int().nonnegative())).optional(),
})
export type LiveAggregates = z.infer<typeof liveAggregatesSchema>
