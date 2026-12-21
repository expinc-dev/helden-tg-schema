// Proves the 8 example phases from the walkthrough PDF
// ("AI_Fundamentals_Training_Walkthrough.pdf", ref/) pass phaseSchema.parse().
// Fase 0-6 are single Phase objects; fase 7 ("Kunci Tim: Rakit Kode") is a paired
// codepiece + codeinput, so it contributes two Phase objects (7a, 7b) — 9 objects
// total across the document's 8 numbered fases. IDs/content copied verbatim from
// the PDF so this test traces directly back to that source, not invented data.
//
// Run via `npm test` (compiles under tsconfig.test.json, then runs the plain-JS
// output — see package.json). Not part of the library build (dist/), see
// tsconfig.json excludes.
/// <reference types="node" />
import assert from 'node:assert'
import { blockSchema, type Block } from '../blocks.js'
import { codeInputContentSchema } from '../content/codeinput.js'
import { normalQuizContentSchema } from '../content/normalquiz.js'
import { summaryContentSchema } from '../content/summary.js'
import { wordCloudContentSchema } from '../content/wordcloud.js'
import { phaseSchema, type Phase } from '../phase.js'
import { gameDraftSchema, publishedGameSchema } from '../published.js'
import {
  collectOptionRefs,
  optionClaimsSchema,
  optionIdsSchema,
  teamChoiceSchema,
  teamOptionSchema,
} from '../teamchoice.js'
import { teamChoice, teamChoiceGame } from './teamchoice.example.js'
import {
  teamSchema,
  liveAggregatesSchema,
  wordCloudLiveSchema,
  quizHostLiveSchema,
  roundReviewLiveSchema,
  manualPointsLiveSchema,
  wheelLiveSchema,
  type Team,
} from '../rtdb.js'
import { teamResultSchema, type TeamResult } from '../results.js'
import { classPickSchema, puzzleLiveSchema } from '../rtdb.js'
import { locationMaxAttempts } from '../content/locationfind.js'

// Fase 0 — Lobby / Pemanasan (idle, self_paced)
const phase0Lobby: Phase = {
  id: 'phase-0-lobby',
  type: 'idle',
  title: 'Lobby / Pemanasan',
  syncMode: 'self_paced',
  roles: {
    player: { enabled: true },
    central: { enabled: true },
    host: { monitor: ['presence'] },
  },
  content: {
    type: 'idle',
    lottieMediaId: 'media-lottie-brain-wave',
    caption: 'Menunggu peserta lain bergabung…',
  },
}

// Fase 1 — Selamat Datang & Tujuan (presentation, lockstep, controlledBy: host)
const phase1Welcome: Phase = {
  id: 'phase-1-welcome',
  type: 'presentation',
  title: 'Selamat Datang & Tujuan',
  syncMode: 'lockstep',
  roles: {
    central: { enabled: true },
    player: { enabled: true },
    host: { monitor: ['presence'] },
  },
  content: {
    type: 'presentation',
    controlledBy: 'host',
    slides: [
      {
        id: 's1',
        blocks: [
          { kind: 'text', markdown: '# Selamat datang di AI Fundamentals' },
          { kind: 'image', mediaId: 'media-hero-team-ai' },
        ],
      },
      {
        id: 's2',
        blocks: [
          {
            kind: 'text',
            markdown:
              '## Yang akan kita capai hari ini\n- Paham cara kerja AI generatif\n- Tahu batas & risikonya\n- Bisa menyusun prompt yang baik',
          },
        ],
      },
    ],
  },
}

// Fase 2 — Apa itu LLM? (microlearning, sequential, self_paced, with a gated question)
const phase2WhatIsLlm: Phase = {
  id: 'phase-2-what-is-llm',
  type: 'microlearning',
  title: 'Apa itu LLM?',
  syncMode: 'self_paced',
  roles: {
    player: { enabled: true },
    host: { monitor: ['progress'] },
  },
  content: {
    type: 'microlearning',
    mode: 'sequential',
    steps: [
      {
        id: 'm1',
        blocks: [
          {
            kind: 'text',
            markdown:
              '**LLM** (Large Language Model) memprediksi kata berikutnya berdasar pola dari data teks yang sangat besar.',
          },
          { kind: 'image', mediaId: 'media-next-token' },
        ],
      },
      {
        id: 'm2',
        blocks: [
          {
            kind: 'text',
            markdown:
              'Ia **tidak mengambil dari database fakta** — ia menghasilkan teks yang paling mungkin. Karena itu bisa terdengar meyakinkan tapi salah (*halusinasi*).',
          },
        ],
      },
      {
        id: 'm3',
        gate: { requireAnswered: true },
        blocks: [
          {
            kind: 'question',
            question: {
              qType: 'single_choice',
              prompt: [{ kind: 'text', markdown: 'Kenapa AI bisa memberi jawaban salah yang terdengar yakin?' }],
              options: [
                { id: 'a', label: 'Ia memprediksi teks yang mungkin, bukan mengambil fakta' },
                { id: 'b', label: 'Database-nya sedang error' },
                { id: 'c', label: 'Ia sengaja berbohong' },
              ],
              correctId: 'a',
            },
          },
        ],
      },
      // 'order' and 'image_sequence' — microlearning-only Question variants,
      // formalized here out of tg-pilot's cast-at-the-boundary hack (see
      // OrderQuestion.tsx / ImageSequenceQuestion.tsx in that repo).
      {
        id: 'm4',
        gate: { requireAnswered: true },
        blocks: [
          {
            kind: 'question',
            question: {
              qType: 'order',
              prompt: [{ kind: 'text', markdown: 'Urutkan langkah menulis prompt yang baik.' }],
              items: [
                { id: 'i1', label: 'Set the goal & context' },
                { id: 'i2', label: 'Give an example of the desired format' },
                { id: 'i3', label: 'Ask the AI to generate a draft' },
                { id: 'i4', label: 'Review & refine the result' },
              ],
            },
          },
        ],
      },
      {
        id: 'm5',
        gate: { requireAnswered: true },
        blocks: [
          {
            kind: 'question',
            question: {
              qType: 'image_sequence',
              prompt: [{ kind: 'text', markdown: 'Seret gambar untuk membuat rangkaian cerita.' }],
              images: [
                { id: 'g1', mediaId: 'media-sequence-1' },
                { id: 'g2', mediaId: 'media-sequence-2' },
                { id: 'g3', mediaId: 'media-sequence-3', role: 'target' },
                { id: 'g4', mediaId: 'media-sequence-4', role: 'decoy' },
              ],
            },
          },
        ],
      },
    ],
  },
}

// Fase 3 — Nonton Bareng: AI di Alur Kerja (video, lockstep, watched together on central)
const phase3Video: Phase = {
  id: 'phase-3-video',
  type: 'video',
  title: 'AI di Alur Kerja Sehari-hari',
  syncMode: 'lockstep',
  roles: {
    central: { enabled: true },
    player: { enabled: true },
    host: { monitor: ['presence'] },
  },
  content: {
    type: 'video',
    mediaId: 'media-video-ai-workflow',
    target: ['central'],
    allowPlayerControl: false,
  },
}

// Fase 4 — Kuis Cepat / Kahoot-style (quiz, central_prompt, lockstep, server timer, graded)
const phase4QuizLive: Phase = {
  id: 'phase-4-quiz-live',
  type: 'quiz',
  title: 'Kuis Cepat',
  syncMode: 'lockstep',
  timer: { seconds: 20, authority: 'server', autoAdvanceOnExpire: true, visibleTo: ['central', 'player'] },
  scoring: {
    mode: 'correctness_and_speed',
    maxPoints: 1000,
    speedBonus: { maxBonus: 500, decaySeconds: 20 },
  },
  roles: {
    central: { enabled: true, showTimer: true, showResults: true },
    player: { enabled: true, showTimer: true },
    host: { monitor: ['answers', 'scores'] },
  },
  content: {
    type: 'quiz',
    mode: 'central_prompt',
    revealAnswers: true,
    perQuestionTimerSeconds: 20,
    questions: [
      {
        qType: 'single_choice',
        prompt: [{ kind: 'text', markdown: 'Data rahasia perusahaan sebaiknya…' }],
        options: [
          { id: 'a', label: 'Boleh ditempel ke AI publik asal cepat' },
          { id: 'b', label: 'Jangan ditempel ke AI publik' },
          { id: 'c', label: 'Boleh kalau dihapus setelahnya' },
        ],
        correctId: 'b',
      },
    ],
  },
}

// Fase 5 — Refleksi Pribadi (quiz, on_device, self_paced, participation-only, ungraded)
const phase5Reflection: Phase = {
  id: 'phase-5-reflection',
  type: 'quiz',
  title: 'Refleksi Pribadi',
  syncMode: 'self_paced',
  scoring: { mode: 'participation' },
  roles: {
    player: { enabled: true },
    host: { monitor: ['answers', 'progress'] },
  },
  content: {
    type: 'quiz',
    mode: 'on_device',
    revealAnswers: false,
    questions: [
      {
        qType: 'open_text',
        maxLen: 280,
        prompt: [{ kind: 'text', markdown: 'Satu tugas rutinmu yang bisa dibantu AI minggu ini?' }],
        rubricHint: "Cari jawaban konkret & spesifik, bukan 'semua tugas'.",
      },
      {
        qType: 'scale',
        min: 1,
        max: 5,
        labels: ['Belum yakin', 'Sangat yakin'],
        prompt: [{ kind: 'text', markdown: 'Seberapa yakin kamu memakai AI dengan aman?' }],
      },
    ],
  },
}

// Fase 6 — Mini-game: Urutkan Prompt (minigame, sort_order template, lockstep)
const phase6MinigameSort: Phase = {
  id: 'phase-6-minigame-sort',
  type: 'minigame',
  title: 'Urutkan Langkah Prompting',
  syncMode: 'lockstep',
  timer: { seconds: 45, authority: 'server', visibleTo: ['central', 'player'] },
  scoring: { mode: 'correctness_and_speed', maxPoints: 800 },
  roles: {
    player: { enabled: true, showTimer: true },
    central: { enabled: true, showResults: true },
    host: { monitor: ['scores'] },
  },
  content: {
    type: 'minigame',
    templateId: 'sort_order',
    config: {
      items: [
        { id: 'i1', label: 'Tentukan tujuan & konteks' },
        { id: 'i2', label: 'Beri contoh format yang diinginkan' },
        { id: 'i3', label: 'Minta AI menghasilkan draft' },
        { id: 'i4', label: 'Periksa & perbaiki hasil' },
      ],
      correctOrder: ['i1', 'i2', 'i3', 'i4'],
    },
  },
}

