# v78 art provenance

The v78 crop thumbnails were generated in Picsart with
Seedream 5 Pro, selected by visual review, and processed locally into transparent,
web-ready assets.

Final runtime assets:

- `assets/harvest-potatoes.webp`
- `assets/harvest-roots.webp`
- `assets/harvest-leafy.webp`
- `assets/harvest-cabbage.webp`
- `assets/harvest-herbs.webp`
- `assets/harvest-apples.webp`

The selected source generations are retained in `art-candidates/`. The deterministic
processing pipeline is `scripts/process-picsart-assets.mjs`; it removes only
border-connected paper, preserves the principal painted motif, trims it, centres it,
and writes optimized WebP output at the dimensions expected by the game.


## Season gates

`assets/gates/gate-{spring,summer,autumn,winter}-transparent.webp` were scaled on
13 November 2026 from 564 × 528 to 352 × 330 and re-encoded as WebP (quality 70,
alpha quality 70): the game draws a gate at most 175 px wide (on a phone 120 px),
so 352 px still covers a display of double or triple density. They weigh 20–34 kB
instead of 93–133 kB, and screenshots before and after at 1440 px (density 2) and
390 px (density 3) look the same. Remake them from the earlier versions in git if
the gate is ever drawn larger.

### The winter gate from ElevenLabs (3 December 2026)

The earlier winter gate (Picsart, v78) did not match the other three: a cream paper
fill inside the arch, a ragged fringe around the willow and a paler, flatter style.
`assets/gates/gate-winter-transparent.webp` is now made in ElevenLabs, where the
project's media come from first:

1. Seedream 5.5 edited the summer gate (`gate-summer-transparent.webp` at 564 × 528,
   commit 1f7ca55) into the same gate in winter: bare willow, snow on the arch, sign and
   picket tips, small snow drifts with dry seed heads and rosehips. Four variations;
   the second (generation `qHueeGN0aDk1kIkwtugk`) was chosen.
2. Seedream 5.5 with a transparent background redrew that image without its white
   ground (generation `AGwAZNronQ45cLYUl8Si`), keeping the snow, which a background
   remover (BiRefNet) had taken for background.
3. Locally: cropped to the painted motif, scaled with premultiplied alpha to 317 px
   high (the height of the summer gate), centred at the top of a 352 × 330 canvas like
   the other gates, and encoded as WebP (quality 70, alpha quality 70): 24 kB instead
   of 21 kB.

The transparent master, cropped and scaled to 900 px wide, is kept as
`art-candidates/winter-gate-elevenlabs-seedream-5.5.webp`. The v78 Picsart gate
(`assets/gate2-winter.webp`), which the game no longer showed, was removed on
21 December 2026; its source is still in `art-candidates/`.

### The hedgehog quiz (21 December 2026)

`assets/qz-kibble.webp` (crushed dry cat biscuits) replaces the chopped nuts, which
wildlife carers do not recommend for hedgehogs. It was painted in ElevenLabs with
Seedream 5.5 from a text prompt (generation `AOPgipv5RUp7cWM2kRdl`), its ground made
white, and cropped and scaled to 310 px wide. On the same day slivers of neighbouring
pictures were removed from the edges of 20 other quiz pictures (`assets/qz-*.webp`).

## Icons

`assets/icons/apple-touch-icon.png` (180 px, an iPhone's or iPad's home screen),
`icon-192.png`, `icon-512.png` and `icon-maskable-512.png` (`manifest.webmanifest`) are
drawn by `scripts/make-icons.mjs` from the project's own leaf, the one on the boot
screen and in `favicon.ico`: vector shapes in the game's green and cream, with no
generated picture in them. They were made on 21 December 2026 and are the only PNG
files the game serves, because iOS and Android's installers do not take WebP. The
maskable one keeps the leaf inside the circle Android may cut.

## The outdoor kitchen on the plot

`assets/obj-kitchen.webp` and `assets/wobj-kitchen.webp` were scaled on 21 December
2026 from about 540 px to 300 px wide (premultiplied alpha, WebP quality 86), the size
of the other elements: the plot draws them 52 px wide. They weigh 47 and 54 kB instead
of 115 and 125 kB, and screenshots of the plot at double density look the same.

## Story paintings for phones

`assets/story/phone/story-01-menet.webp` … `story-07-invitation.webp` are 600 × 900
centre crops of the 1600 × 900 story paintings in `assets/story/`, re-encoded as
WebP (quality 86) on 10 November 2026. On screens whose width is at most three
fifths of their height the opening story shows these crops instead of the full
paintings: everything outside the crop is cut off there by the frame anyway, and
the seven pictures weigh 1.1 MB instead of 2.7 MB. Remake them from the full
paintings whenever a painting changes.


