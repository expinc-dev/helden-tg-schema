# @helden-inc/tg-schema

**Kontrak data tunggal** untuk seluruh sistem Training Game. Paket ini adalah satu-satunya tempat bentuk data domain didefinisikan, lalu dikonsumsi oleh `tg-runtime` (aplikasi game) dan `tg-cms` (authoring) sebagai paket `@helden-inc/tg-schema`.

Isinya hanya tiga hal: **tipe TypeScript + validator Zod + konstanta `SCHEMA_VERSION`**. Tidak ada UI, tidak ada kode Firebase, tidak ada logika bisnis — cuma *bentuk data* dan *validasinya*.

## Kenapa ada paket ini

Proyek Training Game punya dua repo yang bekerja atas data yang sama:

- **CMS** menulis/menyusun konten game (Firestore, durable).
- **Runtime** menjalankan sesi live (RTDB, low-latency).

Kalau masing-masing repo mendefinisikan sendiri bentuk `Phase`, `PhaseContent`, dll., cepat atau lambat keduanya menyimpang dan proyek membusuk. Paket ini mencegahnya: **ubah bentuk data di sini, kedua repo ikut berubah.** Perubahan divers-ikan lewat `SCHEMA_VERSION`.

## Cara kerja

### 1. Zod sebagai sumber kebenaran, tipe diturunkan darinya

Setiap bentuk data ditulis sekali sebagai skema Zod, lalu tipe TypeScript-nya **diturunkan** dengan `z.infer`. Tipe dan validator tidak mungkin menyimpang karena keduanya berasal dari objek yang sama:

```ts
export const phaseSchema = z.object({
  id: z.string(),
  type: phaseTypeSchema,
  title: z.string(),
  syncMode: syncModeSchema,
  roles: rolesSchema,
  timer: timerConfigSchema.optional(),
  scoring: scoringConfigSchema.optional(),
  content: phaseContentSchema,
})
export type Phase = z.infer<typeof phaseSchema>   // tipe = bentuk skema, otomatis
```

Pemakaian di runtime/cms:

```ts
import { phaseSchema, type Phase, SCHEMA_VERSION } from '@helden-inc/tg-schema'

const phase: Phase = phaseSchema.parse(dataDariFirestore) // lempar error kalau bentuk salah
```

### 2. `Phase` — inti polimorfik

Segala sesuatu yang dirender runtime adalah sebuah `Phase`. Sebuah fase punya `type`, `syncMode` (siapa yang menggerakkan langkah), `roles` (peran mana yang ikut: `player` / `central` / `host`), `timer`, `scoring`, dan sebuah `content`.

`content` bertipe **discriminated union** `PhaseContent`, dibedakan lewat field `type`. Zod-nya memakai `z.discriminatedUnion('type', [...])` sehingga hanya bentuk yang cocok dengan `type`-nya yang lolos validasi. Ada **9 tipe konten**:

| type | Konten |
|------|--------|
| `microlearning` | Materi berlangkah, bisa `sequential` (gated) atau `free` |
| `quiz` | Kuis, mode `on_device` atau `central_prompt` (ala Kahoot) |
| `normalquiz` | Kuis biasa: tiap pemain jalan sendiri di HP, dinilai host |
| `video` | Video, ditonton bareng di central atau di device |
| `content` | Halaman teks + gambar |
| `codepiece` | Tiap pemain dapat potongan kode |
| `codeinput` | Central mengumpulkan kode gabungan (collaborative lock) |
| `presentation` | Deck slide di layar central |
| `idle` | Layar tunggu (animasi Lottie) |
| `minigame` | Template mini-game yang bisa dipasang (config divalidasi runtime) |

Sebuah fase juga bisa membawa `hostScript` — naskah yang hanya dibaca fasilitator di `/host`: `anchorScript` (materi yang dibacakan) dan `sharingPrompts` (prompt diskusi), keduanya `Block[]`, plus `improvMarker` untuk menyalakan banner **HOST IMPROVISATION**. Field ini **host-only**: CMS harus membuangnya dari bundle yang dikirim ke device peserta (lihat `hostScriptSchema` di `src/phase.ts`).