// Fase 7a — Kunci Tim: Rakit Kode, CodePiece half (fragments handed out on player devices)
const phase7aCodepiece: Phase = {
  id: 'phase-7a-codepiece',
  type: 'codepiece',
  title: 'Potongan Kodemu',
  syncMode: 'lockstep',
  roles: { player: { enabled: true }, host: { monitor: ['presence'] } },
  content: {
    type: 'codepiece',
    distribution: 'round_robin',
    hint: 'Gabungkan potongan seluruh tim sesuai nomor urutnya.',
    fragments: [
      { id: 'f1', value: 'SAFE' },
      { id: 'f2', value: '9' },
      { id: 'f3', value: 'AI' },
      { id: 'f4', value: '24' },
    ],
  },
}

// Fase 7b — Kunci Tim: Rakit Kode, CodeInput half (assembled code verified on central)
const phase7bCodeinput: Phase = {
  id: 'phase-7b-codeinput',
  type: 'codeinput',
  title: 'Buka Kunci Tim',
  syncMode: 'lockstep',
  roles: { central: { enabled: true }, host: { monitor: ['presence'] } },
  content: {
    type: 'codeinput',
    expected: 'SAFE9AI24',
    caseSensitive: false,
    maxAttempts: 5,
    sourcePhaseId: 'phase-7a-codepiece',
    onSuccess: { advance: true },
  },
}

// --- Normal quiz ---------------------------------------------------------
// Not from the PDF — added with the `normalquiz` phase type (5.2.0). Self-paced,
// correctness-graded single_choice; kept out of `allPhases` so the "8 walkthrough
// fases" counts below stay true to the PDF.
const phaseNormalQuiz: Phase = {
  id: 'phase-normal-quiz',
  type: 'normalquiz',
  title: 'Kuis Biasa',
  syncMode: 'self_paced',
  scoring: { mode: 'correctness', maxPoints: 100 },
  roles: {
    player: { enabled: true },
    central: { enabled: true, showResults: true },
    host: { monitor: ['progress', 'scores', 'answers'] },
  },
  content: {
    type: 'normalquiz',
    revealAnswers: true,
    questions: [
      {
        qType: 'single_choice',
        prompt: [{ kind: 'text', markdown: 'Data rahasia perusahaan sebaiknya…' }],
        options: [
          { id: 'a', label: 'Boleh ditempel ke AI publik asal cepat' },
          { id: 'b', label: 'Jangan ditempel ke AI publik' },
        ],
        correctId: 'b',
      },
    ],
  },
}
assert.strictEqual(phaseSchema.parse(phaseNormalQuiz).type, 'normalquiz')
console.log(`OK ${phaseNormalQuiz.id} (${phaseNormalQuiz.type})`)

// revealAnswers is required (mirrors quiz) — a normalquiz without it must not parse.
assert.strictEqual(
  normalQuizContentSchema.safeParse({ type: 'normalquiz', questions: [] }).success,
  false,
)
console.log('OK normalquiz content without revealAnswers is rejected')

// --- Summary -------------------------------------------------------------
// Not from the PDF — added with the `summary` phase type (5.3.0). Every content
// field is optional, so a bare `{ type: 'summary' }` must parse too.
const phaseSummary: Phase = {
  id: 'phase-summary',
  type: 'summary',
  title: 'Ringkasan',
  syncMode: 'self_paced',
  roles: {
    player: { enabled: true },
    central: { enabled: true },
    host: { monitor: [] },
  },
  content: {
    type: 'summary',
    heading: 'Ringkasan',
    subtitle: 'Anda dapat mengunduh seluruh hasil dalam bentuk .pdf',
    downloadLabel: 'Kirim ke Whatsapp!',
    downloadDescription: 'Unduh seluruh hasil dan kirim ke whatsapp masing-masing!',
    pdfTitle: 'Perjalananmu',
    instructions: 'Hari ini kamu menulis apa yang paling makan waktu di usahamu.',
    closingLine: 'Kamu nggak butuh jadi ahli AI.',
    closingHighlight: 'Kamu cuma butuh tetap jadi kamu sambil alatnya bantu.',
  },
}
assert.strictEqual(phaseSchema.parse(phaseSummary).type, 'summary')
console.log(`OK ${phaseSummary.id} (${phaseSummary.type})`)
assert.strictEqual(summaryContentSchema.safeParse({ type: 'summary' }).success, true)
console.log('OK summary content with no authored copy parses')

// --- Word cloud ----------------------------------------------------------
// Not from the PDF — added with the `wordCloud` phase type (5.4.0). Uses the
// generic phase.timer (no word-cloud-specific timer field), has no scoring, and
// has no "number of words" setting. Kept out of `allPhases` like the other
// post-PDF phases.
const phaseWordCloud: Phase = {
  id: 'phase-word-cloud',
  type: 'wordCloud',
  title: 'Deel jouw ideeën!',
  syncMode: 'lockstep',
  timer: { seconds: 60, authority: 'host', autoAdvanceOnExpire: false, visibleTo: ['player', 'central'] },
  roles: {
    player: { enabled: true, showTimer: true },
    central: { enabled: true, showTimer: true },
    host: { monitor: ['presence', 'answers'] },
  },
  content: {
    type: 'wordCloud',
    prompt: {
      en: 'Which words come to mind on this topic? Enter your answers below and share them with the group.',
      nl: 'Welke woorden komen bij je op bij dit onderwerp? Vul je antwoorden hieronder in en deel ze met de groep.',
    },
    maxWordLen: 20,
  },
}
assert.strictEqual(phaseSchema.parse(phaseWordCloud).type, 'wordCloud')
console.log(`OK ${phaseWordCloud.id} (${phaseWordCloud.type}, with phase.timer)`)

const okPhase = (p: unknown) => phaseSchema.safeParse(p).success
assert.strictEqual(okPhase({ ...phaseWordCloud, timer: undefined }), true)
console.log('OK wordCloud phase without a timer parses (timer is optional)')

// No score: scoring absent or mode "none" passes, anything else is rejected.
assert.strictEqual(okPhase({ ...phaseWordCloud, scoring: { mode: 'none' } }), true)
assert.strictEqual(okPhase({ ...phaseWordCloud, scoring: { mode: 'participation' } }), false)
assert.strictEqual(okPhase({ ...phaseWordCloud, scoring: { mode: 'correctness', maxPoints: 10 } }), false)
console.log('OK wordCloud phase: scoring absent/"none" parses, other modes are rejected')

// phase.type and content.type must agree for a wordCloud...
assert.strictEqual(okPhase({ ...phaseWordCloud, type: 'idle' }), false)
assert.strictEqual(okPhase({ ...phaseWordCloud, content: { type: 'summary' } }), false)
// ...but that check is scoped to wordCloud: a mismatched legacy phase still parses.
assert.strictEqual(okPhase({ ...phase0Lobby, type: 'quiz' }), true)
console.log('OK wordCloud type/content mismatch is rejected; existing phases are not affected')

// prompt: en AND nl are both required and must not be blank.
const wcBase = phaseWordCloud.content
assert.strictEqual(wordCloudContentSchema.safeParse(wcBase).success, true)
assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, prompt: undefined }).success, false)
assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, prompt: { en: 'Only English' } }).success, false)
assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, prompt: { nl: 'Alleen Nederlands' } }).success, false)
assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, prompt: { en: '', nl: 'x' } }).success, false)
assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, prompt: { en: 'x', nl: '   ' } }).success, false)
console.log('OK wordCloud prompt needs a non-blank en and nl')

// maxWordLen: positive integer, required.
for (const bad of [0, -3, 2.5, undefined, '20']) {
  assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, maxWordLen: bad }).success, false)
}
assert.strictEqual(wordCloudContentSchema.safeParse({ ...wcBase, maxWordLen: 1 }).success, true)
console.log('OK wordCloud maxWordLen must be a positive integer')

// No "number of words" setting: an unknown `maxWords` key is not part of the shape
// (zod strips it), so nothing downstream can come to depend on it.
const strippedWc = wordCloudContentSchema.parse({ ...wcBase, maxWords: 5 })
assert.strictEqual('maxWords' in strippedWc, false)
console.log('OK wordCloud has no number-of-words setting')

// Live node (sessions/{sessionId}/wordCloud/{phaseId}): words + host moderation.
assert.strictEqual(wordCloudLiveSchema.safeParse({}).success, true) // RTDB drops empty objects
assert.strictEqual(
  wordCloudLiveSchema.safeParse({
    words: {
      w1: { playerId: 'p-1', text: 'Samenwerking', submittedAt: 1730000001000 },
      w2: { playerId: 'p-1', text: 'Veiligheid', submittedAt: 1730000002000 }, // one player, several words
    },
    hiddenWordIds: { w2: true },
  }).success,
  true,
)
assert.strictEqual(wordCloudLiveSchema.safeParse({ words: { w1: { playerId: 'p-1', submittedAt: 1 } } }).success, false)
assert.strictEqual(wordCloudLiveSchema.safeParse({ hiddenWordIds: { w1: false } }).success, false)
console.log('OK wordCloud live node (words + hiddenWordIds) validates')

// `closed` (5.5.0): host closed the input. true-or-absent, like hiddenWordIds.
assert.strictEqual(wordCloudLiveSchema.safeParse({ closed: true }).success, true)
assert.strictEqual(
  wordCloudLiveSchema.safeParse({
    words: { w1: { playerId: 'p-1', text: 'Samenwerking', submittedAt: 1730000001000 } },
    hiddenWordIds: { w1: true },
    closed: true,
  }).success,
  true,
)
// A node without `closed` (everything written before 5.5.0) still parses: input is open.
assert.strictEqual(
  wordCloudLiveSchema.safeParse({
    words: { w1: { playerId: 'p-1', text: 'Samenwerking', submittedAt: 1730000001000 } },
  }).success,
  true,
)
assert.strictEqual(wordCloudLiveSchema.safeParse({ closed: false }).success, false)
console.log('OK wordCloud live node closed flag: true parses, absent parses, false is rejected')