## The Garden's voice in French

The 49 French recordings in `assets/audio/story/fr/` (the seven story scenes) and
`assets/audio/garden-voice/fr/` (the Garden's 42 lines in the game) were generated
with ElevenLabs on 12 November 2026, under a paid plan like the rest of the audio
([LICENSE-ASSETS.md](../LICENSE-ASSETS.md)). `assets/i18n/audio.fr.json` lists each
file with its spoken text, its length and the ElevenLabs generation it came from.

**The voice.** The English and Czech recordings use the voice *The Garden of Menet*
(`Ks7JQ2YMsS1TBefsBD27`), which is not in the ElevenLabs account used for this work,
so the closest available voice was chosen instead, as the plan for this package
asked. 39 native French female voices from the ElevenLabs library were screened by
their previews; nine were auditioned on the same story line with `eleven_v3` (two
takes each) and the two closest again on a longer line from the garden. Closeness was
measured as the similarity of speaker embeddings (WeSpeaker ResNet34) to the average of
the 98 English and Czech recordings; for scale, the original voice speaking Czech
scores 0.67 against its own English. **Corinne** (`j3PYHC4NBf5MAIuCgGYU`, standard
French accent) scored 0.54–0.57 on all four of her takes, ahead of Chloé (0.44–0.52),
Atma (0.37–0.45) and the others (0.36 and lower), with a pace close to the original's
(16.8–17.1 s against 16.3 s for the same garden line). Her pitch is a little higher:
a median of about 195 Hz against 170 Hz.

**The lines.** Each line was generated twice with `eleven_v3`, language `fr`, the
default *Natural* stability and the same English stage direction as the Czech
recording (`[softly]`, `[reflective]` …). Both takes were transcribed with Whisper
large-v3-turbo and compared with the text; the take that said its text was kept, then
the one without an overlong pause, then the one whose voice was most consistent with
the rest of the set (two choices were changed by hand for a steadier pace: story scene
6 and the reflection on sharing). All 49 kept takes say their text; the only
differences the transcription found are words that sound the same and the name Menet.
The kept takes score 0.57 against the original voice on average (median), and 0.92
against each other.

**The text.** The spoken text is the French catalogue's, with two lines rewritten
for speaking: the ending ("Tu ne m’as pas achevé" can also be heard as "you did not
finish me off"; it now says that a garden is never finished) and the first soil line
(it said "commence" twice). The French subtitles now show exactly what the voice says,
also in the opening story, where the subtitle used to be shorter than the narration.

**Processing.** `node scripts/normalize-voice.mjs fr <folder of kept takes>` shortens
the quiet before and after the voice to a quarter of a second, levels each take in two
passes to −16 LUFS with true peaks under −2 dB (the results measure between −15.7 and
−16.6 LUFS, peaks at −2.4 dBFS or lower), writes a mono 44.1 kHz 128 kbit/s MP3 with a
length header and records the length in `audio.fr.json`. Together: 9.6 minutes,
9.2 MB, loaded only when a line plays.

A listening check by a native French speaker is still to come; the checklist is in
[`docs/translations/french-voice-review.md`](translations/french-voice-review.md).

At the same time two Czech recordings (`milestone-soil.mp3`, `season-spring.mp3`)
received the length header the others have, by copying their audio unchanged into a
new file, and three Czech subtitles (the spring passage, the mulch and ladybug
challenges) were corrected to what the Czech voice actually says.

## The plot in spring, autumn and winter (22 December 2026)

`assets/map-stages/garden-{growing,flourishing}-{spring,autumn,winter}.webp` are the summer
paintings of the plot (`garden-growing.webp` and `assets/story/story-07-invitation.webp`) in
the other three seasons. They were made in ElevenLabs: Seedream 5.5 edited each painting with
the instruction to keep the composition, the brushwork and every object in its place and to
change only the season. Two takes of each, one kept:

| Picture | Generation |
| --- | --- |
| growing, spring | `LacXS2AXAhhCOboAPVHF` |
| growing, autumn | `q9rqT5YPiNkfc00ednJw` |
| growing, winter | `dnPPwVn85gQMvozudCIC` |
| flourishing, spring | `vaLWaXqRE1DwdcDvd5Wd` |
| flourishing, autumn | `JZW6sri575RlZgRuUVXx` |
| flourishing, winter | `ODQ4Fg2F0vtpD8M1wsyO` |

Locally they were cropped to the shape of the originals, scaled to 1600 × 900 and 960 × 540 and
encoded as WebP (quality 68 and 66). The winter pictures were darkened by a seventh, so the
snow does not outshine the elements, and the autumn ones lightened a little.