### 3. `Block` — material bersama

`microlearning`, `content`, dan prompt pertanyaan memakai `Block` yang sama (`text` / `image` / `video` / `question`), dan `Question` mencakup 5 tipe (`single_choice`, `multi_choice`, `open_text`, `scale`, `short_answer`). Satu material, dipakai ulang di banyak tempat.

## Struktur

```
src/
├─ version.ts        # SCHEMA_VERSION (semver)
├─ blocks.ts         # Block, Question, Choice + Zod
├─ phase.ts          # Phase, PhaseType, SyncMode, RoleView, HostView, TimerConfig, ScoringConfig
├─ content/          # satu file per PhaseContent (9 tipe)
│  ├─ microlearning.ts  quiz.ts  video.ts  content-page.ts
│  └─ codepiece.ts  codeinput.ts  presentation.ts  idle.ts  minigame.ts
├─ published.ts      # GameDraft (mutable), PublishedGame (immutable bundle)
├─ rtdb.ts           # bentuk node live RTDB (session/presence/live/aggregates/teams)
├─ results.ts        # PlayerResult (durable, Firestore)
└─ index.ts          # re-export semua
```

Firestore = data authoring/durable (draft, arsip, hasil). RTDB = state sesi live (presence, pointer fase, timer, hitung jawaban). Runtime **tidak** membaca konten Firestore saat sesi berjalan — CMS "menerbitkan" `PublishedGame` immutable yang di-*snapshot* runtime. Detail desain lengkap ada di [`../BLUEPRINT_schema.md`](../BLUEPRINT_schema.md).

## SCHEMA_VERSION

```ts
export const SCHEMA_VERSION = '1.1.0'   // src/version.ts
```

`SCHEMA_VERSION` adalah satu angka semver (`MAJOR.MINOR.PATCH`) yang menandai versi kontrak data. Angka ini **di-stamp** ke setiap game yang diterbitkan (`GameDraft.schemaVersion` dan `PublishedGame.schemaVersion` — lihat `src/published.ts`), sehingga setiap bundle membawa jejak "dibangun dengan schema versi berapa".

### Kapan menaikkan versi

Naikkan saat bentuk data berubah, sesuai jenis perubahannya:

| Naikkan | Kapan | Contoh |
|---------|-------|--------|
| **MAJOR** (`1.0.0` → `2.0.0`) | Perubahan **breaking**: hapus/rename field wajib, ubah tipe, atau ubah makna field | `Phase.title` dihapus; `syncMode` ganti nilai enum |
| **MINOR** (`1.0.0` → `1.1.0`) | Tambahan **backward-compatible**: field opsional baru, tipe konten baru | Team Mode (`1.1.0`): `SessionConfig.allowTeams?`, `PlayerPresence.teamId?`, node `Team` baru — semua opsional/aditif |
| **PATCH** (`1.0.0` → `1.0.1`) | Perbaikan yang tak mengubah bentuk | Perketat aturan Zod (mis. `min`) tanpa merombak field |

Aturan praktis: kalau data lama masih lolos `parse` dengan schema baru → MINOR/PATCH. Kalau data lama jadi invalid → MAJOR.

### Riwayat singkat