// --- Team Mode ---------------------------------------------------------
// Not from the PDF (the walkthrough predates the team model) — added per the
// "Adds the team model" ticket. Proves teamMode on Phase, the Team roster shape,
// team-keyed results/aggregates (TeamResult, liveAggregates.teamScores) all validate.

const exampleTeam: Team = {
  ownerPlayerId: 'p-1',
  memberIds: { 'p-1': true, 'p-2': true, 'p-3': true },
  teamName: 'Alpha Squad',
  createdAt: 1730000000000,
}
teamSchema.parse(exampleTeam)
console.log('OK Team roster (ownerPlayerId + memberIds + teamName)')

// A team-mode variant of fase 6: same sort_order minigame, but teamMode:
// "team_collaborative" means the whole team submits one ranking and is scored
// as a unit, not one score per member.
const teamModePhase: Phase = {
  id: 'phase-team-sort',
  type: 'minigame',
  title: 'Team Challenge: Urutkan Langkah Prompting',
  syncMode: 'lockstep',
  teamMode: 'team_collaborative',
  timer: { seconds: 45, authority: 'server', visibleTo: ['central', 'player'] },
  scoring: { mode: 'correctness_and_speed', maxPoints: 800 },
  roles: {
    player: { enabled: true, showTimer: true },
    central: { enabled: true, showResults: true },
    host: { monitor: ['scores'] },
  },
  content: {
    type: 'minigame',
    templateId: 'sort_order',
    config: {
      items: [
        { id: 'i1', label: 'Tentukan tujuan & konteks' },
        { id: 'i2', label: 'Beri contoh format yang diinginkan' },
        { id: 'i3', label: 'Minta AI menghasilkan draft' },
        { id: 'i4', label: 'Periksa & perbaiki hasil' },
      ],
      correctOrder: ['i1', 'i2', 'i3', 'i4'],
    },
  },
}
const parsedTeamPhase = phaseSchema.parse(teamModePhase)
assert.strictEqual(parsedTeamPhase.teamMode, 'team_collaborative')
console.log(`OK ${teamModePhase.id} (${teamModePhase.type}, teamMode: ${teamModePhase.teamMode})`)

const exampleTeamResult: TeamResult = {
  teamId: 'team-alpha',
  sessionId: 'session-1',
  phaseResults: {
    'phase-team-sort': { score: 720, answers: { sort: ['i1', 'i2', 'i3', 'i4'] }, completedAt: 1730000045000 },
  },
}
teamResultSchema.parse(exampleTeamResult)
console.log('OK TeamResult (teamId-keyed, same phaseResults shape as PlayerResult)')

liveAggregatesSchema.parse({
  scores: { 'p-4': 410 }, // individual-mode phase elsewhere in the same session
  teamScores: { 'team-alpha': 720 }, // this team-mode phase
})
console.log('OK liveAggregates.teamScores parses alongside playerId-keyed scores')

const allPhases: Phase[] = [
  phase0Lobby,
  phase1Welcome,
  phase2WhatIsLlm,
  phase3Video,
  phase4QuizLive,
  phase5Reflection,
  phase6MinigameSort,
  phase7aCodepiece,
  phase7bCodeinput,
]

for (const p of allPhases) {
  const parsed = phaseSchema.parse(p)
  assert.strictEqual(parsed.type, p.type)
  console.log(`OK ${p.id} (${p.type})`)
}

// The PDF calls out this exact cross-phase relationship as the thing tg-cms must
// verify at publish time: fase 7a's fragments, joined, must equal fase 7b's `expected`.
// Not a schema-level rule (tg-cms's job per BLUEPRINT_cms §7) — asserted here only
// because the walkthrough's own example data should be internally consistent.
const assembled = phase7aCodepiece.content.type === 'codepiece'
  ? phase7aCodepiece.content.fragments.map((f) => f.value).join('')
  : ''
assert.strictEqual(
  phase7bCodeinput.content.type === 'codeinput' ? phase7bCodeinput.content.expected : undefined,
  assembled,
)
console.log(`OK fase 7 fragments assemble into "${assembled}" matching codeinput.expected`)

// --- Kennisquiz item scoring (5.6.0, BRIGHT-2861) -------------------------
// Examples from the COA Kennisquiz V3: "Keten" (+1 right / -1 wrong, block 1 q3)
// and the abbreviation meanings (tiers 5 -> 3, 8 -> 5, all 14 -> 7, block 4 q5).
const phaseKennisquizBlock: Phase = {
  id: 'phase-kennisquiz-blok-1',
  type: 'quiz',
  title: 'COA? COA!',
  syncMode: 'lockstep',
  teamMode: 'team_leader_only',
  scoring: { mode: 'correctness', maxPoints: 2 },
  roles: {
    player: { enabled: true, showTimer: true },
    central: { enabled: true, showTimer: true },
    host: { monitor: ['answers', 'scores'] },
  },
  content: {
    type: 'quiz',
    mode: 'central_prompt',
    revealAnswers: true,
    showBlockScore: true,
    questions: [
      {
        qType: 'multi_choice',
        prompt: [{ kind: 'text', markdown: 'Geef aan wat jullie taken zijn.' }],
        options: [
          { id: 'o-veilige-opvang', label: 'Veilige opvang' },
          { id: 'o-begeleiding', label: 'Begeleiding' },
          { id: 'o-studenten', label: 'Studenten begeleiden' },
        ],
        correctIds: ['o-veilige-opvang', 'o-begeleiding'],
        scoring: { rule: 'per_item', correctPoints: 1, wrongPenalty: 1 },
      },
      {
        qType: 'multi_choice',
        prompt: [{ kind: 'text', markdown: 'Wat betekenen de afkortingen?' }],
        options: [
          { id: 'o-1', label: 'COL' },
          { id: 'o-2', label: 'DOL' },
        ],
        correctIds: ['o-1', 'o-2'],
        scoring: {
          rule: 'tiers',
          tiers: [
            { minCorrect: 5, points: 3 },
            { minCorrect: 8, points: 5 },
            { minCorrect: 14, points: 7 },
          ],
        },
      },
    ],
  },
}
assert.strictEqual(phaseSchema.parse(phaseKennisquizBlock).type, 'quiz')
console.log(`OK ${phaseKennisquizBlock.id} (per_item +1/-1, tiers, showBlockScore)`)

// Rules: shape is checked, so a bad rule never reaches a published bundle.
const withScoring = (scoring: unknown): unknown => ({
  ...phaseKennisquizBlock,
  content: {
    ...phaseKennisquizBlock.content,
    questions: [{ ...(phaseKennisquizBlock.content as { questions: object[] }).questions[0], scoring }],
  },
})
assert.strictEqual(okPhase(withScoring({ rule: 'per_item', correctPoints: 1 })), true)
assert.strictEqual(okPhase(withScoring({ rule: 'per_item', correctPoints: 1, wrongPenalty: 1, allowNegativeTotal: true })), true)
assert.strictEqual(okPhase(withScoring({ rule: 'per_item', correctPoints: 1, wrongPenalty: -1 })), false)
assert.strictEqual(okPhase(withScoring({ rule: 'per_item' })), false)
assert.strictEqual(okPhase(withScoring({ rule: 'tiers', tiers: [] })), false)
assert.strictEqual(okPhase(withScoring({ rule: 'tiers', tiers: [{ minCorrect: 5, points: 3 }, { minCorrect: 5, points: 4 }] })), false)
assert.strictEqual(okPhase(withScoring({ rule: 'tiers', tiers: [{ minCorrect: 8, points: 5 }, { minCorrect: 5, points: 3 }] })), false)
assert.strictEqual(okPhase(withScoring({ rule: 'tiers', tiers: [{ minCorrect: 0, points: 1 }] })), false)
assert.strictEqual(okPhase(withScoring({ rule: 'unknown' })), false)
console.log('OK item scoring: per_item and tiers validate, malformed rules are rejected')

// Backward compatible: a multi_choice without `scoring` and a quiz without
// `showBlockScore` parse exactly as before 5.6.0.
assert.strictEqual(okPhase(withScoring(undefined)), true)
console.log('OK question without item scoring still parses (existing bundles unaffected)')

// --- Kennisquiz question types (5.6.0, BRIGHT-2853 .. 2859) ---------------
// One example per type, taken from the COA Kennisquiz V3 document.
const quizPhaseWith = (questions: unknown[], extra: object = {}): unknown => ({
  ...phaseKennisquizBlock,
  content: { ...phaseKennisquizBlock.content, questions },
  ...extra,
})
const okQuestion = (q: unknown) => okPhase(quizPhaseWith([q]))
const prompt = [{ kind: 'text', markdown: 'Vraag' }]

// 2853 matching — block 1 q5 (6 opvangvormen <-> afkorting), block 2 q3 (+1 / -1).
const qMatching = {
  qType: 'matching',
  prompt,
  items: [
    { id: 'i-pol', label: 'In afwachting van en tijdens asielprocedure' },
    { id: 'i-azc', label: 'Na afloop en tijdens verlengde asielprocedure' },
  ],
  targets: [
    { id: 't-pol', label: 'POL' },
    { id: 't-azc', label: 'AZC' },
  ],
  matches: [
    { itemId: 'i-pol', targetId: 't-pol' },
    { itemId: 'i-azc', targetId: 't-azc' },
  ],
  scoring: { rule: 'per_item', correctPoints: 1, wrongPenalty: 1 },
}
assert.strictEqual(okQuestion(qMatching), true)
assert.strictEqual(okQuestion({ ...qMatching, items: [] }), false)
assert.strictEqual(okQuestion({ ...qMatching, targets: [qMatching.targets[0]] }), false)
console.log('OK matching question (pairs, +1/-1) and its rejects')

// 2854 number_range — block 4 q1 (each number has a lowest and highest right value).
const qNumberRange = {
  qType: 'number_range',
  prompt,
  fields: [
    { id: 'f-vrijwilligers', label: 'Vrijwilligers', min: 1970, max: 2170 },
    { id: 'f-extern', label: 'Externe medewerkers', min: 750, max: 850 },
    { id: 'f-dienst', label: 'Medewerkers in dienst', min: 7500, max: 8300 },
    { id: 'f-totaal', label: 'Totaal', min: 10500, max: 11000 },
  ],
  scoring: { rule: 'per_item', correctPoints: 1 },
}
assert.strictEqual(okQuestion(qNumberRange), true)
assert.strictEqual(okQuestion({ ...qNumberRange, fields: [{ id: 'f', label: 'x', min: 10, max: 5 }] }), false)
assert.strictEqual(okQuestion({ ...qNumberRange, fields: [{ id: 'f', label: 'x' }] }), true) // draft: no range yet
assert.strictEqual(okQuestion({ ...qNumberRange, fields: [] }), false)
console.log('OK number_range question (min <= max, draft without range allowed)')

