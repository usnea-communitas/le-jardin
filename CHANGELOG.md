# Changelog

Notable changes to Le Jardin. Version numbers follow the game's internal release counter (`package.json`). Detailed handoff notes for the playtest releases are in [`docs/handoffs/`](docs/handoffs/).

## Unreleased

## v0.94.0 — 2026-12-22 — the painted garden again, with a little depth

The garden is the painting it used to be. The landscape in space of v0.93 has left the game; what stays is a painted plot that is only gently three-dimensional, and everything that made the game better on the way.

### New

- **A painting with depth.** The painting of the plot lies in five planes: the village, three bands of soil and the leaves at the edges. They lean a few pixels with the pointer, a finger or a phone tilted in the hand, and what stands in the garden moves with its own place. While something is planted or moved the view stands still.
- **Light.** The low sun over Menet throws a soft shadow of every element towards the player, its rays breathe, and now and then the shade of a cloud passes over the soil. A breath of air moves the plants with every season, and a new element rises from the ground.
- **The same painting in four seasons.** Blossom in spring, copper leaves and mist in autumn, snow in winter, both for a growing and for a flourishing garden, painted from the summer picture. Petals, leaves and snowflakes fall; in summer pollen floats in the light.
- **The reflection and the album** show the player's garden in these paintings, with the same shadows; in the closing scene the view drifts slowly along it.
- **Connections are to be discovered.** The list no longer gives them away: it shows one partner and a clue, and hints about a pair the player already has come only after a season.
- **A year before the ending.** The closing scene and the reflection wait until the garden has seen all four seasons; one line says how far it is. Gardens that have already had their ending keep it.
- **Lora, a typeface for the garden's own voice**, in all alphabets the game uses except Chinese; small text is larger throughout.

### Changed

- The three-column layout of the desktop is back. The village behind the plot, the panels and the community table stand where they stood in v0.92.
- Neighbours tell one chapter of their story in a season, not three in a row.
- After the reflection the side panel looks ahead.
- In the guided acts, what cannot be planted this season stands below what can.
- The seed bank opens on a crop that can be sown now, and empty drawers no longer count zeros.
- Ripe cherries glow quietly instead of covering their tree, the cherry fits a phone, and the gate steps back when something grows behind it.

### Fixed

- The opening story does not say its title twice, and its text no longer runs under the arrows.
- The active tab of the Garden Book stays readable under the pointer, and panels open at their beginning.
- In winter the garden's pictures show its neighbours in their winter shelters.

### Removed

- The garden in space (`world/`, `game.world.js`), its controls, sound and texts, and three.js. Saved gardens are the same in both versions; the choice kept in `pg_world_v1` is no longer read.

### Under the hood

- `npm run test:e2e:depth` plays the gentle depth with a mouse, a finger and reduced motion, and checks that every season fetches only its own painting. A quiet garden rests: under a dialog, in a hidden tab and after a minute nothing on the plot moves, and a screen that cannot keep up lets the sun and the air stand still.

## v0.93.1 — 2026-12-22 — the garden keeps its space

### Fixed

- **A fast computer is no longer taken for a slow one.** A browser gives a window in the background about one picture a second, and the garden read that as a device too weak for the landscape and went back to the painted plot. Before it decides, it now stops drawing for four frames: when they come no sooner, the browser keeps the pace and the garden stays in space.
- **Planting during the first flight over the garden.** Choosing an element while the camera is still arriving now brings it over the plot within a second and a half, so the element does not land by the back fence.
- The check of the live site asks once more when a single connection times out.

## v0.93.0 — 2026-12-22 — a garden you can walk through

The plot is no longer a painted map. It is a garden in space, with the village of Menet and the hills of the Cantal behind it, drawn live in the browser and built entirely by code. The rules, the words and every button are the same.

### New

- **The garden stands in a landscape.** All seventeen elements, the crops in their stages, the cherry, the gate and the fence are real shapes with light and shadow. Drag to turn the view, scroll or pinch to come closer, or walk in and stand among the flowers. One button shows the whole garden again. The arrow keys, plus, minus and zero do the same.
- **Light by the hour.** The garden follows the player's own clock, from morning haze to dusk with the lamps lit; a button chooses day, evening sun or night instead, and the choice is remembered.
- **The seasons really turn.** Leaves colour and fall, the cherry blossoms and bears fruit, grass dries, snow settles on roofs, fences and beds, and spring brings a shower. Soil that is cared for turns from bare earth to meadow.
- **Relationships are threads between the plants**, in the colour of the help they give. An element in the hand already stands in the garden, with rings around the neighbours it could help and the threads it would form.
- **The closing scene fills the screen** with the player's own garden, waking element by element while the camera moves around it, and **the season album holds photographs** of the garden instead of small maps.
- **On a phone and a tablet the garden fills its whole window** instead of a strip in the middle.
- **The painted plot is still here.** It stands in on devices without WebGL 2 or a graphics card, when the browser saves data and when the new file does not arrive; a slow device returns to it by itself, and one button switches at any time. With reduced motion nothing moves on its own.

### Under the hood

- `world/` is a new part of the source, built with esbuild and three.js into `game.world.js`. It is fetched only when the garden is first shown, so a first visit is as light as before, and it is part of the offline package.
- A new browser journey, `npm run test:e2e:spatial`, plays the garden in space and each of its stand-ins.

## v0.92.0 — 2026-12-21 — a garden that shows its relationships

Relationships are drawn as they form, a gift is heard of again a season later, one line always says what to do next, and the journey ends in the player's own garden. Dialogs on phones no longer hide under other things, the game updates about three times faster in every language but English, and dozens of bugs are fixed.