- **`5.11.0`** (MINOR) — **Level, niveau, track, timer game, dan 3 puzzle baru** (untuk MBO Rijnland, dipakai ulang di produk). `PublishedGame`/`GameDraft`: `useLevels` (default `false`), `levels` (default `[]`, `levelSchema {id, title, description?, thumbnailMediaId?, durationMin?, phaseIds}`), `difficulties?` (`{id, label}`, mis. niveau), `tracks?` (`{id, label, description?}`, mis. tersangka), `gameTimer?` (`{minutes, visibleTo}`). Dengan level aktif, lobby dan End tetap di luar level dan `phaseOrder` tetap urutan datar lengkap. `PhaseType` baru: `lettercorrect`, `safelocks`, `locationfind`, isinya per track × difficulty lewat `byTrack` (`content/tracked.ts`). `ScoringConfig`: `correctPoints?`, `wrongPenalty?`, `hintPenalty?`. RTDB: `SessionConfig.difficultyId?` + `maxTeams?`, `Team.trackId?` + `puzzles?` (`puzzleLiveSchema`), node baru `trackClaims`, `puzzleSecrets`, `levelState`, `gameClock` (nama `sessionTimer` sudah dipakai timer per fase). Semua aditif, data lama tetap valid.
- **`5.12.0`** (MINOR) — **Team Choice** (Yosua, digabung ke `main` bersama 5.11.0). `PublishedGame`/`GameDraft.teamChoice?` (`{options: {id, name, mediaId?, mediaUrl?}[] (min 2), required, allowSameOption}`), `onlyForOptions?` di fase dan semua block, `expectedByOption?` di codeinput, RTDB `Team.optionId?` dan node `optionClaims`. `publishedGameSchema` menolak id opsi yang tidak ada. Semua aditif.
- **`5.13.0`** (MINOR) — **Fase Team Choice**. `PhaseType` baru `teamchoice` (`content/teamchoice.ts`: `heading?`, `intro?`, `pickedText?` dengan `{option}`, `waitText?`, `confirm?`): fase tempat setiap tim mendapat opsinya (MBO: tersangka). Game dengan fase ini wajib punya `teamChoice`. `teamOption`: `subtitle?`, `description?`. `teamChoice.assignedBy?` (`'team'` default, atau `'host'`). RTDB `SessionConfig.allowSameOption?` (salinan dari game, untuk rules). Konten tracked (`byTrack`) memakai id opsi Team Choice; `tracks`, `Team.trackId` dan `trackClaims` **deprecated** (tetap diparse). Semua aditif, data lama tetap valid.
- **`5.19.0`** (MINOR) — **COA**, field opsional. `QuestionCommon` dan `WordCloudContent` boleh punya `reviewHeading?: { title?, subtitle? }` (markdown): judul dan subjudul konten "AFTER THE ROUND", tampil di atas teks `review`. Host/central saja: dibuang dari bundle player-safe, seperti `review`. Data lama tetap valid.
- **`5.18.0`** (MINOR) — **COA BRIGHT-3534**, field opsional. RTDB `wheel/{phaseId}`: `teams?` (teamId → index soal), `spinningTeam?`, `spins?`, `started?`. Wheel diputar sekali per tim dan memberi tim itu soalnya sendiri (topik bisa muncul lagi kalau tim lebih banyak dari topik); semua tim lalu menjawab bersamaan, jawaban di qId soalnya sendiri. `done` tidak ditulis lagi, tetap diparse. Data lama tetap valid.
- **`5.17.0`** (MINOR) — **COA BRIGHT-3531**, field opsional. Setiap soal (`QuestionCommon`) boleh punya `timerSeconds?` (detik, integer positif): waktu menjawab soal itu di fase quiz. Absen = timer fase (`quiz.answeringTimerSeconds`) seperti sebelumnya. Bukan rahasia, tetap ada di bundle player-safe. Data lama tetap valid.
- **`5.16.0`** (MINOR) — **MBO BRIGHT-3387**, field opsional. RTDB `gameClock`: `pausedAt?` (epoch ms; selama ada, sisa waktu beku di `endsAt - pausedAt`), `pausedMs?` (total waktu pause; waktu main = akhir - `startedAt` - `pausedMs`), `pausedBy?` (`'host'` = guru pause manual, `'auto'` = runtime pause sendiri, mis. saat diskusi kelas, dan boleh melanjutkannya sendiri). Saat lanjut, host menambah lama pause ke `endsAt` dan `pausedMs` lalu menghapus `pausedAt`/`pausedBy`. Data lama tetap valid.
- **`5.15.0`** (MINOR) — **MBO BRIGHT-3386**, field opsional. `locationfind` per varian: `buildingMode?` (`'choose'` default, `'given'` = gedung diberi tahu dan tim hanya memilih ruangan, `'open'` = tim mengetik nama gedung di langkah 1; hanya dengan `steps: 'building_then_room'`) dan `answer.buildingAnswer?` (untuk `'open'`: ejaan yang diterima dipisah "|", maks 4; ikut di-strip dari player-safe bersama `answer`). Data lama tetap valid.
- **`5.14.0`** (MINOR) — **Handoff MBO (2 Des)**, semua field opsional dan generik. `video.autoAdvanceOnEnd?` (fase lanjut sendiri saat video/audio selesai). `lettercorrect`: `sequential?` (surat terbuka satu per satu), `feedback?` (`'item'` default atau `'count'`: hanya jumlah yang masih salah), `briefingOnDevice?` (`false` = briefing tidak tampil di perangkat tim), `gapLetter.mediaId?/mediaUrl?`. `safelocks`: `order.images?` (gambar per item, untuk urutan drag), `roleScreen?` (`{title?, text}` per varian), `hints[].lock?`. `locationfind`: `steps?` (`'together'` atau `'building_then_room'`), `maxAttempts?` (absen = ikut `singleAttempt`; `singleAttempt: false` = tanpa batas, lihat `locationMaxAttempts()`), per gedung/ruangan `detail?`, `wrongFeedback?`, `mediaId?/mediaUrl?`, per varian `task?`, `helpText?`, `buildingFoundText?`. `quiz.mode` baru `'host_pick'` (guru memilih satu opsi untuk kelas, di host atau central) + `finalChoice?`. RTDB: node baru `classPick/{phaseId}` (`classPickSchema`, ditulis host atau central) dan `puzzleLive.doneBy?: 'host'` (host melewati tim yang macet). Helper `content/media.ts` (`mediaRefSchema`, `httpUrlSchema`). Pindah level otomatis tetap memakai `flowMode: 'sequential'` yang sudah ada. Data lama tetap valid.
- **`5.5.0`** (MINOR) — `wordCloudLiveSchema` (`rtdb.ts`) punya `closed?: true`: key ada = host menutup input kata, absen = terbuka. Ditulis **hanya oleh host** (bentuk `true`-atau-absen seperti `hiddenWordIds`, karena RTDB tidak menyimpan nilai false), supaya `database.rules.json` bisa membedakan penulis dan menolak kata baru setelah input ditutup. Satu field opsional, node lama tetap valid.
- **`5.4.0`** (MINOR) — `PhaseType` + konten baru `wordCloud` (`content/wordcloud.ts`): semua player mengirim satu kata ke satu prompt, central menampilkannya sebagai awan kata. Field: `prompt: { en, nl }` (dua bahasa, keduanya wajib — bahasa baru nanti ditambah sebagai key **opsional**), `maxWordLen` (karakter terpanjang). Tanpa pengaturan jumlah kata, tanpa skor, timer memakai `phase.timer` yang generik. `phaseSchema` kini punya `superRefine` yang hanya aktif untuk `wordCloud`: `content.type` harus sama dengan `type`, dan `scoring` harus absen atau `mode: 'none'`. Node live baru `sessions/{sessionId}/wordCloud/{phaseId}` (`wordCloudLiveSchema` di `rtdb.ts`): `words` (milik player) dan `hiddenWordIds` (moderasi host, node terpisah agar hak tulisnya bisa dipisah di rules). Aditif, data lama tetap valid.
- **`5.3.0`** (MINOR) — `PhaseType` + konten baru `summary` (`content/summary.ts`): ringkasan penutup yang dibawa pulang peserta (daftar jawaban + unduh PDF di HP, dua paragraf penutup di central). Semua field teks opsional. Juga: `Block` `button` punya `description?` (baris di bawah label tombol external-link) dan `Choice` punya `isOther?` + `otherPlaceholder?` (opsi "Lainnya" dengan isian teks). Semua opsional, data lama tetap valid.
- **`5.2.0`** (MINOR) — `PhaseType` + konten baru `normalquiz` (`content/normalquiz.ts`): kuis biasa (bukan Kahoot), self-paced di HP player, dinilai host, central hanya progres/statistik. Field: `questions`, `revealAnswers`. Aditif, data lama tetap valid.
- **`5.1.0`** (MINOR) — `image_sequence.images[].role?: 'decoy' | 'target'`. `decoy` = gambar pengecoh: tampil di pool tapi tanpa slot dan tidak masuk jawaban benar; default `'target'` bila kosong (data lama tetap valid). Urutan jawaban benar = urutan item non-decoy di `images[]`.