// 2855 swipe — block 5 "Even appen" (6 cards, tick or cross).
const qSwipe = {
  qType: 'swipe',
  prompt,
  sideLabels: { left: 'Kruisje', right: 'Vinkje' },
  cards: [
    { id: 'c-1', label: 'Een screenshot van een datalek delen in een groepsapp', correctSide: 'left' },
    { id: 'c-2', label: 'Vergrendel je scherm', correctSide: 'right' },
  ],
  scoring: { rule: 'per_item', correctPoints: 1 },
}
assert.strictEqual(okQuestion(qSwipe), true)
assert.strictEqual(okQuestion({ ...qSwipe, cards: [{ id: 'c', correctSide: 'up' }] }), false)
assert.strictEqual(okQuestion({ ...qSwipe, cards: [] }), false)
console.log('OK swipe question (cards with a right side)')

// 2856 blurred_sentences — block 1 q6 (Jong COA). Hit words sit behind {{hitId}}.
const qBlurred = {
  qType: 'blurred_sentences',
  prompt,
  sentences: [
    {
      id: 's-1',
      text: 'Jong COA is voor iedereen onder de {{h-36}} jaar.',
      hits: [{ id: 'h-36', word: '36' }],
    },
    {
      id: 's-2',
      text: 'De 3 V’s: {{h-v1}}, {{h-v2}} en {{h-v3}}.',
      hits: [
        { id: 'h-v1', word: 'versterken' },
        { id: 'h-v2', word: 'verbinden' },
        { id: 'h-v3', word: 'verdiepen' },
      ],
    },
  ],
  scoring: { rule: 'per_item', correctPoints: 1 },
}
assert.strictEqual(okQuestion(qBlurred), true)
assert.strictEqual(okQuestion({ ...qBlurred, sentences: [] }), false)
assert.strictEqual(okQuestion({ ...qBlurred, sentences: [{ id: 's', text: 'x' }] }), false)
console.log('OK blurred_sentences question (hit words behind {{hitId}} markers)')

// 2858 open_list — block 2 q4 (top 5, 5 points per filled answer).
const qOpenList = {
  qType: 'open_list',
  prompt,
  fieldCount: 5,
  fieldLabel: 'Energievreter',
  maxLen: 80,
  scoring: { rule: 'per_item', correctPoints: 5 },
}
assert.strictEqual(okQuestion(qOpenList), true)
assert.strictEqual(okQuestion({ ...qOpenList, fieldCount: 0 }), false)
assert.strictEqual(okQuestion({ ...qOpenList, scoring: undefined }), true) // no auto points
console.log('OK open_list question (5 fields, 5 points each)')

// 2859 yes_no_reason — block 3 q1 (3 choices + reason, 2 points for filling in).
const qYesNoReason = {
  qType: 'yes_no_reason',
  prompt,
  choices: [
    { id: 'c-ja', label: 'Ja' },
    { id: 'c-nee', label: 'Nee' },
    { id: 'c-oneens', label: 'We zijn het niet eens' },
  ],
  reasonLabel: 'Motiveer je antwoord',
  reasonMaxLen: 300,
  completionPoints: 2,
}
assert.strictEqual(okQuestion(qYesNoReason), true)
assert.strictEqual(okQuestion({ ...qYesNoReason, choices: [{ id: 'c', label: 'Ja' }] }), false)
assert.strictEqual(okQuestion({ ...qYesNoReason, completionPoints: -1 }), false)
console.log('OK yes_no_reason question (3 choices, completionPoints)')

// 2861 (5.7.0) order with item scoring — block 3 q5 / block 4 q4: 1 point per
// item at its right position. Without `scoring` it parses as before.
const qOrder = {
  qType: 'order',
  prompt,
  items: [
    { id: 'o-1', label: 'Feedback geven' },
    { id: 'o-2', label: 'Melden incident' },
    { id: 'o-3', label: 'Overplaatsing' },
  ],
  scoring: { rule: 'per_item', correctPoints: 1 },
}
assert.strictEqual(okQuestion(qOrder), true)
assert.strictEqual(okQuestion({ ...qOrder, scoring: undefined }), true)
assert.strictEqual(okQuestion({ ...qOrder, scoring: { rule: 'tiers', tiers: [{ minCorrect: 2, points: 2 }] } }), true)
assert.strictEqual(okQuestion({ ...qOrder, scoring: { rule: 'per_item' } }), false)
console.log('OK order question with item scoring (1 point per right position)')

// The new types also work together in one quiz phase, mixed with an old one.
assert.strictEqual(
  okPhase(quizPhaseWith([qMatching, qNumberRange, qSwipe, qBlurred, qOpenList, qYesNoReason, { qType: 'single_choice', prompt, options: [{ id: 'a', label: 'A' }], correctId: 'a' }])),
  true,
)
console.log('OK all Kennisquiz question types in one quiz phase')

// 2857 word cloud with blur + points by word count (1-3 = 1, 4-6 = 2, 7+ = 3).
const phaseWordCloudBlur = {
  ...phaseWordCloud,
  scoring: { mode: 'participation' },
  content: {
    ...phaseWordCloud.content,
    blurred: true,
    pointsByWordCount: [
      { minWords: 1, points: 1 },
      { minWords: 4, points: 2 },
      { minWords: 7, points: 3 },
    ],
  },
}
assert.strictEqual(okPhase(phaseWordCloudBlur), true)
// tiers need mode "participation"; tiers in the wrong order or empty are rejected
assert.strictEqual(okPhase({ ...phaseWordCloudBlur, scoring: undefined }), false)
assert.strictEqual(okPhase({ ...phaseWordCloudBlur, scoring: { mode: 'correctness', maxPoints: 3 } }), false)
assert.strictEqual(
  okPhase({ ...phaseWordCloudBlur, content: { ...phaseWordCloudBlur.content, pointsByWordCount: [] } }),
  false,
)
assert.strictEqual(
  okPhase({
    ...phaseWordCloudBlur,
    content: { ...phaseWordCloudBlur.content, pointsByWordCount: [{ minWords: 4, points: 2 }, { minWords: 1, points: 1 }] },
  }),
  false,
)
// blur alone changes nothing about scoring: still no score allowed
assert.strictEqual(okPhase({ ...phaseWordCloud, content: { ...phaseWordCloud.content, blurred: true } }), true)
assert.strictEqual(
  okPhase({ ...phaseWordCloud, scoring: { mode: 'participation' }, content: { ...phaseWordCloud.content, blurred: true } }),
  false,
)
console.log('OK wordCloud with blur + pointsByWordCount (old word clouds still have no score)')

// 2860 quizmaster tools: block notes on the host, live reveal state, block scores.
assert.strictEqual(
  okPhase({
    ...phaseKennisquizBlock,
    hostScript: { blockNotes: [{ kind: 'text', markdown: 'Na blok: uitleg verhaal Aeneas.' }] },
  }),
  true,
)
assert.strictEqual(quizHostLiveSchema.safeParse({}).success, true)
assert.strictEqual(quizHostLiveSchema.safeParse({ correctShown: { '0': true }, teamAnswersShownFor: '3' }).success, true)
assert.strictEqual(quizHostLiveSchema.safeParse({ correctShown: { '0': false } }).success, false)
assert.strictEqual(wordCloudLiveSchema.safeParse({ blurRemoved: true }).success, true)
assert.strictEqual(wordCloudLiveSchema.safeParse({ blurRemoved: false }).success, false)
assert.strictEqual(liveAggregatesSchema.safeParse({ blockScores: { 'phase-kennisquiz-blok-1': { 'team-a': 7 } } }).success, true)
console.log('OK quizmaster tools: blockNotes, quizHost live node, blurRemoved, blockScores')

// --- Block grouping (5.7.0): phases that share a blockId are one block -------
// Block 1 of the Kennisquiz = quiz phase + word cloud phase, one block score.
const blockQuiz = { ...phaseKennisquizBlock, blockId: 'blok-1' }
const blockCloud = { ...phaseWordCloudBlur, id: 'phase-kennisquiz-blok-1-cloud', blockId: 'blok-1' }
assert.strictEqual(okPhase(blockQuiz), true)
assert.strictEqual(okPhase(blockCloud), true)
assert.strictEqual(okPhase({ ...phaseKennisquizBlock, blockId: '' }), false)
assert.strictEqual(okPhase({ ...phaseKennisquizBlock, blockId: '   ' }), false)
assert.strictEqual(okPhase(phaseKennisquizBlock), true) // absent = its own block, as before
assert.strictEqual(
  publishedGameSchema.safeParse({
    id: 'v-block',
    gameId: 'g-kennisquiz',
    schemaVersion: '5.7.0',
    title: 'Kennisquiz',
    phaseOrder: [blockQuiz.id, blockCloud.id],
    phases: { [blockQuiz.id]: blockQuiz, [blockCloud.id]: blockCloud },
    publishedAt: Date.now(),
    publishedBy: 'u-admin',
  }).success,
  true,
)
console.log('OK block grouping: phases sharing a blockId parse, a blank blockId is rejected')

