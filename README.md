# MORI 森 — Wild Reference Explorer

A naturalist's field journal for artists: MORI goes looking for overlooked, strange and atmospheric
subjects so you don't have to decide what to draw. Every image is fetched live from open collections
and shown with its author, licence and original page.

No placeholder images, no scraping, no paid AI services.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional — the app runs without any keys
npm run dev                  # http://localhost:3000
```

Production: `npm run build && npm start`. Requires Node 20.9 or newer.

To put it online, import the folder into [Vercel](https://vercel.com/new) (or any host that runs
Next.js) and add the variables from `.env.example` in the project settings. It cannot be hosted on
GitHub Pages, because the API routes need a server.

## What it does

| Mode | What happens |
| --- | --- |
| **Discover** | An endless, irregular gallery. Pick any mix of the 17 categories, or none. |
| **Surprise me** | One unexpected subject, a drawing prompt, and a curated set of real photographs. Needs no input. |
| **Moodboard** | 4–9 images: a main subject, details, its environment and matching textures. Boards can be saved. |
| **Micro worlds** | Diatoms, water bears, spore capsules, wing cells, eggs. |
| **Rabbit hole** | From any image: the same species, close relatives, what shares its habitat, a similar form, a texture, and how artists once drew it. Each step can be followed further. |
| **Daily drawing challenge** | One prompt per calendar day, the same for everybody, with four references. |
| **Library** | *My drawings* (photos of your own work, each paired with its reference), favourites, named collections, saved moodboards and hidden subjects — all stored in the browser. |

Light and dark mode (☾ in the header, or *Tune → Viewing*; "Follow device" by default).

**My drawings.** In the viewer, "Photograph my drawing" opens the phone camera (`<input capture>`; on a
computer it opens a file picker) and "From photos" picks an existing picture. The photo is resized in
the browser to at most 1800 px and stored in IndexedDB on that device together with the reference's
title, author, licence and link. Nothing is uploaded, so drawings do not sync between devices and are
lost if the browser's site data is cleared.

**Studio (clean-up, wiggle & colour).** After taking the photo you choose between keeping it as it is
and cleaning it up (`src/components/Studio.tsx`). Clean-up flattens paper shadows, turns the page
white and keeps the ink; the lines then "boil" (the picture is re-sampled through a few random
displacement maps, 8 times a second) and any closed area is filled with one tap. Colours come from the
reference's own palette, a base set, or a custom picker. Sliders: line strength, close gaps, wiggle.
Saved drawings keep three wiggle frames and tremble in the sketchbook too.

In the viewer: zoom and pan (wheel, pinch, double-tap, `+`/`-`), fullscreen, grayscale for value
studies, a colour palette read from the image, copyable credit line, download where the licence
allows, "more like this", and hiding a subject or species.

Filters: mood, season, colour leaning, macro / full subject / environment, photograph / historical
illustration, drawing complexity, region, and an **Unusualness** slider from familiar nature to
extremely obscure organisms.

## Image sources

| Provider | Key | Used for | Status in this build |
| --- | --- | --- | --- |
| [iNaturalist](https://api.inaturalist.org/v1/docs/) | none | Wild organisms by scientific taxon, life stage / evidence annotations, place and month | tested live |
| [Wikimedia Commons](https://commons.wikimedia.org/w/api.php) | none | Landscapes, textures, rural Japan (Japanese search terms), microscopy, historical plates | tested live |
| [The Met Collection API](https://metmuseum.github.io/) | none | Public-domain Japanese prints, paintings, netsuke | tested live (uses the current `v1.1/search`; `v1/search` was retired) |
| [Japan Search](https://jpsearch.go.jp/static/developer/en.html) incl. National Diet Library | none | Edo–Meiji albums, bird-and-flower books, old photographs (public-domain items only) | tested live |
| [Smithsonian Open Access](https://edan.si.edu/openaccess/apidocs/) | `SMITHSONIAN_API_KEY` | CC0 natural-history illustrations | tested live with the public demo key |
| [Openverse](https://docs.openverse.org/) | optional | Openly licensed images from many collections | implemented from the API documentation; **not verified end-to-end** — the build machine's shared IP was throttled for anonymous use. With a throttled or missing Openverse the app simply carries on without it. |
| [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/docs/api3.html) | `BHL_API_KEY` | Plates from historical zoology and botany books | **experimental, untested** (no key was available) |

**Large mammals.** Big animals are usually photographed from far away, so for this category the
iNaturalist adapter samples from the best-liked observations (`order_by=votes`) and the Commons adapter
asks only for files the Commons community assessed as *Quality images* or *Featured pictures*
(`haswbstatement:P6731=…`), falling back to the open search for species with few such files.

Rules the adapters follow:

- Only **public domain, CC0, CC BY and CC BY-SA** works are requested and shown. Anything whose licence
  cannot be parsed with certainty is dropped (`src/lib/engine/license.ts`).
- The licence of each individual iNaturalist photo is checked, not just the observation's.
- Author, licence (linked), source and original page are displayed on every card and in the viewer.
- Images are loaded in the browser straight from the provider. The server only proxies an image for
  palette extraction and downloads, and only from the providers' own image hosts (`src/lib/imageHosts.ts`).

## How discovery works

```
categories + filters ─► query generator ─► provider adapters ─► curation ─► gallery
                        (recipe.ts)        (providers/*.ts)     (rank.ts)
```

1. **Vocabulary** (`src/lib/engine/vocab.ts`). About 150 hand-written subjects ("seeds"): *empty cicada
   shells*, *caddisfly larvae in hand-built cases*, *moss overtaking abandoned objects*, *irrigation
   canals*, *Edo-period natural history albums*… Each one carries a scientific taxon and iNaturalist
   annotation where that applies, English **and Japanese** search phrases (里山, 苔, 野草, 森林, 山道, 廃墟,
   セミの抜け殻…), museum queries, an unusualness grade, moods, colours, form words and a habitat.
2. **Query generator** (`recipe.ts`). Samples subjects weighted by the Unusualness slider, avoiding what
   you have recently seen and what you have hidden, then combines each with a situation, season,
   perspective, lighting, texture, region and life stage. The same recipe produces the drawing prompt.
3. **Adapters** turn a recipe into a precise query: iNaturalist uses `taxon_id`, `term_id`/`term_value_id`,
   `place_id`, `month` and `order_by=random` so rarely photographed organisms surface as often as popular
   ones; text providers sample deeper result pages instead of the top results.
4. **Curation** (`rank.ts`). A metadata-based score combining unusual subject matter (including how few
   observations a taxon has), silhouette, organic geometry, texture, anatomical detail, natural
   behaviour, composition proxies (resolution, aspect ratio) and atmosphere, with penalties for logos,
   maps, postcards and similar. Then near-duplicate removal (same file, same observer + taxon + day,
   numbered file series) and a diversity-aware selection that penalises repeating a genus, subject,
   author or provider. The viewer shows the top reasons an image was chosen.

Colour, mood and complexity filters steer *which subjects and words are searched*; they are matched on
metadata, not on pixels.

### Optional vision ranking

The ranking deliberately needs no AI service. To add image analysis, re-score the candidates between
`scoreImage` and `select` in `src/lib/engine/engine.ts` (`gather()` is the single place every image
passes through) — for example with a local CLIP model — and blend your value into `RefImage.score`.

### Adding a provider

Implement `Provider` from `src/lib/providers/base.ts` (`enabled`, `handles`, `search` returning
`RefImage[]` built with `make()`), then register it in `src/lib/providers/index.ts`. Use `fetchJson`
from `src/lib/http.ts` to get caching, request spacing, timeouts and the circuit breaker for free.

## Server behaviour

- **Caching** — in-memory, per server instance: taxon and place lookups for a week, museum objects for
  a month, searches for 5–30 minutes. Random-order iNaturalist queries are intentionally not cached.
- **Rate limiting** — outgoing requests are spaced per provider; MORI's own API allows
  `MORI_RATE_LIMIT_PER_MIN` requests per visitor per minute (default 40).
- **Unavailable providers** — a provider that times out, errors or answers 429 is rested for a short
  while and the page is built from the others. The line under each gallery says which sources answered.
- **Credentials** — read only in server code (`process.env`), never exposed to the browser.

On serverless hosts each instance has its own cache and limiter. For heavy traffic, swap the `Map`s in
`src/lib/http.ts` for Redis / Upstash.

## Project layout

```
src/app/                 page, styles, API routes (discover, moodboard, related, challenge, image, status)
src/lib/types.ts         shared data model (RefImage, License, Filters, Recipe…)
src/lib/http.ts          fetch helper: cache, spacing, breaker, per-visitor limiter
src/lib/providers/       one adapter per source
src/lib/engine/          vocabulary, query generator, ranking, orchestration
src/components/          gallery, viewer, filters, modes, browser storage
```

## Licence notes for users

"Download" appears only for openly licensed works. CC BY and CC BY-SA require credit — use
"Copy credit line" in the viewer. Drawing from a reference is your own work, but if you publish a
close copy of a CC BY-SA photograph, the share-alike terms may apply to it.
