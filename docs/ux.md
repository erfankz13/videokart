# Aurora studio and landing

Gate 4 approved Aurora design D and the landing/template concept. The live
Persian RTL interface uses the folded V, pink-to-violet primary action,
near-black plum (#100917) and pale pink (#FFF7FF) surfaces. Glow marks a
selection or primary action. Locally bundled Vazirmatn uses the SIL Open
Font License 1.1, copyright 2015 The Vazirmatn Project Authors. The license
ships at `/licenses/Vazirmatn-OFL.txt`. Tahoma and system sans-serif provide
fallbacks. The local landing photographs are original generated illustrations
of the three product categories.

The landing action opens the guest studio. Desktop places the editor on the
right and a portrait preview on the left. Mobile places a compact preview
above the form. Actions scroll with the form. Both layouts follow the system
theme until an explicit choice is saved locally. Controls use visible focus,
44px targets, bidi isolation for mixed model names, and reduced-motion styles.
Future stages have lock indicators. Photo controls and chip editing use native
modal dialogs with keyboard focus management.

## Product journey

Across increments the three stages are product, template and output. Following
product entry, sellers will choose Tech, Industrial or Minimal, an accent and a
motion variant, with unlimited preview. OTP will gate export. Restore work after
sign-in or sandbox payment. The account will show allowance, plan dates and
payment history. Pricing will cover trial, Basic and Pro. Checkout will handle
pending, cancellation, retry and success. Export will handle progress, cancellation,
recovery and repeat download while available. The free export watermark belongs
in a corner. The target remains nine seconds, 720 × 1280 and 30 FPS. G3 and the
approved PRD govern feature scope.

## Increment 1 decisions

- Open `/` for the landing or `/studio` for direct editing. `/diagnostics` holds
  the API health display. The editor works independently of the API.
- Verify JPG, PNG and WebP signatures, declared MIME type when present, and
  browser decoding. Process a mixed selection in order, keep valid files up to
  the five-photo total, and report errors. A shortest edge below **480 px** is
  a provisional low-resolution warning. The user can continue.
- The first photo is the cover. Selecting another cover moves it to the front.
  The static 9:16 poster fits the entire image. Long text areas scroll to keep
  the photo visible. Template capacity is an optional validation setting.
- A hidden price is the default. Numeric mode accepts whole tomans and Persian,
  Arabic or Latin digits. Replacement text is independent of the numeric field.
  Enter adds a chip. Pipe-separated paste splits entries in order. Editing and
  reordering preserve mixed-script specification values.
- IndexedDB stores one local draft, including image blobs, committed chips and
  unfinished specification text. Editing queues writes; review waits for the
  pending save. A revision check prevents a stale tab from overwriting or
  recreating an edited or deleted draft. Reload a conflicting tab to read the
  current version. Storage failure leaves the editor usable and displays a warning.
- Access purges a draft seven days after its last edit. Cleanup requires the
  application to run. Browsers may evict storage earlier. A confirmation dialog
  protects explicit deletion. Product data and font requests stay on the device
  and same origin respectively.

## Increment 2 framing

The renderer package computes contain geometry independently of React. The
foreground fits the available photo region inside the 9:16 poster. Name,
specifications and price retain their own regions so image adjustments cannot
cover product text. A separate cover-fit, blurred background fills the poster.

Each photo stores its own optional normalized scale and position. Scale spans
25–100% of the largest complete fit. Horizontal and vertical position span
the remaining free space. Reset uses a centered full fit. At full fit an axis
with no free space stays centered. Legacy drafts without adjustments use the
same default. A new photo receives a new identity and default framing, even
when its filename matches a removed photo. Reordering moves the photo and its
adjustment together. Preview selection is independent of cover selection.

The review action is labelled “save and review product.” Only the product stage
is available. Template and output remain labelled as later stages.

## Increment 3 animated preview

The studio preview uses a nine-second, time-addressable scene. Each photo gets
an equal slot; a 350 ms crossfade at the end of each slot introduces the next
photo. Incoming motion starts with the overlap and continues past the slot
boundary without resetting its transform. A single photo fills the full
duration. Three motion variations use the
same pure timeline for normal playback and seeking. The renderer draws a blurred
fill and a contained foreground on Canvas. Every motion frame respects the
saved per-photo scale and position while keeping the complete foreground in
bounds. Playback controls support pause, replay and millisecond seeking. Choosing
a photo in the editor seeks to its scene for framing inspection. Template
selection and video export remain future work.

## Increment 4 templates

Tech, Industrial and Minimal are selectable in the studio. Each has its own
Canvas layout, surface palette, specification cards, price and promotion
placement, and default motion character. A controlled accent preset and an
explicit motion-style change are stored with the local draft. Legacy drafts
without these fields resolve to Tech and violet without changing their photos,
framing or product fields. The renderer draws the complete portrait, including
product text and a VideoKart.ir free-plan watermark placeholder, from the same
media time used for seeking. No entitlement policy or export is enforced yet.
When text exceeds the preview's readable specification capacity, the studio
asks the seller to shorten or select specifications and the preview shows the
number not yet displayed.