// --- Final Kennisquiz document (5.8.0) --------------------------------------
// One quiz phase with every 5.8.0 field, from the final "flow doc quiz game".
const t = (markdown: string) => [{ kind: 'text' as const, markdown }]
const phaseKennisquizFinal: Phase = {
  ...phaseKennisquizBlock,
  id: 'phase-kennisquiz-final',
  blockId: 'ronde-2',
  content: {
    type: 'quiz',
    mode: 'central_prompt',
    revealAnswers: true,
    reviewTiming: 'afterRound',
    questions: [
      // Ronde 2 vraag 3: 8 topics onto 4 batteries, exactly 2 each, +1/-1, random order.
      {
        qType: 'matching',
        prompt: t('Koppel aan elke batterij 2 onderwerpen'),
        items: [
          { id: 'bewegen', label: 'Bewegen' },
          { id: 'voeding', label: 'Voeding' },
          { id: 'intervisie', label: 'Intervisie' },
          { id: 'hart', label: 'Je hart luchten' },
        ],
        targets: [
          { id: 'fysiek', label: 'Fysiek' },
          { id: 'sociaal', label: 'Sociaal-emotioneel' },
        ],
        matches: [
          { itemId: 'bewegen', targetId: 'fysiek' },
          { itemId: 'voeding', targetId: 'fysiek' },
          { itemId: 'intervisie', targetId: 'sociaal' },
          { itemId: 'hart', targetId: 'sociaal' },
        ],
        targetCapacity: 2,
        shuffle: true,
        scoring: { rule: 'per_item', correctPoints: 1, wrongPenalty: 1 },
        review: t('De quizmaster legt het belang van een goede werk-privébalans uit.'),
        reviewHeading: { title: 'Werk-privébalans', subtitle: '*Waarom het telt*' },
      },
      // Ronde 4 vraag 1: labels onto bars, no numbers.
      {
        qType: 'number_range',
        prompt: t('Hoeveel collega’s heb je bij benadering?'),
        labels: [
          { id: 'vrijwilligers', label: 'Vrijwilligers' },
          { id: 'extern', label: 'Externe medewerkers' },
        ],
        fields: [
          { id: 'bar-1', label: 'Staaf 1', correctLabelId: 'vrijwilligers' },
          { id: 'bar-2', label: 'Staaf 2', correctLabelId: 'extern' },
        ],
        scoring: { rule: 'per_item', correctPoints: 1 },
      },
      // Ronde 5 vraag 5: picture cards in a random order.
      {
        qType: 'swipe',
        prompt: t('Even appen, lekker snel. Geef aan wat wel en wat niet mag.'),
        cards: [
          { id: 'koffie', mediaId: 'media-card-koffie', mediaUrl: 'https://cdn.example/koffie.png', correctSide: 'right' },
          { id: 'wachtwoord', mediaId: 'media-card-wachtwoord', correctSide: 'left' },
        ],
        sideLabels: { left: 'Mag niet', right: 'Mag wel' },
        shuffle: true,
        scoring: { rule: 'per_item', correctPoints: 1 },
      },
      // Ronde 1 vraag 6: a hit of several words, with another spelling.
      {
        qType: 'blurred_sentences',
        prompt: t('Wat weet je over Jong COA?'),
        sentences: [
          {
            id: 's3',
            text: 'Bijna {{h1}} valt per jaar in die leeftijdscategorie.',
            hits: [{ id: 'h1', word: 'de helft van alle medewerkers', accepted: ['helft', '50%'] }],
          },
        ],
        scoring: { rule: 'per_item', correctPoints: 1 },
      },
      // Ronde 2 vraag 1: as many themes as the team can, points from the quizmaster.
      {
        qType: 'open_list',
        prompt: t('Welke belangrijke thema’s komen langs in een RI&E?'),
        fieldCount: 5,
        openEnded: true,
        scoring: { rule: 'manual', maxPoints: 25 },
      },
      // Ronde 4 vraag 5 step 2: one named field per abbreviation, bonus from the quizmaster.
      {
        qType: 'open_list',
        prompt: t('Wat betekenen de afkortingen?'),
        fieldCount: 2,
        fields: [
          { id: 'col', label: 'COL' },
          { id: 'dol', label: 'DOL' },
        ],
        scoring: { rule: 'manual', maxPoints: 7 },
      },
      // Ronde 5 vraag 4: exactly 3 choices.
      {
        qType: 'multi_choice',
        prompt: t('Wat zijn de belangrijkste consequenties van een datalek? Het zijn er drie.'),
        options: [
          { id: 'a', label: 'Een boete' },
          { id: 'b', label: 'Mensensmokkelaars' },
          { id: 'f', label: 'Traumatische ervaringen' },
          { id: 'g', label: 'Seksuele geaardheid' },
        ],
        correctIds: ['b', 'f', 'g'],
        exactChoices: 3,
        scoring: { rule: 'per_item', correctPoints: 1 },
      },
      // Ronde 4 vraag 4: flags as pictures, random order.
      {
        qType: 'order',
        prompt: t('Uit welke landen komen nu de meeste bewoners?'),
        items: [
          { id: 'eritrea', label: 'Eritrea', mediaId: 'media-flag-eritrea', mediaUrl: 'https://cdn.example/eritrea.png' },
          { id: 'syrie', label: 'Syrië', mediaId: 'media-flag-syrie' },
        ],
        shuffle: true,
        scoring: { rule: 'per_item', correctPoints: 1 },
      },
      // Ronde 2 vraag 2: open question, points from the jury.
      {
        qType: 'open_text',
        prompt: t('Wat zou je in zo’n situatie doen?'),
        scoring: { rule: 'manual', maxPoints: 3 },
      },
    ],
  },
}
assert.strictEqual(okPhase(phaseKennisquizFinal), true)
const parsedFinal = phaseSchema.parse(phaseKennisquizFinal)
const parsedQuestions = (parsedFinal.content as { questions: { review?: unknown; qType: string }[] })
  .questions
// The review survives parsing (intersection keeps both halves).
assert.ok(parsedQuestions[0]!.review, 'review is kept')
assert.strictEqual(parsedQuestions[0]!.qType, 'matching')
// Ronde 6: answers right after each question, and a wheel of 3 topics.
const phaseRonde6: Phase = {
  ...phaseKennisquizFinal,
  id: 'phase-kennisquiz-ronde-6',
  content: {
    type: 'quiz',
    mode: 'central_prompt',
    revealAnswers: true,
    reviewTiming: 'afterQuestion',
    wheel: { labels: ['Migratiepact', 'Missie', 'Polarisatie'] },
    questions: ['Migratiepact', 'Missie', 'Polarisatie'].map((topic) => ({
      qType: 'open_text' as const,
      prompt: t(topic),
    })),
  },
}
assert.strictEqual(okPhase(phaseRonde6), true)
// Invalid: manual scoring needs maxPoints > 0, capacity must be positive.
const bad = (patch: object) =>
  okPhase({
    ...phaseKennisquizFinal,
    content: {
      ...phaseKennisquizFinal.content,
      questions: [{ ...(phaseKennisquizFinal.content as { questions: object[] }).questions[0], ...patch }],
    },
  })
assert.strictEqual(bad({ scoring: { rule: 'manual', maxPoints: 0 } }), false)
assert.strictEqual(bad({ targetCapacity: 0 }), false)
assert.strictEqual(bad({ review: 'not blocks' }), false)
// Live state (RTDB) of the review, the manual points and the wheel.
assert.strictEqual(
  roundReviewLiveSchema.safeParse({
    blockId: 'ronde-2',
    items: [
      { phaseId: 'phase-kennisquiz-final', qId: 'phase-kennisquiz-final_q0' },
      { phaseId: 'phase-cloud', qId: 'phase-cloud_q0' },
    ],
    current: 1,
    showTeamAnswers: true,
  }).success,
  true,
)
assert.strictEqual(roundReviewLiveSchema.safeParse({ blockId: 'r', items: [], current: 0 }).success, false)
assert.strictEqual(
  manualPointsLiveSchema.safeParse({ 'phase-kennisquiz-final_q4': { 'team-a': 12, 'team-b': 0 } }).success,
  true,
)
assert.strictEqual(manualPointsLiveSchema.safeParse({ q: { 'team-a': -1 } }).success, false)
assert.strictEqual(wheelLiveSchema.safeParse({ spinningTo: 1, done: { '0': true } }).success, true)
// A word cloud of the round can have review content too.
assert.strictEqual(
  okPhase({
    ...phaseWordCloudBlur,
    content: {
      ...phaseWordCloudBlur.content,
      review: t('Haal de blur weg en bespreek de woorden.'),
      reviewHeading: { title: 'De woordwolk' },
    },
  }),
  true,
)
console.log('OK final Kennisquiz (5.8.0): capacity, shuffle, bar labels, accepted hits, open lists, manual points, exact choices, picture order, review, wheel')

// 5.9.0: an image block can be limited to some roles; without showOn it is for every role.
assert.strictEqual(blockSchema.safeParse({ kind: 'image', mediaId: 'm' }).success, true)
assert.strictEqual(
  blockSchema.safeParse({ kind: 'image', mediaId: 'm', showOn: ['host', 'central'] }).success,
  true,
)
assert.strictEqual(blockSchema.safeParse({ kind: 'image', mediaId: 'm', showOn: [] }).success, true)
assert.strictEqual(
  blockSchema.safeParse({ kind: 'image', mediaId: 'm', showOn: ['wall'] }).success,
  false,
)
console.log('OK image showOn (5.9.0)')

// 5.10.0: the host can choose how central shows the teams' answers in the review.
const rr = { blockId: 'r', items: [{ phaseId: 'p', qId: 'p_q0' }], current: 0 }
assert.strictEqual(roundReviewLiveSchema.safeParse({ ...rr, teamsView: 'compact' }).success, true)
assert.strictEqual(roundReviewLiveSchema.safeParse({ ...rr, teamsView: 'full' }).success, true)
assert.strictEqual(roundReviewLiveSchema.safeParse({ ...rr, teamsView: 'tiny' }).success, false)
console.log('OK round review teamsView (5.10.0)')