### Cara update

1. Ubah skema Zod di `src/` (satu-satunya tempat bentuk data hidup).
2. Naikkan `SCHEMA_VERSION` di `src/version.ts` sesuai tabel di atas.
3. `npm run build` → `dist/` terbarui.
4. `tg-runtime` & `tg-cms` menarik versi baru (git dependency / `file:` / `npm link`), lalu build ulang. TypeScript langsung menandai kode yang tak lagi cocok dengan bentuk baru — ini fitur, bukan bug: itulah cara satu perubahan schema "menyebar" ke kedua repo.

### Apa yang terjadi saat versi berubah

- **Published game bersifat immutable.** Menerbitkan ulang dari CMS membuat `gameVersionId` **baru** dengan `schemaVersion` baru; bundle lama (beserta sesi yang sedang berjalan di atasnya) tak tersentuh.
- **Kontrak kompatibilitas:** runtime memuat bundle hanya jika **MAJOR** bundle sama dengan MAJOR yang didukung runtime. MINOR/PATCH lebih tinggi tetap boleh dimuat (field opsional baru diabaikan oleh runtime lama). MAJOR beda → tolak, jangan render setengah-setengah.

> Catatan status: field `schemaVersion` dan konstanta `SCHEMA_VERSION` sudah ada dan di-stamp, tapi *guard* penolakan-berdasar-MAJOR di runtime masih rencana desain (lihat `../BLUEPRINT_schema.md §1`), belum di-wire. Saat ini baru dipakai sebagai stamp (mis. `helden-tg-pilot/src/lib/demoBundle.ts`).