### New

- **Relationships are seen when they form.** Placing or moving an element beside a neighbour it can help draws a line between the two. A small mark travels along it in the direction of the help, and a chip names the pair for a few seconds: "Rain harvesting → Leafy greens: water". Water, nutrients, soil cover, shelter, pollination and shared learning each have their own colour, icon and word. At most two are shown at once, the chips keep off the elements, the garden's bubble and messages, a screen reader hears them, and with reduced motion they stand still. If a dialog opens over the plot, the line waits until it closes.
- **A gift travels, and is heard of again.** Produce, a jar, seeds, a division or a spare element moves to the community table, and a villager answers there with one sentence about what will be done with it. A season later the village tells what became of it. Ten kinds of gift have their own words. Nothing is paid for a gift: only the shared pool grows, as before.
- **One strip says what to do now.** It used to appear only in the fifth and sixth act. It now leads through the whole guided journey and on towards a flourishing garden, on every screen size, and a tap goes to the right place. Free play stays without it.
- **Six acts done, one relationship missing** has its own heading, and the strip names and rings the two elements that are easiest to bring together. The text at the end of the journey explains the difference between a close relationship, which opens the ending, and a design connection, which is counted above the plot. The reflection button stays quiet until the garden is ready.
- **The journey ends in the player's own garden.** When the first guided cycle is complete, the game waits for a calm moment (no open dialog, nothing in hand, no voice speaking) and then plays a short scene: the garden drawn from its real layout wakes element by element over the season's painting, its possible wild neighbours arrive, and one line for each act names what this player really did, such as the pair that protects the roots, or the first gift. The garden's closing words follow, and a button leads to the reflection, which no longer repeats them. The scene plays once, can be skipped from the first moment or with Escape, can be played again from the reflection, scrolls along on small screens, and stands complete and still under reduced motion. Gardens that had finished their first cycle before this version are not interrupted; their reflection offers the scene.
- **A season album shows how the garden changed.** Each time the season turns, the game keeps a tiny picture of the garden: which elements stood where, and how many pairs helped each other and wild neighbours it suited, never an image. The first and the latest eleven stay. A new chapter of the Garden Book, Your garden, and the reflection compare any of them with today under one then/now slider that also works from the keyboard, with a plain sentence on what is new and what is gone. The album is part of the saved garden and the garden file, is checked when it loads, is cleared by starting over and separate in a workshop. Nothing leaves the browser.

### Fixed in the game

- **Unlock cards arrive on the guided journey again.** A resident's story that can only be told after the journey no longer holds back every later card.
- **A challenge left for later really waits.** A quiet button above the plot reopens it, also after a reload, until it is finished or the next season brings another one. Playing it does not turn the season again, and the winter homes no longer stand in the same order as the animals.
- **Saving recovers.** One failed save used to switch saving off for good. Now the next change tries again, and the notice goes away as soon as a save works.
- **Removing pests by hand works.** The season you gained is really a season in which the crops grow.
- **Herbs can be harvested whenever you plant them.** Mulch now carries young kitchen herbs through winter, as it does roots and cabbage.
- **One division a season.** Compost, mulch and a herb spiral can each share a part of themselves once a season instead of any number of times; the game says when they can share again.
- **Season messages say what happened to your garden.** Crops held back by a pest are no longer hidden behind the summer rain tip, the first autumn no longer offers cherries that cannot be picked, and the messages about winter losses, pests and apple trees are fully translated.
- **A visitor on a phone no longer blocks the game.** A neighbour who came with an offer from the community table could speak from a hidden pane while everything else was locked.
- **Lost visitors may return**, and "one visit a season" also counts next year's season.
- **The whole catalogue opens after the guided journey**, as in the free garden, and an element you cannot afford yet names the real sources of shares and euros.
- **Clamped roots show in the basket**, and leafy greens out of season are no longer sent to a kitchen that cannot keep them.
- **One limit of 300 elements** for planting, saving to a file and loading. A larger garden already saved in the browser loads whole instead of losing its end.
- **Giving seed counts like any other gift**: it reaches the milestones and keeps the community table open.
- **A damaged save no longer breaks the game**, and pest stories continue after a reload.
- **The garden's experiment "one more challenge" can always be finished**, also after every kind of challenge has been played. "Complete the connection" no longer offers the same answer twice.
- **Keyboard focus stays in place** after picking cherries, sharing from the basket, starting a challenge and reading its result.
- **Dialogs stand above everything, on every screen.** On a phone the first animal's arrival was drawn inside the plot, under the selected element and the speech bubble, so its button could not be seen. Arrivals and visits now open outside the plot like the challenges, the header lies below every dialog (tapping the story's speaker used to skip the story, and the header hid the close button of the ending and the help), and the speech bubble waits until the dialog is closed.
- **The plot keeps its room.** On a desktop the plot shrank to 118–250 px as the panels under it filled up. It now keeps about 380 px (less in a very low window), the panels below it scroll, the view menu is no longer cut off, and the toolbar buttons no longer overlap. The seed bank's menu opens towards the side with more space and scrolls.
- **Messages beside the plot, not on it.** On phones and tablets the speech bubble, hints and short messages use the free bands above and below the plot, and the hint to pick compost goes away once compost is picked. The season button says which season comes next.
- **Challenges open at their title.** They used to open scrolled past it. The buttons after a win stay in view, the kitchen challenge no longer prints the crop's name over the question, the raised-bed, shelter and kitchen boards have a painted background, and the compost pictures are centred without slivers of their neighbours.
- **The garden speaks at the right moment.** Its lines and reflections came one or two acts late and opened in the middle of an action. A line whose act has passed is dropped, a waiting dialog opens only after three quiet seconds, and the news that the community table is open no longer comes after the first gift.
- **How to play, in five pictures.** The help now shows how to place, move, connect, share and turn the season, and closes with its button, Escape or a tap outside.
- **The ending can be closed.** It has a full-size close button that stays in view, a button to keep caring for the garden, and a solid footer.
- **No English left in the other languages.** Messages joined from pieces came out half English: ways tried in a challenge, the raised bed's answers, new connections, arrivals, harvest and kitchen notes, winter outcomes, pests, building with reclaimed materials, gifts of compost, mulch and herbs, and memories of the community table. They are now whole sentences with proper plurals. The labels and hints of text fields are translated too, never what a player writes. The language check now plays every challenge with right and wrong answers and about 230 different game messages.
- **Small text is easier to read.** Gold buttons, prices, badges, headings in the kitchen and the seed bank, tab labels and disabled buttons that carry an instruction now reach a contrast of 4.5 to 1.