// 5.11.0: levels, difficulty, tracks, game timer and the three tracked puzzles.
const tracked = (variant: unknown) => ({ milan: { n12: variant, n34: variant } })
const lcPhase = phaseSchema.parse({
  id: 'l1_puzzle', type: 'lettercorrect', title: 'Brieven', syncMode: 'self_paced',
  teamMode: 'team_collaborative', roles: { player: { enabled: true } },
  scoring: { mode: 'correctness', correctPoints: 10, wrongPenalty: 2, hintPenalty: 5 },
  content: {
    type: 'lettercorrect',
    byTrack: tracked({
      opening: 'Dossier open?',
      letters: [{ title: 'Brief', text: 'Ik heb getekent.', errors: [{ wrong: 'getekent', right: 'getekend', kind: 'd/t' }] }],
      gapLetter: { title: 'Prullenbak', text: 'Ik {{g1}} al jaren.', gaps: [{ id: 'g1', word: 'skate' }] },
    }),
  },
})
const slPhase = phaseSchema.parse({
  id: 'l2_safe', type: 'safelocks', title: 'Kluis', syncMode: 'self_paced',
  teamMode: 'team_collaborative', roles: { player: { enabled: true } },
  content: {
    type: 'safelocks',
    byTrack: tracked({
      locks: {
        order: { instruction: 'Order', items: ['dial', 'button', 'lever'], solution: ['dial', 'button', 'lever'] },
        dial: { instruction: 'Turn', steps: [{ dir: 'left', to: 4 }, { dir: 'right', to: 9, passZero: true }] },
        swipe: { instruction: 'Rules', cards: [{ text: 'Put on gloves.', side: 'right' }] },
        voicemail: { audioMediaId: 'a1', code: '4729' },
      },
      hints: [{ id: 'h1', word: 'lever', translation: 'hendel' }],
      letter: { text: 'Aan: de heer M. Kovač' },
    }),
  },
})
assert.strictEqual(slPhase.content.type === 'safelocks' && slPhase.content.byTrack.milan!.n12!.locks.dial!.positions, 10)
assert.strictEqual(slPhase.content.type === 'safelocks' && slPhase.content.byTrack.milan!.n12!.locks.voicemail!.maxPlays, 3)
const lfPhase = phaseSchema.parse({
  id: 'l3_location', type: 'locationfind', title: 'Locatie', syncMode: 'self_paced',
  teamMode: 'team_leader_only', roles: { player: { enabled: true } },
  content: {
    type: 'locationfind',
    byTrack: tracked({
      buildings: [{ id: 'b1', name: 'Dorpshuis', rooms: [{ id: 'r1', name: 'Wastafelkastje' }] }],
      answer: { buildingId: 'b1', roomId: 'r1' },
    }),
  },
})
assert.strictEqual(lfPhase.content.type === 'locationfind' && lfPhase.content.singleAttempt, true)
assert.strictEqual(
  phaseSchema.safeParse({ ...lfPhase, content: { type: 'locationfind', byTrack: tracked({ buildings: [] }) } }).success,
  false,
)
const leveled = publishedGameSchema.parse({
  id: 'v-mbo', gameId: 'g-mbo', schemaVersion: '5.11.0', title: 'MBO',
  phaseOrder: ['l1_puzzle', 'l2_safe', 'l3_location'],
  phases: { l1_puzzle: lcPhase, l2_safe: slPhase, l3_location: lfPhase },
  publishedAt: 0, publishedBy: 'u',
  useLevels: true,
  levels: [
    { id: 'lv1', title: 'Level 1', phaseIds: ['l1_puzzle'] },
    { id: 'lv2', title: 'Level 2', phaseIds: ['l2_safe'] },
    { id: 'lv3', title: 'Level 3', phaseIds: ['l3_location'] },
  ],
  difficulties: [{ id: 'n12', label: 'Niveau 1&2' }, { id: 'n34', label: 'Niveau 3&4' }],
  tracks: [{ id: 'milan', label: 'Milan Kovač' }],
  gameTimer: { minutes: 75, visibleTo: ['host', 'central'] },
})
assert.strictEqual(leveled.levels.length, 3)
// A bundle without the 5.11.0 fields still parses, with levels off.
const oldLeveledBundle = publishedGameSchema.parse({
  id: 'v-old', gameId: 'g', schemaVersion: '5.10.0', title: 'Old', phaseOrder: [], phases: {}, publishedAt: 0, publishedBy: 'u',
})
assert.strictEqual(oldLeveledBundle.useLevels, false)
assert.deepStrictEqual(oldLeveledBundle.levels, [])
teamSchema.parse({
  ownerPlayerId: 'p1', memberIds: { p1: true }, createdAt: 0, trackId: 'milan',
  puzzles: { l1_puzzle: { checks: { g1: { attempts: 1, solved: true, guess: 'skate' } }, hints: { h1: true }, plays: 1 } },
})
console.log('OK levels, difficulty, tracks, game timer, tracked puzzles (5.11.0)')

// Prove a fully-resolved bundle (what tg-cms publishes and tg-runtime loads) also validates.
publishedGameSchema.parse({
  id: 'v-1',
  gameId: 'g-ai-fundamentals',
  schemaVersion: '1.0.0',
  title: 'AI Fundamentals for the Workplace',
  phaseOrder: allPhases.map((p) => p.id),
  phases: Object.fromEntries(allPhases.map((p) => [p.id, p])),
  publishedAt: Date.now(),
  publishedBy: 'u-admin',
})
console.log('OK PublishedGame bundle assembled from all 8 walkthrough fases')

// --- Team Choice (5.12.0) ----------------------------------------------------
// 1. A game from before 5.12.0 (no teamChoice, no onlyForOptions) parses exactly as before.
const oldBundleInput = {
  id: 'v-old',
  gameId: 'g-old',
  schemaVersion: '5.10.0',
  title: 'Old game',
  phaseOrder: allPhases.map((p) => p.id),
  flowMode: 'sequential',
  phases: Object.fromEntries(allPhases.map((p) => [p.id, p])),
  publishedAt: 1,
  publishedBy: 'u-admin',
}
const oldBundle = publishedGameSchema.parse(oldBundleInput)
// Only the 5.11.0 level defaults are added (useLevels false, no levels).
assert.deepStrictEqual(
  oldBundle,
  { ...oldBundleInput, useLevels: false, levels: [] },
  'an old bundle must come out of parse unchanged'
)
assert.strictEqual('teamChoice' in oldBundle, false)
assert.strictEqual(JSON.stringify(oldBundle).includes('onlyForOptions'), false)
// The schema object keeps working for consumers that read it (CMS and pilot only parse).
assert.strictEqual(typeof publishedGameSchema.shape.phases, 'object')
assert.strictEqual(publishedGameSchema.shape.teamChoice.safeParse(undefined).success, true)
// An old draft too, and a draft with options.
const draftInput = {
  id: 'g1',
  orgId: 'o1',
  title: 'Draft',
  schemaVersion: '5.10.0',
  phaseOrder: [],
  defaults: { maxPlayers: 10, maxCentralScreens: 1 },
  updatedAt: 1,
}
assert.strictEqual(gameDraftSchema.safeParse(draftInput).success, true)
assert.strictEqual(gameDraftSchema.safeParse({ ...draftInput, teamChoice }).success, true)
assert.strictEqual(gameDraftSchema.safeParse({ ...draftInput, teamChoice: { ...teamChoice, options: [] } }).success, false)

// 2. The example game with options passes, and NOTHING is lost on the way through parse
//    (every onlyForOptions, expectedByOption, showOn and mediaUrl is still there).
assert.deepStrictEqual(publishedGameSchema.parse(teamChoiceGame), teamChoiceGame)
const tcOk = (g: unknown) => publishedGameSchema.safeParse(g).success
const tcPaths = (g: unknown): string[] => {
  const r = publishedGameSchema.safeParse(g)
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'))
}
const tcMessages = (g: unknown): string[] => {
  const r = publishedGameSchema.safeParse(g)
  return r.success ? [] : r.error.issues.map((i) => i.message)
}
const withChoice = (patch: object) => ({ ...teamChoiceGame, teamChoice: { ...teamChoice, ...patch } })
const [optBridge, optTunnel] = teamChoice.options
// options: duplicate ids, blank id or name, fewer than 2, missing rules.
assert.strictEqual(tcOk(withChoice({ options: [optBridge, { ...optTunnel, id: optBridge.id }] })), false)
// The duplicate is reported at the second option. (Tested on a game without references:
// in the example game the removed id would also leave its references dangling.)
assert.deepStrictEqual(
  tcPaths({ ...oldBundleInput, teamChoice: { ...teamChoice, options: [optBridge, { ...optTunnel, id: optBridge.id }] } }),
  ['teamChoice.options.1.id'],
)
assert.ok(tcPaths(withChoice({ options: [optBridge, { ...optTunnel, id: optBridge.id }] })).includes('teamChoice.options.1.id'))
assert.strictEqual(tcOk(withChoice({ options: [optBridge, { ...optTunnel, id: '' }] })), false)
assert.strictEqual(tcOk(withChoice({ options: [optBridge, { ...optTunnel, id: '   ' }] })), false)
assert.strictEqual(tcOk(withChoice({ options: [optBridge, { ...optTunnel, name: '' }] })), false)
assert.strictEqual(tcOk(withChoice({ options: [optBridge, { ...optTunnel, name: '   ' }] })), false)
assert.strictEqual(tcOk(withChoice({ options: [optBridge] })), false)
assert.strictEqual(tcOk(withChoice({ options: [] })), false)
// The "at least 2 options" rule on its own (in a game the dangling references would also fail it).
assert.strictEqual(teamChoiceSchema.safeParse({ ...teamChoice, options: [] }).success, false)
assert.strictEqual(teamChoiceSchema.safeParse({ ...teamChoice, options: [optBridge] }).success, false)
assert.strictEqual(teamChoiceSchema.safeParse({ ...teamChoice, options: [optBridge, optTunnel] }).success, true)
assert.strictEqual(
  teamChoiceSchema.safeParse({ ...teamChoice, options: [optBridge, { ...optTunnel, id: optBridge.id }] }).success,
  false,
)
assert.strictEqual(teamChoiceSchema.safeParse({ options: teamChoice.options, allowSameOption: true }).success, false)
assert.strictEqual(teamChoiceSchema.safeParse({ options: teamChoice.options, required: true }).success, false)
assert.strictEqual(teamChoiceSchema.safeParse({ options: teamChoice.options, required: true, allowSameOption: true }).success, true)
// Option ids are database keys: no . $ # [ ] / or control characters, at most 128 characters.
for (const badId of ['a/b', 'a.b', 'a$b', 'a#b', 'a[b', 'a]b', 'a\nb', 'a\u0000b', 'a\u007fb', '../x', 'x'.repeat(129)]) {
  assert.strictEqual(teamOptionSchema.safeParse({ id: badId, name: 'N' }).success, false, `id ${JSON.stringify(badId)}`)
}
for (const goodId of ['opt-1', 'opt_1', 'Optie 1', 'bedrijf-é', 'x'.repeat(128), '3f2c9c3e-7b1d-4a6e-9a4b-0c8f1d2e3a4b']) {
  assert.strictEqual(teamOptionSchema.safeParse({ id: goodId, name: 'N' }).success, true, `id ${JSON.stringify(goodId)}`)
}
// mediaUrl is shown as an image source: http(s) only.
for (const badUrl of ['javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', 'file:///etc/passwd', '//example.com/a.png', '']) {
  assert.strictEqual(teamOptionSchema.safeParse({ id: 'o', name: 'N', mediaUrl: badUrl }).success, false, `url ${badUrl}`)
}
assert.strictEqual(teamOptionSchema.safeParse({ id: 'o', name: 'N', mediaUrl: 'http://127.0.0.1:9199/a.png' }).success, true)
assert.strictEqual(teamOptionSchema.safeParse({ id: 'o', name: 'N', mediaUrl: 'https://example.com/a.png' }).success, true)
assert.strictEqual(teamOptionSchema.safeParse({ id: 'o', name: 'N' }).success, true)