### Cara pakai di game & CMS

**CMS (saat publish):** stamp versi ke bundle dari konstanta paket — jangan hardcode string.

```ts
import { SCHEMA_VERSION, publishedGameSchema } from '@helden-inc/tg-schema'

const bundle = publishedGameSchema.parse({
  id: gameVersionId,
  gameId,
  schemaVersion: SCHEMA_VERSION,   // stamp otomatis dari paket
  title, phaseOrder, phases,
  publishedAt, publishedBy,
})
// tulis bundle immutable ke Firestore /publishedGames/{gameVersionId}
```

**Runtime (saat memuat sesi):** validasi bentuk dengan Zod, lalu cek kompatibilitas MAJOR sebelum render.

```ts
import { SCHEMA_VERSION, publishedGameSchema } from '@helden-inc/tg-schema'

const game = publishedGameSchema.parse(bundleDariFirestore) // bentuk dijamin benar

const bundleMajor = game.schemaVersion.split('.')[0]
const runtimeMajor = SCHEMA_VERSION.split('.')[0]
if (bundleMajor !== runtimeMajor) {
  throw new Error(
    `Bundle schema v${game.schemaVersion} tak didukung runtime v${SCHEMA_VERSION}`,
  )
}
// aman untuk dirender
```

Intinya: **CMS yang menstempel, runtime yang memeriksa**, dan keduanya membaca angka dari paket yang sama sehingga tak mungkin beda.

## Build & pakai

```bash
npm run build   # tsc → dist/ berisi .js + .d.ts
npm run check   # tsc --noEmit, cek tipe tanpa emit
```

Dependency: `zod`. Dikonsumsi repo lain lewat git dependency (belum di-publish ke npm):

```jsonc
"@helden-inc/tg-schema": "github:USERNAME/tg-schema#main"
// saat iterasi intensif: "file:../tg-schema" atau `npm link`
```

## Aturan

- Satu-satunya tempat tipe domain didefinisikan. `tg-runtime` & `tg-cms` **dilarang** mendefinisikan ulang `Phase`, `PhaseContent`, dll.
- Tiap tipe punya validator Zod yang sepadan; turunkan tipe dari Zod (`z.infer`) agar tak bisa beda.
- **Jangan** `import 'firebase'` di sini. Jangan taruh default/seed data. Jangan pakai `any`/`Record<string,unknown>` sembarangan (kecuali `MiniGameContent.config`, yang divalidasi Zod milik tiap template di runtime).