### Texts and pictures

- **The "Place …" title on phones is translated.** It was in English in every language.
- **Hundreds of corrected texts.** Czech, French and German were read in full against English, and the other languages were checked for the same mistakes: broken sentences around names, wrong cases and plurals, buttons called by another name than they have, and an address that assumed the player's gender. Facts were put right too: hedgehogs are no longer offered nuts, brassicas cross within their own species, and the advice on slugs says to move the slugs, not the boards.
- **Clean quiz pictures.** Slivers of neighbouring pictures are gone from the edges of 20 quiz pictures, and the hedgehog's crushed cat biscuits were painted in ElevenLabs.

### Lighter and safer

- **A lighter game while you play.** The translation runtime remembers the texts it has already worked out, asks the plural rules once per language and copies an element's properties only when a word changes; the interface's icons are made once. On a phone the painting behind the panels stays a still picture (in the phone's own crop, which it already has) instead of a looping video; on a larger screen the video rests after a minute without a touch or a key and wakes with the next one. The kitchen's stations take the smaller MP4 first.
- **Still pictures when you ask for them.** A player who prefers reduced motion, or whose browser saves data, now gets the still picture in the kitchen, the seed bank, the season passages and the season's film, not only in some of them.
- **Silence when nobody is looking.** When the tab is hidden or the phone is locked, the music, the Garden's voice, the opening story and the kitchen fire stop, and each goes on where it stopped when the player is back. The story's scene and a whisper's time on screen wait too; a story paused by hand stays paused, a closed dialog's voice does not come back, and a muted game stays muted. Muting now silences the kitchen fire as well.
- **A change to the offline download can no longer break it.** Ticking *Music* and losing the connection marked the whole download as incomplete, while the panel still said it was ready. The download now stays complete with its earlier choices until the new choice is whole, the panel shows what is really on the device after a failure, and every file is checked by its SHA-256, not only by its size.
- **Never half a translation.** The English catalogue and the player's own are fetched side by side, and each is asked for once more if it fails. Without English, another language would be a mix of two, so the loading screen offers *Try again*; without the player's language the visit is an English one and says so (page language, menu, voice), and their choice stays saved.
- **A start that hangs offers a way out.** After 25 seconds without a start the loading screen shows *Try again*; a game that arrives after all still starts. Without JavaScript the page says that the game needs it.
- **A strict content security policy.** The build writes it into `index.html`: the page loads scripts, pictures, sounds and data only from the game's own address, and the one inline script runs by its hash. `frame-ancestors` stays in `vercel.json`.
- **The Living Lesson's shared cache and limits are harder to abuse.** Shared lessons are kept under a SHA-256 of the whole garden snapshot instead of a 32-bit fingerprint, and only the game's own challenges and design connections pass into it (a test keeps the lists in step with the game). A flood of made-up names can no longer reset live limits or the daily total, one address gets 40 lessons a day (an IPv6 network counts as one address), and after a retry the reason for the offline lesson is the provider's own.
- **Icons for the home screen.** The game has PNG icons of its leaf for iPhone, iPad, Android and installed apps (`assets/icons/`, drawn by `scripts/make-icons.mjs`); before, there was one small WebP that iOS does not take.
- **Pictures the game never showed are gone.** The old winter gate and eight spring and autumn finds no garden could reach are removed, and the outdoor kitchen's pictures are as large as they are drawn: about 250 kB less in every offline download, the new icons included.
- **Checks.** The accessibility, edge-case, layout and v70 economy journeys now run in CI with the core journeys, new checks cover everything above, every CI job has a time limit, and a new push to a pull request replaces the older run. Seven one-off audio scripts nothing used are removed; ai 7.1.16, @ai-sdk/anthropic 4.0.126, playwright 1.66.1 and marked 18.4.2.
- **Who helps whom is a rule module of its own**, `lib/relationships.js`, with unit tests. `npm run test:e2e:relationships` plays the three features on four screen sizes, and the translation audit reads their texts in every language.
- **The rules behind both are tested on their own.** `lib/album.js` is a rule module, and `lib/acts.js` decides when the finale is due and what it may tell. A new browser journey, `npm run test:e2e:album-finale`, plays both and runs with the core journeys; the translation surface audit opens every new surface.

## v0.91.0 — 2026-12-04 — a winter gate of its own and labels with names

The winter gate now belongs with the other three, four labels that a screen reader read as nothing have names in every language, and the facilitator guide is all rights reserved for now.

- **A winter gate that belongs with the other three.** The winter gate had a cream paper fill inside the arch, a ragged fringe around the willow and a paler style than spring, summer and autumn. It is now the summer gate painted into winter in ElevenLabs (Seedream 5.5): bare willow with snow on the arch, the sign and the picket tips, small drifts with dry seed heads and rosehips, and the garden visible through the arch. Same size and place as the other gates, 24 kB; how it was made is in `docs/ASSET_PROVENANCE.md`.
- **Four labels a screen reader read as nothing now have names.** The wildlife and design-connection dialogs, the four garden-system rows and the next step had labels joined from two values in the template (`"{{ a }} {{ b }}"`), which the template's language reads as one value that never exists, so they were empty in every language since the game began. Each label is now joined in the game's logic from its translated parts with the language's own template (Chinese joins without a space): for example "Connection discovered! 🔥 Hot-bed idea", „Živá půda. Holá půda zatím nemá téměř žádnou ochranu.“. The build now stops on such an attribute, and the i18n surface audit fails on a dialog, progress bar or label with an empty name; it also opens a freshly discovered connection and a single new visitor, which found that the card's "+1 game share" was English in every language (now translated).
- **The facilitator guide is all rights reserved for now** (decision of 3 December 2026). Its hand-written chapters, session plans and PDFs in `docs/facilitator/` are © 2026 Martin Pazderník, all rights reserved; the game texts its challenge chapter quotes stay under CC BY-NC-SA 4.0. `LICENSE-ASSETS.md`, the README and the guide's own README say so, and the PDFs' footer reads "© 2026 Martin Pazderník · All rights reserved" in English, Czech and French.

## v0.90.0 — 2026-12-03 — a runtime of the game's own

The game starts faster: it no longer reads its own template in the browser at every start, but draws a template the build has already made into code.

- **A runtime of the game's own** (package J-12). The game no longer ships the design canvas's runtime, which read the game's template in the browser at every start (1,343 elements put into the page, read back and compiled, 140–280 ms on a phone) and made code from text. The build now turns the template into code once, `game.template.js` (`scripts/template-compiler.mjs`), and the game's own small runtime, `lib/runtime.js`, draws it with the logic class. The page is the same: its DOM was compared with the previous build after 237 scenarios in six languages, three browser engines and three screen sizes, and only the editor's markers and two names differ. In Lighthouse's phone, the preview deployment against production (ten alternating runs each) has a performance median of 94 instead of 91, the worst run 86 instead of 80 and a median blocking time of 137 instead of 246 ms, which meets all four start goals of J-12; a first visit is 597 KiB instead of 605 KiB. `vendor/dc-runtime.js` and `game.fragment.html` are gone; a state the game cannot draw now shows the boot screen's retry card instead of a red developer note, and the game draws again at the next change. `npm run test:template` pins what each part of the template's language makes.

## v0.89.1 — 2026-12-01 — what a click-through found

Small fixes from clicking through the live game in Czech on a laptop and a phone.

- **The Garden's words in the language's own quotation marks.** Whispers, the Living Lesson, the reflections, stories, challenges and the certificate put the Garden's words in English marks (“…”) in every language; they now follow the player's language: „…“ in Czech, German and Polish, « … » in French, «…» in Russian.
- **The loading line in the player's language from the first moment.** *Preparing Le Jardin…* stayed in English until the catalogue arrived; the line is now in the game's own runtime for all nine languages, and a test keeps it equal to the catalogues.
- **The garden can be asked, wherever the button is.** The unlock card said to press *Ask the garden for help* in the right-hand panel; on a phone it is under *Learn*. The card now names only the button, in all nine languages.
- **The Living Lesson on a phone.** Its eyebrow ran under the close button, and *What connects* set its whole paragraph in small capitals; the eyebrow now stops before the button, and only the label is in capitals.

## v0.89.0 — 2026-11-14 — the Living Lesson speaks through Claude

The garden's reflections come from Claude Haiku 5.5 through the Claude API, with a monthly spend limit as the hard ceiling, the notices name the Claude design canvas the game began on, and two checks now name their cause.

- **The Living Lesson speaks through Claude** (package J-09b). The garden's reflections now come from Claude Haiku 5.5 through the Claude API instead of GPT‑5.6 Luna through Vercel AI Gateway. The key belongs to a Claude Console workspace of its own, and that workspace's monthly spend limit (5 USD) is the hard ceiling: when it is reached, the credit runs out or the key is missing, the game shows the reviewed offline lesson as before. Thinking is off, the output cap is 500 tokens (Claude counts Czech, Russian and Chinese in more tokens than English), and only a hashed client identifier travels with the request; Anthropic does not train on API data by default and deletes it within 30 days. The attribution names Claude Haiku 5.5 in all nine languages, and the prompt version is now `living-lesson-v5-claude`, so lessons GPT‑5.6 Luna wrote leave the browsers' caches instead of being credited to Claude. The API test also covers a missing key, a refused key and the Claude API's answers for a credit or a spend limit used up. On the preview, all 26 reflections in the nine languages came back in the right language within 3–5 seconds; after two slips in Czech (a spring rain in summer, one broken sentence), the prompt also asks for correct grammar, the garden's own first person and no season other than the game's.
- **Checks that name their cause.** The resilience journey's check that typing a reflection is saved once, after a pause, failed twice in WebKit on 14 November for a reason it could not show; it now tells a save that only the note asked for from a durable change that takes the note with it, and lists the keys of every save in its evidence. After every production deployment, the smoke test also asks the Living Lesson (a free `GET`, no model call) whether it has its key, since without it the game would quietly show only the offline lesson.
- **Where the game began** (package J-08b). The first version of the canonical source was designed on the design canvas of the Claude app (confirmed by the maintainer on 14 November 2026); `THIRD_PARTY_NOTICES.md` now names it, links Anthropic's terms and says that `vendor/dc-runtime.js` is the canvas runtime that came with the export, redistributed byte for byte as exported. `npm test` keeps it so (its checksum is the one of 13 July 2026), and the README's history, `docs/ARCHITECTURE.md` and `AGENTS.md` say the same.

## v0.88.0 — 2026-11-14 — a lighter start and the cover in its own letters

The game's styles arrive as a file of their own, the interface pictures come when the garden shows them, and the cover's title and paragraph appear in their own typefaces from the first moment, so the start on a phone is steadier and a first visit lighter.

- **A lighter start, and the cover in its own letters from the first moment** (package J-12). The game's styles are now a file of their own, `game.css`, generated from the canonical source: inside the game's template the browser parsed them twice and looked up the fonts twice, and the runtime carried them through every pass over the template (now 164 kB instead of 288 kB). The template's four interface pictures no longer download while it waits unseen in the page; they come when the garden shows them (a first visit is 605 KiB on a phone instead of 657). The shell has the cover's typefaces ready before the cover is drawn, so its title and paragraph no longer switch typeface as they appear; that late switch was what made Lighthouse take the cover's paragraph as the largest paint in its slow runs. A layout forced inside React's first render now happens in the next frame, and the template enters the page in a task of its own. Lighthouse's phone, the preview deployment against production, ten runs each alternating: performance median 77 → 87.5 and the worst run 64 → 87, blocking time median 426 → 266 ms, the cover's paragraph the largest paint in five runs → none, 681 → 628 KiB transferred. When `game.css` does not arrive, or arrives as another type and the browser refuses it, the retry screen shows (two new resilience checks). The game looks the same: twelve screenshots of the cover and the garden match `main` pixel for pixel. [`docs/START-PERFORMANCE.md`](docs/START-PERFORMANCE.md) has the measurements and what is left.

## v0.87.0 — 2026-11-14 — a faster start and the story's painting from the first moment

A player sees the story's first painting while the game starts, the game's logic arrives as a script the browser prepares while it downloads, and a garden file chosen too early waits for the game instead of being refused.

- **The boot screen shows the story's first painting.** While the game starts, the player sees the painting the opening story begins with, placed exactly as the story places it, with the leaf and *Preparing Le Jardin…* on a small card; the painting stays when the cover takes over, so nothing jumps. It uses the files the page already preloads, so nothing more is downloaded (decided by the maintainer on 14 November 2026). The status line is darker (5.2:1 on the card) and the leaf rests for readers who prefer less motion. Lighthouse's largest paint did not change: Chrome never counts an image that covers the whole viewport ([`docs/START-PERFORMANCE.md`](docs/START-PERFORMANCE.md)).
- **The game's logic as a script of its own** (package J-12). The runtime compiled the game's logic class (466 kB) from text on the main thread, inside the longest task of the start, and a browser cannot keep such code compiled between visits. The build now ships the class as `game.logic.js`, which the browser compiles while it arrives, and leaves a one-line stub in its place that hands the class to the runtime; the runtime and the canonical source are unchanged, and the unit tests evaluate the shipped file. Lighthouse's phone, ten runs each alternating with the live site: performance median 86.5 → 93, the largest paint 3.18 → 2.61 s, blocking time 300 → 215 ms, the first visit unchanged (680 KiB). When `game.logic.js` does not arrive, the retry screen shows (a new resilience check). [`docs/START-PERFORMANCE.md`](docs/START-PERFORMANCE.md) has the measurements.
- **A garden file chosen too early now waits.** The helper that reads a garden file loads when the dialog opens; a file chosen before it had arrived, which a slow connection makes possible, was refused as unreadable. Loading now waits for the helper, and if it cannot load, the dialog says to check the connection. The garden-file journey holds the helper back to test it, and the Living Lesson journey closes a garden message that opens just before its click (both had failed now and then in CI).

## v0.86.0 — 2026-11-13 — playing without a connection, the French voice and a garden that stays

Live since 12–13 November 2026: the game can be downloaded and played without a connection, the Garden speaks French, a garden can be saved to a file and no longer disappears unnoticed, groups find their way in from the cover, and the translations, layouts and browsers are checked more closely.

- **Playing without a connection** (package J-05). *Play without a connection* (the arrow in the header; on a phone, in the ••• menu) shows the size first and downloads the game to the device: its pictures and sounds, English and the chosen language, and the Garden's voice and the music if the player keeps them (about 20 MB, 29 MB with the voice, 35 MB with music too). Afterwards the game, the workshop link included, opens and plays without a connection; other languages and the moving pictures still need one, and the game shows still pictures instead. The panel can remove the download again; the garden stays in the browser's storage and nothing is sent anywhere. A service worker (`sw.js`) is registered only after a download and answers from the download made for its own build, so a page never mixes two versions; a newer build downloads in the background (unchanged files are copied, not fetched again) and starts the next time the game opens, with the garden in progress intact. `offline-manifest.json` is generated with every file's size and hash, and the production check makes sure every file on it is served.
- **The Garden speaks French** (package J-06). French players hear the Garden in French from the opening story to the end of the garden: 49 new recordings (the seven story scenes and the Garden's 42 lines), with English as the fallback for a recording that cannot load; the "audio in English" note no longer shows in French. The original English and Czech voice is not available in the ElevenLabs account used now, so the closest library voice was chosen by measuring it against the original recordings (Corinne; how, in `docs/ASSET_PROVENANCE.md`). The French subtitles now say exactly what the voice says, also in the story, and two lines were rewritten for speaking. The offline download carries the French voice for French. A first visit fetches no recording, so its size is unchanged. A listening checklist for a native French speaker is in `docs/translations/french-voice-review.md`.
- **The subtitles match the voice, and the checks see it.** `npm test` now checks every recorded language (Czech and French): no recording is missing, each sits where the game looks for it, each is a mono 44.1 kHz MP3 with a length header and the listed length, and the catalogue shows exactly what the voice says. This found two Czech recordings without a length header (now added, the audio unchanged) and three Czech subtitles that differed from the Czech voice (now corrected). A new browser journey (`npm run test:e2e:voice`, part of CI) plays the story and the garden in French and Czech, checks the English fallback and the note in German, and makes sure a first visit fetches no recording. The review sheets in `docs/translations/` are current again (they lacked the texts of playing without a connection) and a test keeps them so.
- The facilitator guide and the playtest kit say how to prepare devices for a place with a weak signal.
- **Your garden in a file, and a garden that does not disappear** (package J-11). The garden lives only in the browser's storage, so clearing the browser or changing devices lost it. *Garden file* (in the header; on a phone, in the ••• menu) saves the garden as a JSON file and loads it back; a damaged file, another app's file or one from a newer version is refused before anything changes, and loading over a garden in progress asks first. In workshop mode the file carries the group's garden, so a facilitator can bring a group back after *Prepare for the next group*; anyone's own game on the device stays byte for byte the same. With a garden on the device, the game asks the browser to keep its storage (not in Firefox, where that shows a prompt, and never in a workshop). A save the browser refuses is no longer a four-second note: a message stays until it is closed and offers the garden file, which carries the garden on screen. When another tab saves the same garden, this tab stops saving, says so and loads the newer garden on request. *How to play* says where the garden lives. The new texts in the eight other languages were translated by Claude and await a native speaker's review. `npm run test:e2e:garden-file` and the extended `test:e2e:resilience` (a full browser, two tabs) now run in CI.
- **A way in for groups** (package J-13). Workshop mode was visible only to someone who came with the `?workshop=1` link. The opening story's cover and *How to play* now end with a quiet line, *Playing with a group?*: workshop mode lets a group begin at any act and keeps its garden apart from anyone's own game, with links to workshop mode and to the facilitator guide in English, Czech or French (the player's language where there is one). It fits a 360 px phone, the keyboard reaches it, and the workshop journey tests it in English and Czech. The texts in the eight other languages were translated by Claude and await a native speaker's review.
- **A second reading of the eight translations** (package S-19). Every language was compared with the English source and the glossary: the names of the game's own things, the informal address, the placeholders and the length. Seven clear mistakes were corrected: in Spanish the rain challenge called the overflowing water *rebosadero*, the overflow outlet (four texts); in Russian one quiz question addressed the player formally; in Polish two texts named the seasonal turn differently from the binding glossary. Twenty-one places a native speaker should decide, among them what the six acts are called in German, Spanish, Portuguese, Polish, Russian and Chinese, are now the first rows of each review sheet in [`docs/translations/`](docs/translations/), with what was changed; [`notes.json`](docs/translations/notes.json) records both.
- **Every language at every width** (package S-18). The layout matrix (`npm run test:e2e:i18n-layout`) now also opens the surfaces added since it was written: the cover's way in for groups, playing without a connection, the garden in a file, the full-storage notice, and in workshop mode the cover where a group begins and the facilitator's panel. Nine languages × desktop, tablet and phone × fifteen surfaces: nothing runs past its box or the screen. It waits for the page, the language and the fonts instead of for the network to fall silent (16 s a page, for sound that keeps loading), so the 405 checks take a minute and a half, and it runs in CI as a third job. The i18n runtime no longer lists formatted sizes such as *6,2 MB* as missing translations.
- **The journeys in the engines of Safari and Firefox** (package S-17). The core browser journeys also run in WebKit and Firefox, in a second workflow beside CI (`npm run test:e2e:webkit`, `npm run test:e2e:firefox`). They found that a returning player's garden was asked to be kept only after a change (now also when a stored garden opens) and that, without a connection, sound left out of the download failed loudly in Safari (the service worker now answers it quietly). What each engine leaves out, and why, is in [`docs/BROWSERS.md`](docs/BROWSERS.md).
- **A media budget** (package J-14, issue #6). [`docs/MEDIA-BUDGET.md`](docs/MEDIA-BUDGET.md) sets what a first visit may download (700 KiB on a phone, now 655; 900 KiB on a desktop, now 837) and how large the story's paintings, the Garden's voice per language, the music, the game sounds, the other pictures, the fonts and each language's texts may grow. `npm test` stops the build when a line is exceeded, and the resilience journey checks that a browser fetches exactly the files the budget names on a first visit. The four season gates are drawn at most 175 px wide, so they are now 352 px wide and weigh 20–34 kB instead of 93–133 kB, with no visible difference.
- **The Living Lesson fails safely, and the tests show it** (package J-09a). The API test now simulates the AI Gateway running out of credit, a provider limit, a refused token, a server error, a timeout and a lost connection: each ends in the reviewed offline lesson with an honest reason, none passes the provider's message to the browser, none is cached, and the next request after the outage gets a model lesson again. The function's own limit (the seventh request in a minute from one address) is tested too. Challenge and guild entries in the snapshot now pass only as identifiers, so free text sent in their place never reaches the model's prompt. The README says what players see when the credit runs out.
- **The rules of the game are in `lib/`, with unit tests** (package J-07). The game's economy (prices, reclaimed materials, how a placement is paid, milestones, fair-share gifts that never pay the giver), the community table (when neighbours leave offers, which, and what taking one costs the shared pool), planting and harvest windows with growth through the seasons and winter, the six acts with what opens when, and the wild neighbours (who lives here, arrivals, visits, the residents' stories and the pests) moved from the game file into five modules: `lib/economy.js`, `lib/community-table.js`, `lib/seasons.js`, `lib/acts.js` and `lib/wildlife.js`. The game keeps every word, picture and sound and asks them. `npm test` runs their unit tests and checks that the rules and the words stay in step. Nothing changes for players. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains how the game runs and how to change a rule.
- **Where the start spends its time** (package J-12, first step). [`docs/START-PERFORMANCE.md`](docs/START-PERFORMANCE.md) records Lighthouse's phone today (median 89 of five runs, blocking time 223 ms) and, from a Chromium trace of a first visit on an emulated phone, the three long tasks between the first paint and the story's cover: putting the game into the page, the runtime building it, and React's first render, with what each holds. `scripts/measure-start.mjs` repeats the measurement against the working tree or the live site; the page lists what to take away, largest first.
- The partly ticked rights checklist of the Build Week submission moved from `THIRD_PARTY_NOTICES.md` to the Build Week records, [`docs/build-week/RIGHTS_CHECK.md`](docs/build-week/RIGHTS_CHECK.md), unchanged: it describes that submission, not the game now (package J-08a).

## v0.85.0 — 2026-11-12 — workshop mode and a facilitator guide

Live since 10–12 November 2026: the game can be played with groups, a facilitator has a guide in three languages, and phones start faster.

- **Workshop mode for groups** (`?workshop=1`, issue #7). The workshop garden is saved apart from anyone's own game on the device. The opening card asks where the group begins: with the opening story or at any of the six acts (`&act=3` preselects one); a later act starts with the earlier ones done using plain elements placed far apart, so every design connection is still the group's to find. The Living Lesson answers only from the reviewed offline lessons — no model call, no cost, the same lesson for every group. *Workshop* replaces *Reset* in the header and opens a panel for the facilitator: where the group is and a question to ask, the six acts with their learning goals, a session log that stays on the device (saved as a text file or printed on its own), the facilitator guide and *Prepare for the next group*, which clears only the workshop garden and its log after a confirmation.
- **Facilitator guide** in English, Czech and French in [`docs/facilitator/`](docs/facilitator/), with PDFs: how the game teaches, workshop mode and preparation, the goal, questions, common misconceptions and a tip for each act, the task, solution and explanation of all eleven challenges (generated from the game's catalogues, so it always matches the screen), questions for the closing conversation and plans for 45, 90 and 120 minutes, with QR codes of the workshop links.
- **Playtest kit** in [`docs/playtest/`](docs/playtest/), in English and Czech: a 60–90 minute session plan with the six acts to watch and discussion questions, an observation sheet, an anonymous paper questionnaire for players, a consent text that says exactly what the game stores and sends, and the steps for filing a *Playtest report* linked from issue #8.
- **Faster first start on phones.** While the opening story's cover is on screen, the garden behind it is not built: it is built 1.5 seconds into the story or when the story closes, so the cover appears sooner and pressing play answers at once. The raw template stays hidden until the runtime replaces it, so it is never laid out. On tall, narrow screens the story shows 600 × 900 crops of its paintings (1.1 MB instead of 2.7 MB for all seven), and the second picture loads at the first touch or key instead of during the first load.
- **The header fits laptop windows in every language.** In German, French, Spanish, Polish and Russian the desktop header was wider than windows of 1180–1440 px: the last button left the screen and the game's name was cut. The header now measures itself; when it does not fit, its tools show only their icons, and if that is still not enough, the community progress and the audio note step aside.
- **Security headers and caching.** `vercel.json` sends `X-Content-Type-Options`, a referrer policy, frame protection, a permissions policy and a content security policy for frames, plugins and base addresses; fonts are cached for a year and pictures, sound and video for a day. A 1200 × 630 JPEG share preview, a canonical address, `robots.txt` and `sitemap.xml`. A return visit downloads about 3 kB.
- **A review kit for native speakers.** `npm run translations:export` writes a CSV and a Markdown sheet per language to [`docs/translations/`](docs/translations/), and the import refuses a row whose `{placeholders}` changed; good-first issues #17–#24 invite a reviewer for each language.
- French names the six acts consistently as *actes* (the first two were *gestes*), and the mushroom names in German, French, Polish and Chinese show their Latin names in brackets instead of between stray asterisks.
- English pages no longer build the reverse translation index that only other languages use, and today's date is formatted once a day instead of on every render.
- The palette footer no longer carries a link, and the summary's credit reads simply *Le Jardin*.
- Dependabot proposes dependency and workflow updates once a month.
- The new interface texts were translated by Claude into the eight other languages and have not yet been checked by native speakers.

## v0.84.0 — 2026-11-10 — every text in the player's language

Two improvement rounds, live since 25 October and 8 November 2026.

- **Every text in the player's language.** The page translator prefers specific templates over generic ones, fills in numbers and plurals ("12 tokens"), translates lists joined with "·" and emoji-decorated items piece by piece, also inside a sentence, and no longer hides untranslated text. Newly translated: the "Take · −12" label, the learned-practice line, cherries in the community memory, what a locked element needs ("🔒 Compost needs 1 token (you have 0) or €40 …"), the winter preview that counts young crops, who gave an offering and the seasons in planting lists. The language audit now looks at what the game really shows, including challenge boards, the Living Lesson, the community memory and the open design panel: 232 scenarios with no untranslated text in any of the eight other languages. The new catalogue texts were machine-translated and have not yet been checked by native speakers.
- **Lighter media.** The garden's background loop went from 2.5 MB to 463 kB (MP4 first), and with Save-Data or reduced motion only the still picture is used; a returning player no longer downloads a story picture they will not see; music and voice load only when played; phones up to 2× get 960 px garden backgrounds; the summer and winter gates are lossy WebP with a lossless alpha channel (248 → 123 kB and 255 → 93 kB).
- **One score.** A single `gardenScore()` with a unit test drives the ring, the card and the certificate; the score is called *Resilience* and explains itself. The certificate exists in all nine languages, with localized dates and plurals.
- **Honest labels.** The offline lesson is labelled "Garden wisdom offline", and the header reads "Le Jardin · Usnea communitas" instead of "Erasmus+ ecology project".
- **Phones and readability.** The story card is centred and scrolls, the phone header shows "Le Jardin", the guide's instruction appears once, the footer shows the version from `package.json`, toasts stay off the toolbar, long badges wrap, accessible names start with the visible text and touch targets are at least 24 px (axe: no violations).
- **Fixes.** Design connection names in the progress summary (no more "undefined undefined") and the icon on the rain challenge button.
- **Checks.** Playwright is a dev dependency with a shared loader, and CI runs the core browser journeys as a second job; after every production deployment a workflow checks that the live site serves exactly the deployed build and that the game plays.
- `.env.example`, Open Graph and Twitter meta tags and a web app manifest.

## v0.83.0 — 2026-10-24 — open-source release

- Repository published as free software: MIT licence for code, CC BY-NC-SA 4.0 for media and texts, contributing guide, code of conduct, security policy and issue templates.
- English README rewritten for the open-source project; internal handoff and Build Week documents moved to `docs/`.
- Git history unified: the OpenAI Build Week line (July 2026) now precedes the playtest line in this repository.
- GitHub Actions CI (generate check + tests on Node 22); screenshots in the README; Node 22 documented as the requirement.

## 2026-10-08 — accessibility contrast

- Muted brown body text and map labels darkened to reach 4.7–5.0:1 contrast on the cream surfaces; "Begin the story" button and story kicker recoloured for readable contrast.

## 2026-10-06 — design tooling

- Impeccable design skill and review hook added for Claude Code and Codex; `PRODUCT.md` describes the game for automated design review.

## 2026-09-23 — one name, one instruction, hardened API

- Game name unified to *Le Jardin* across header, loading screen, title and all nine catalogues.
- Element cards translate the whole material/exchange sentence; a single instruction at the start instead of overlapping hints; toasts moved below the header; prices and tokens shown under element names.
- Tablet layout: wider plot, portrait plot across the full width; one sentence explains engagement tokens and the fund in all languages.
- `api/garden-reflection.js` rejects requests without an `Origin` header; test added.
- Repository moved to the Usnea communitas GitHub organisation.

## v0.82.0 — 2026-07-29 (deployed 2026-09-23)

- Fresh cherry harvests can be sold at the village stall (€15 each) so the garden kitchen (€120) is reachable without blocking the fair-share path; sales are tracked separately from gifts and never feed goodwill or the shared fund.
- Harvestable cherries get a golden aura, slow pulse, 50 px hit area and visible keyboard focus; static under reduced motion.
- Desktop *Garden view* control: Balanced / Large / Focus presets plus separate width and height sliders; a true plot-only Focus mode that never locks the player out.
- Eleven new keys added to all nine catalogues (1,772 source keys).

## v0.81.0 — July 2026

- Nine complete language versions: English, Czech, German, French, Spanish, Brazilian Portuguese, Polish, Russian and Simplified Chinese; language stored in URL and local storage; Living Lesson answers in the chosen language.
- Full Czech voice layer: 7 story chapters and 42 garden voices (49 tracks); English voices for the eleven challenge intros.
- Fixed gate artwork, removed the decorative path; rebalanced economy with a village stall for finished preserves (€25); optional garden size on desktop; calmer guided UX; expanded test infrastructure (kitchen, seed bank, long click-through).

## v0.79 – v0.80 — July 2026

- Handoff audit and verification of the playtest deployment; stabilised production Living Lesson verification and Vercel deployment identity; repository line endings normalised; localized playtest experience polished; cherry economy and garden sizing improved; multilingual Living Lesson localisation completed.

## v0.78 — 2026-07-28

- Separate post-submission playtest line created; Picsart-generated crop thumbnails and winter gate processed into web-ready assets (`docs/ASSET_PROVENANCE.md`); playtest deployment documented and hardened.

## v0.76 — 2026-07-19 (OpenAI Build Week submission)

- Build Week submission prepared: Living Lesson moved to production GPT model through Vercel AI Gateway with OIDC credentials, verified on production; submission documentation and media attribution (`docs/build-week/`).

## v0.70 – v0.75 — 17–19 July 2026

- GPT-powered Living Lesson added: deterministic experiment candidates, structured model output, server-side validation, offline fallback.
- Progression and visual polish; reflections and payment-choice improvements; unified garden workspace; cinematic background loop; living garden voice; hardened saving, resets, modal queues and season transitions.

## v0.60 – v0.69 — 13–16 July 2026

- Game flow, accessibility and loading fixed after a full audit; all eleven challenges redesigned around learning, retry and explanatory feedback.
- Seven-scene cinematic story introduction; organic soundscape replacing the original audio; onboarding and game visuals unified; warm beige background restored; production UI smoke test.

## Prototype — 5–13 July 2026

- Single-file browser prototype with the core placement garden, seasons, guilds, wildlife and community sharing, deployed as a static site; image assets optimised.