// 3. onlyForOptions survives parse on ALL 8 block kinds. The Record forces a sample for
//    every kind: adding a block kind without a sample here is a compile error.
const blockSamples: Record<Block['kind'], object> = {
  text: { kind: 'text', markdown: 'x' },
  image: { kind: 'image', mediaId: 'm', url: 'https://example.com/a.png', title: 't', caption: 'c', showOn: ['host'] },
  video: { kind: 'video', mediaId: 'm', url: 'https://example.com/v.mp4', autoplay: true },
  question: {
    kind: 'question',
    question: { qType: 'single_choice', prompt: [{ kind: 'text', markdown: 'q' }], options: [{ id: 'a', label: 'A' }], correctId: 'a' },
  },
  timer: { kind: 'timer', seconds: 30, direction: 'down' },
  heading: { kind: 'heading', text: 'h' },
  html: { kind: 'html', html: '<p>x</p>' },
  button: { kind: 'button', variant: 'external-link', label: 'l', url: 'https://example.com', description: 'd' },
}
assert.strictEqual(Object.keys(blockSamples).length, 8)
for (const [kind, sample] of Object.entries(blockSamples)) {
  const limited = { ...sample, onlyForOptions: ['opt-bridge', 'opt-tunnel'] }
  assert.deepStrictEqual(blockSchema.parse(limited), limited, `${kind}: onlyForOptions and the other fields must survive`)
  assert.deepStrictEqual(blockSchema.parse(sample), sample, `${kind}: a block without onlyForOptions is unchanged`)
  assert.strictEqual(blockSchema.safeParse({ ...sample, onlyForOptions: [] }).success, false, `${kind}: empty list`)
  assert.strictEqual(blockSchema.safeParse({ ...sample, onlyForOptions: [''] }).success, false, `${kind}: blank id`)
  assert.strictEqual(blockSchema.safeParse({ ...sample, onlyForOptions: 'opt-bridge' }).success, false, `${kind}: not a list`)
}
// Types: the field is on every kind and the kind still narrows.
const typedBlock: Block = { kind: 'image', mediaId: 'm', showOn: ['host'], onlyForOptions: ['opt-bridge'] }
const showOnOf = (b: Block) => (b.kind === 'image' ? b.showOn : undefined)
assert.deepStrictEqual(showOnOf(typedBlock), ['host'])
// A bad block still reports the place of the real problem (the intersection does not hide it).
const badBlock = blockSchema.safeParse({ kind: 'text', markdown: 5, onlyForOptions: ['a'] })
assert.strictEqual(badBlock.success, false)
assert.deepStrictEqual(!badBlock.success && badBlock.error.issues.map((i) => i.path.join('.')), ['markdown'])
const unknownKind = blockSchema.safeParse({ kind: 'nope' })
assert.strictEqual(unknownKind.success, false)

// The field also survives on phases and on blocks nested in a question prompt, a host
// script and a presentation slide (all in the example game, compared in full above).
const tcBriefing = publishedGameSchema.parse(teamChoiceGame).phases['phase-tc-briefing']
assert.deepStrictEqual(tcBriefing.hostScript?.anchorScript?.[1], {
  kind: 'text',
  markdown: 'Bridge crew: mention the wind limit.',
  onlyForOptions: ['opt-bridge'],
})
assert.deepStrictEqual(publishedGameSchema.parse(teamChoiceGame).phases['phase-tc-tunnel-only'].onlyForOptions, ['opt-tunnel'])

// 4. An empty list is rejected on a phase too, as is a blank id.
const tunnelOnly = teamChoiceGame.phases['phase-tc-tunnel-only']
assert.strictEqual(okPhase(tunnelOnly), true)
assert.strictEqual(okPhase({ ...tunnelOnly, onlyForOptions: [] }), false)
assert.strictEqual(okPhase({ ...tunnelOnly, onlyForOptions: [' '] }), false)
assert.strictEqual(okPhase({ ...tunnelOnly, onlyForOptions: 'opt-tunnel' }), false)
assert.strictEqual(optionIdsSchema.safeParse([]).success, false)
assert.strictEqual(optionIdsSchema.safeParse(['opt-1']).success, true)

// 5. References to an option that does not exist are rejected, at the exact place.
const withPhase = (id: string, patch: object) => ({
  ...teamChoiceGame,
  phases: { ...teamChoiceGame.phases, [id]: { ...teamChoiceGame.phases[id], ...patch } },
})
const microWith = (blocks: unknown[]) => ({
  content: { type: 'microlearning', mode: 'sequential', steps: [{ id: 's1', title: 'S', blocks }] },
})
const ghost = { kind: 'text', markdown: 'x', onlyForOptions: ['opt-typo'] }
// valid references pass (the example game uses them everywhere)
assert.strictEqual(tcOk(teamChoiceGame), true)
// phase
assert.deepStrictEqual(tcPaths(withPhase('phase-tc-tunnel-only', { onlyForOptions: ['opt-typo'] })), [
  'phases.phase-tc-tunnel-only.onlyForOptions.0',
])
// one wrong id among right ones: only the wrong one is reported
assert.deepStrictEqual(tcPaths(withPhase('phase-tc-tunnel-only', { onlyForOptions: ['opt-tunnel', 'opt-typo'] })), [
  'phases.phase-tc-tunnel-only.onlyForOptions.1',
])
assert.ok(tcMessages(withPhase('phase-tc-tunnel-only', { onlyForOptions: ['opt-typo'] }))[0].includes('opt-typo'))
// block in a microlearning step
assert.deepStrictEqual(tcPaths(withPhase('phase-tc-briefing', microWith([ghost]))), [
  'phases.phase-tc-briefing.content.steps.0.blocks.0.onlyForOptions.0',
])
// block in a host script
assert.deepStrictEqual(
  tcPaths(withPhase('phase-tc-briefing', { hostScript: { anchorScript: [ghost] } })),
  ['phases.phase-tc-briefing.hostScript.anchorScript.0.onlyForOptions.0'],
)
// block in a presentation slide
assert.deepStrictEqual(
  tcPaths(withPhase('phase-tc-presentation', { content: { type: 'presentation', controlledBy: 'host', slides: [{ id: 'sl', blocks: [ghost] }] } })),
  ['phases.phase-tc-presentation.content.slides.0.blocks.0.onlyForOptions.0'],
)
// block in a question prompt, in a path_question task and in a question review
const qBlock = (question: object) => ({ kind: 'question', question })
const qPrompt = [{ kind: 'text', markdown: 'q' }]
assert.deepStrictEqual(
  tcPaths(withPhase('phase-tc-briefing', microWith([qBlock({ qType: 'open_text', prompt: [ghost] })]))),
  ['phases.phase-tc-briefing.content.steps.0.blocks.0.question.prompt.0.onlyForOptions.0'],
)
assert.deepStrictEqual(
  tcPaths(
    withPhase(
      'phase-tc-briefing',
      microWith([
        qBlock({
          qType: 'path_question',
          prompt: qPrompt,
          cases: [
            { id: 'c1', label: 'C1', task: [ghost] },
            { id: 'c2', label: 'C2', task: qPrompt },
          ],
          unlockAfterCases: 1,
        }),
      ]),
    ),
  ),
  ['phases.phase-tc-briefing.content.steps.0.blocks.0.question.cases.0.task.0.onlyForOptions.0'],
)
assert.deepStrictEqual(
  tcPaths(withPhase('phase-tc-briefing', microWith([qBlock({ qType: 'open_text', prompt: qPrompt, review: [ghost] })]))),
  ['phases.phase-tc-briefing.content.steps.0.blocks.0.question.review.0.onlyForOptions.0'],
)
// expectedByOption key
const codeContent = teamChoiceGame.phases['phase-tc-code'].content
assert.deepStrictEqual(
  tcPaths(withPhase('phase-tc-code', { content: { ...codeContent, expectedByOption: { 'opt-typo': 'X' } } })),
  ['phases.phase-tc-code.content.expectedByOption.opt-typo'],
)
// the same references are rejected when the game has no teamChoice at all
const noChoice = { ...teamChoiceGame, teamChoice: undefined }
assert.strictEqual(tcOk(noChoice), false)
assert.ok(tcMessages(noChoice)[0].includes('no teamChoice'))
// ... and fine again once the game has no references (an option list alone is allowed)
const noRefs = { ...oldBundleInput, teamChoice }
assert.strictEqual(tcOk(noRefs), true)
// the check also reads blocks that are not in any phase the CMS knows by type
assert.strictEqual(tcOk({ ...noRefs, teamChoice: undefined }), true)

// 6. Team node and claim node.
const teamBase = { ownerPlayerId: 'p1', memberIds: { p1: true }, createdAt: 1 }
assert.strictEqual(teamSchema.safeParse(teamBase).success, true)
assert.deepStrictEqual(teamSchema.parse({ ...teamBase, optionId: 'opt-bridge' }).optionId, 'opt-bridge')
assert.strictEqual(teamSchema.safeParse({ ...teamBase, optionId: 'a/b' }).success, false)
assert.strictEqual(teamSchema.safeParse({ ...teamBase, optionId: 5 }).success, false)
assert.strictEqual(optionClaimsSchema.safeParse({ opt1: 'team1' }).success, true)
assert.strictEqual(optionClaimsSchema.safeParse({}).success, true)
assert.strictEqual(optionClaimsSchema.safeParse({ opt1: 5 }).success, false)
assert.strictEqual(optionClaimsSchema.safeParse({ 'a/b': 'team1' }).success, false)

// 7. Code input: an old one still passes, `expected` stays required, one per option works.
const codeBase = { type: 'codeinput', expected: 'ABC', onSuccess: { advance: true } }
assert.strictEqual(codeInputContentSchema.safeParse(codeBase).success, true)
assert.strictEqual(codeInputContentSchema.safeParse({ ...codeBase, expectedByOption: { o1: 'X', o2: 'Y' } }).success, true)
assert.strictEqual(codeInputContentSchema.safeParse({ type: 'codeinput', expectedByOption: { o1: 'X' }, onSuccess: { advance: true } }).success, false)
assert.strictEqual(codeInputContentSchema.safeParse({ ...codeBase, expectedByOption: { o1: 5 } }).success, false)
assert.strictEqual(codeInputContentSchema.safeParse({ ...codeBase, expectedByOption: { 'a/b': 'X' } }).success, false)
// the player-safe form (answer keys stripped to '' or removed) is valid too
assert.strictEqual(codeInputContentSchema.safeParse({ ...codeBase, expected: '', expectedByOption: { o1: '', o2: '' } }).success, true)
assert.strictEqual(codeInputContentSchema.safeParse({ ...codeBase, expected: '' }).success, true)

// 8. Unknown keys are still dropped, and a hostile key cannot pollute anything.
assert.deepStrictEqual(blockSchema.parse({ kind: 'text', markdown: 'x', junk: 1 }), { kind: 'text', markdown: 'x' })
assert.deepStrictEqual(blockSchema.parse({ kind: 'text', markdown: 'x', onlyForOptions: ['a'], junk: 1 }), {
  kind: 'text',
  markdown: 'x',
  onlyForOptions: ['a'],
})
assert.strictEqual('junk' in teamChoiceSchema.parse({ ...teamChoice, junk: 1 }), false)
assert.strictEqual('junk' in publishedGameSchema.parse({ ...teamChoiceGame, junk: 1 }), false)
const hostile = codeInputContentSchema.parse({
  ...codeBase,
  expectedByOption: JSON.parse('{"__proto__":{"polluted":"yes"},"o1":"X"}'),
})
assert.deepStrictEqual(Object.keys(hostile.expectedByOption ?? {}), ['o1'])
assert.strictEqual(({} as { polluted?: string }).polluted, undefined)

// collectOptionRefs on its own: reads only, finds both shapes at any depth, ignores the rest.
const refInput = {
  a: [{ onlyForOptions: ['x', 'y'] }, { deeper: { expectedByOption: { z: 'code' } } }],
  b: { onlyForOptions: 'not-a-list' },
  c: { expectedByOption: ['not', 'an', 'object'] },
  d: null,
  e: 7,
}
const refInputBefore = JSON.stringify(refInput)
assert.deepStrictEqual(collectOptionRefs(refInput), [
  { optionId: 'x', path: ['a', 0, 'onlyForOptions', 0] },
  { optionId: 'y', path: ['a', 0, 'onlyForOptions', 1] },
  { optionId: 'z', path: ['a', 1, 'deeper', 'expectedByOption', 'z'] },
])
assert.strictEqual(JSON.stringify(refInput), refInputBefore, 'collectOptionRefs must not change its input')
assert.deepStrictEqual(collectOptionRefs(null), [])
assert.deepStrictEqual(collectOptionRefs('text'), [])
assert.deepStrictEqual(collectOptionRefs({}), [])
console.log('OK Team Choice (5.12.0): options, onlyForOptions on all 8 block kinds + phase, expectedByOption, references, old games unchanged')

// --- Team Choice phase (5.13.0) ------------------------------------------------
// Option texts and assignedBy parse; old options without them still parse.
const suspects = teamChoiceSchema.parse({
  options: [
    { id: 'milan', name: 'Milan Kovač', subtitle: 'skater, mbo Mobiliteit niveau 2', description: 'Skatepark De Baan wordt gesloopt.' },
    { id: 'ingrid', name: 'Ingrid de Boer', subtitle: 'buurvrouw van de school' },
  ],
  required: true,
  allowSameOption: false,
  assignedBy: 'host',
})
assert.strictEqual(suspects.assignedBy, 'host')
assert.strictEqual(suspects.options[0].subtitle, 'skater, mbo Mobiliteit niveau 2')
assert.strictEqual(teamChoiceSchema.safeParse({ ...suspects, assignedBy: 'central' }).success, false)
assert.strictEqual(teamChoiceSchema.parse(teamChoice).assignedBy, undefined)
const choicePhase = phaseSchema.parse({
  id: 'kies-verdachte',
  type: 'teamchoice',
  title: 'Kies een verdachte',
  syncMode: 'self_paced',
  teamMode: 'team_leader_only',
  roles: { player: { enabled: true }, central: { enabled: true } },
  content: {
    type: 'teamchoice',
    intro: 'Kies allemaal een verdachte en open jullie eerste dossier.',
    pickedText: 'Jullie onderzoeken {option}.',
    confirm: true,
  },
})
assert.strictEqual(choicePhase.content.type, 'teamchoice')
// Minimal content: only the type.
phaseSchema.parse({ ...choicePhase, content: { type: 'teamchoice' } })
// A game with a teamchoice phase needs teamChoice.
const choiceGame = {
  id: 'v-mbo', gameId: 'g-mbo', schemaVersion: '5.13.0', title: 'MBO', phaseOrder: ['kies-verdachte'],
  phases: { 'kies-verdachte': choicePhase }, publishedAt: 0, publishedBy: 'u',
}
assert.strictEqual(publishedGameSchema.safeParse(choiceGame).success, false)
assert.strictEqual(publishedGameSchema.safeParse({ ...choiceGame, teamChoice: suspects }).success, true)
console.log('OK Team Choice phase, option subtitle/description, assignedBy (5.13.0)')

// 5.14.0: MBO handoff (2 Dec): sequential letters, count feedback, briefing off the
// device, safe role screen + part pictures + hint per lock, two-step location with
// attempts, detail and feedback, video auto-advance, class pick by the teacher.
const lc14 = phaseSchema.parse({
  ...lcPhase,
  content: {
    type: 'lettercorrect', sequential: true, feedback: 'count', briefingOnDevice: false,
    byTrack: tracked({
      letters: [{ title: 'Brief', text: 'Ik heb getekent.', errors: [{ wrong: 'getekent', right: 'getekend' }] }],
      gapLetter: { title: 'Prullenbak', text: 'Ik {{g1}}.', gaps: [{ id: 'g1', word: 'skate' }], mediaUrl: 'https://cdn.example/brief.png' },
    }),
  },
})
assert.strictEqual(lc14.content.type === 'lettercorrect' && lc14.content.feedback, 'count')
assert.strictEqual(phaseSchema.safeParse({ ...lc14, content: { ...lc14.content, feedback: 'none' } }).success, false)
assert.strictEqual(
  phaseSchema.safeParse({
    ...lc14,
    content: { type: 'lettercorrect', byTrack: tracked({ letters: [], gapLetter: { title: 't', text: 'x', gaps: [], mediaUrl: 'javascript:alert(1)' } }) },
  }).success,
  false,
)
const sl14 = phaseSchema.parse({
  ...slPhase,
  content: {
    type: 'safelocks',
    byTrack: tracked({
      roleScreen: { title: 'Rollen', text: 'Eén leest voor, één bedient de kluis.' },
      locks: {
        order: {
          instruction: 'Order', items: ['dial', 'button'], solution: ['button', 'dial'],
          images: { dial: { mediaUrl: 'https://cdn.example/dial.png' } },
        },
      },
      hints: [{ id: 'h1', word: 'lever', translation: 'hendel', lock: 'order' }],
    }),
  },
})
assert.strictEqual(sl14.content.type === 'safelocks' && sl14.content.byTrack.milan!.n12!.roleScreen!.text.length > 0, true)
assert.strictEqual(sl14.content.type === 'safelocks' && sl14.content.byTrack.milan!.n12!.hints![0]!.lock, 'order')
const lf14 = phaseSchema.parse({
  ...lfPhase,
  content: {
    type: 'locationfind', steps: 'building_then_room', singleAttempt: false,
    byTrack: tracked({
      task: 'Bereken de afstand.', helpText: 'Kijk naar de schaal.', buildingFoundText: 'Goed! Nu de plek.',
      buildings: [{
        id: 'b1', name: 'Dorpshuis De Linde', wrongFeedback: 'Te ver.', mediaUrl: 'https://cdn.example/b1.png',
        rooms: [{ id: 'r1', name: 'Wastafelkastje', detail: '36 L', wrongFeedback: 'Te klein.' }],
      }],
      answer: { buildingId: 'b1', roomId: 'r1' },
    }),
  },
})
assert.strictEqual(lf14.content.type === 'locationfind' && locationMaxAttempts(lf14.content), null)
assert.strictEqual(lfPhase.content.type === 'locationfind' && locationMaxAttempts(lfPhase.content), 1)
assert.strictEqual(locationMaxAttempts({ singleAttempt: true, maxAttempts: 3 }), 3)
assert.strictEqual(phaseSchema.safeParse({ ...lf14, content: { ...lf14.content, steps: 'room_first' } }).success, false)
const video14 = phaseSchema.parse({
  id: 'l2_audio', type: 'video', title: 'Audio', syncMode: 'lockstep', roles: { central: { enabled: true } },
  content: { type: 'video', mediaId: '', videoUrl: 'https://vimeo.com/1', target: ['central'], allowPlayerControl: false, autoAdvanceOnEnd: true },
})
assert.strictEqual(video14.content.type === 'video' && video14.content.autoAdvanceOnEnd, true)
const pick14 = phaseSchema.parse({
  id: 'b3', type: 'quiz', title: 'Burgerschap 3', syncMode: 'lockstep', roles: { central: { enabled: true } },
  content: {
    type: 'quiz', mode: 'host_pick', finalChoice: true, revealAnswers: false,
    questions: [{ qType: 'single_choice', prompt: [{ kind: 'text', markdown: 'Wie?' }], options: [{ id: 'milan', label: 'Milan' }] }],
  },
})
assert.strictEqual(pick14.content.type === 'quiz' && pick14.content.mode, 'host_pick')
assert.strictEqual(classPickSchema.safeParse({ questionId: '0', optionId: 'milan', pickedAt: 1, by: 'central' }).success, true)
assert.strictEqual(classPickSchema.safeParse({ questionId: '0', optionId: 'milan', pickedAt: 1, by: 'player' }).success, false)
assert.strictEqual(puzzleLiveSchema.safeParse({ doneAt: 1, doneBy: 'host' }).success, true)
assert.strictEqual(puzzleLiveSchema.safeParse({ doneAt: 1, doneBy: 'team' }).success, false)
console.log('OK MBO handoff fields (5.14.0)')

console.log(`All 8 walkthrough fases (${allPhases.length} phase objects) + bundle passed validation.`)
