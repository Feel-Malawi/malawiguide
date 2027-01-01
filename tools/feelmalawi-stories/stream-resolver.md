# Gallery V12 — stream acquisition and renewal contract

This is the existing Feel Malawi resolver promoted from staging. It is not a new player, thumbnail service, video host or scraper. It makes official Graph JSON metadata requests only. No video or image bytes are fetched. Production `playback.json` remains the exclusive media release registry; the gallery feed and previews do not change.

## Official embedded-player alternative (31 December 2026)

The owner approved an official Instagram player fallback when no rights-vetted native stream exists. The native player and signed expiry rules remain unchanged. `embeds.json` is a separate, redacted oEmbed eligibility registry: 22 of the 24 exact catalog permalinks returned public embed markup, two returned permission error 200. Live browser UI inspection then found 16 in-page Play controls, six external Watch on Instagram links and two denied embeds. Four of the 16 in-page controls identify named audio whose clearance was not verified; they remain preview-only, as do the six outbound links and two denied embeds. Twelve records have an in-page control and no identified named track (original-audio or no track label observed); this is not audio-rights proof or evidence of actual playback. No Play button was activated and physical iPhone QA remains outstanding. New metadata results require separate player QA; never promote an outbound/audio-review record on metadata alone. Neither a permalink nor an embed authorizes extracting media. The 19 saved `/p/` URLs were rechecked as those exact paths, preserving returned `/p/` or `/reel/` aliases only when the shortcode is identical. No raw HTML, signed media links, credentials, or downloaded video files are stored.

The public V12 gallery uses only one provider-controlled player, in the active scroll slide, after external-media consent. It omits the optional caption, leaves the provider UI intact, and does not simulate Play or claim autoplay/mute control over a cross-origin frame. Native-only behavior remains available at `?fm-gallery=v12-catalog#/gallery`. Reduced motion / Data Saver require explicit load. Close, slide changes, hidden page and revoked consent unload the frame. In the public gallery, order each category and the All view by a still-valid authorized native source first, QA-approved in-site manual embed second, preview-only third, preserving original order within each group. Re-evaluate the order before opening and after closing; never reorder an active scroll track. Native autoplay remains an attempt, not a promise, and browser-denied autoplay retains the native tap-to-play control. Use the same exact provider embed route observed in Instagram's official generated iframe, with sandbox restrictions set before navigation: scripts, provider origin and presentation only; no popups, top navigation, or downloads. Keep the provider UI and Play button intact. If embedding fails or is not approved, show the existing cover and a scroll hint, without any gallery-owned external navigation link. The provider may still change its own in-frame content; the frame cannot open a new window or navigate the top-level page. No protected audio extraction, no thumbnail changes, no cross-origin scripting or simulated clicks. Provider UI inspection does not prove actual playback or physical iPhone QA. The cinema layout fills the available active slide with a black canvas and an uncropped official iframe, keeps safe-area-aware side swipe gutters and the back control, and removes only the site-owned redundant provider hint. Instagram attribution, internal letterboxing and controls remain provider-controlled. Browser chrome and in-frame playback are not controlled by the parent site.

`node tools/feelmalawi-stories/embed-plan.cjs` inventories the current registry without network. Add `--check` for a bounded, tokenless official oEmbed metadata check (at most 128 requests; prioritize new IDs, recheck positive entries after 30 days and permissions after 7 days). Only exact source matches become draft records; a transient provider response never invents availability. No media or arbitrary URL calls, no direct publication. The existing Saved update job must check free quotas and use an atomic verified update of only `embeds.json` when the catalog evidence changes. No stream renewal is needed for an approved embed's public permalink. Provider access can still change and individual Reel playback is not guaranteed.

## Provider findings (31 December 2026)

- Meta's official 30 July 2026 Instagram Platform changelog (https://developers.facebook.com/documentation/instagram-platform/changelog) makes `media_url` optional on both Instagram Graph domains. It may be omitted for copyright or licensed audio, and on third-party discovery endpoints when the Reel owner disabled downloads. Other metadata can still be returned normally. The exact reason for an individual omission is not revealed by this observation alone. Do not retry alternate endpoints to circumvent the provider's protection. A permalink or cover is not a native stream.

- Elfsight documents public profile/hashtag connections and a separate Business API connection (https://help.elfsight.com/article/1375-instagram-feed-connection-types-benefits-and-differences). Its public connection implementation is not a documented stream export API. The free plan has 5 sources, 1 widget and 200 monthly loads (https://elfsight.com/instagram-feed-instashow/pricing/). Its terms explicitly restrict reverse engineering and using the service to avoid quotas (https://elfsight.com/terms-of-service/). Do not use the widget's private endpoints, scripts, session or quota as an acquisition substitute.
- The authorized brand Instagram Login account was independently checked: `feelmalawi`, BUSINESS, 0 owned media. A request for the known third-party numeric media ID 17972038361960721 returned HTTP 400 / IGApiException code 100. This does not prove that the video is absent from Instagram, or that Business Discovery cannot expose metadata under a different official authorized connection.
- The existing Make Business Discovery connection has returned metadata for one original historically. That is not native-playback or renewal evidence. Do not mix the brand with other accounts or new paid services.
- The 24-item live catalog has no released original sources in its playback registry. One can inventory each item without credentials. A previously observed creator handle is a discovery hint, not a stream, copyright permission, or playback proof. Do not claim universal source availability, autoplay or physical iPhone QA.

## Operation

`node tools/feelmalawi-stories/refresh-plan.cjs --inventory` reports every exact catalog ID with release-record state; no provider call. An optional private `FM_CATALOG_PRIVATE_DIR` holds `creator-index.json` and `availability-index.json`. Optional `FM_META_GRID_OBSERVATIONS` refers to an authorized Saved-grid observations file: `{source:"feelmalawi",provenance:"AUTHORIZED_SAVED_GRID",items:[{id,url,handle}]}`. Compare the exact catalog permalink and quarantine owner conflicts; normal verified Saved-export results take precedence only when consistent. Do not commit the private files, URLs, credentials or raw export.

`node tools/feelmalawi-stories/refresh-plan.cjs --catalog` requires the existing brand-scoped official `FEEL_MALAWI_META_UNIFIED_TOKEN`, `FM_META_SAVED_REPORT` and private `FM_CATALOG_PRIVATE_DIR` outside the repository. It stops before any network call if missing. The existing external scheduled task must supply those inputs securely and verify quota; the repository alone does not provision a token, scheduled execution, or live source. `--renew-only` limits the run to already released streams due for renewal. No caller should route video bytes through the resolver.

One bounded metadata page can cover many exact saved IDs from one creator. Priority goes to already released links due within 6 hours, then least-recently checked unreleased identities. No-stream cache is 7 days (unsupported account 30 days); cache entries do not imply the Reel itself is unavailable. The resolver respects the request/page budget and does not mark unattempted quota-skipped items as checked. Existing approved identity, verified audio and rights, exact provider media ID, validated signed expiry and real iPhone release evidence are mandatory for renewal. A new release always requires an independent physical device and rights verification. Do not automatically publish any URL from an inventory/discovery result.

Exact redacted provider evidence survives catalog runs and transient lookup failures. For unreleased records awaiting rights, a current signed metadata expiry more than six hours away suppresses redundant discovery (unless a rights record has been supplied). Once due, a renewed observation may advance its metadata expiry; an exact omission clears the previous expiry. These operations never create a playback release. Count fresh metadata skips separately from no-stream skips.

Run `node --test tests/feelmalawi-stories/*.cjs`. Tests of scale, rights, signed URLs and playback are synthetic; do not report them as live Reel playback. No additional subscription or video storage is required for this code. If runtime configuration is absent, keep preview-only behavior and report BLOCKED rather than changing the public gallery.

## Existing Make monitor evidence bridge

Use the same catalog resolver with the optional `FM_MAKE_EVIDENCE` variable pointing to a private, redacted official Make observation report (mode `MAKE_OFFICIAL_METADATA_REDACTED`, source `feelmalawi`, scenario_id `9514527`, observations). Each row must have exact source shortcode and provider permalink, handle, numeric provider media ID, run ID and checked time, VIDEO/REELS, media_url_present boolean, and signed expiry timestamp only when observed. Do not copy raw URLs or tokens. The report can be supplied from the canonical internal HQ evidence ledger without requiring a direct Graph token for inventory. It is not a new provider or a playback authorization. A later exact observation with the same provider ID and advanced expiry proves metadata renewal, not autoplay. A found Reel with no Post URL is a definitive no-stream result for that check; honor negative cache. Brand ownership conflicts quarantine rather than silently overwrite. A newly observed stream never creates a playback record.

The 31 Dec 2026 05:24 Rome scheduled Make run returned the same Zander Galli Reel ID with expiry advanced eight hours (1 Jan 07:12:52 to 15:12:52 Rome). A separate exact Makokola Reel check returned VIDEO/REELS but omitted Post URL; Graph Get post by ID returned error 100, even on the Facebook Login connection. The scheduled six-hour monitor was restored unchanged. Preserve free-plan credits AND data-transfer limits; a successful scheduled run is not proof of device playback. Do not change the playback manifest or covers based on these checks.


## Opt-in autoplay permission trial

The normal V12 Cinema gallery retains the prior `allow="fullscreen"` provider iframe. Append `fm-gallery-autoplay=1` to the page query to compare the same exact, already eligible active provider embeds with `allow="autoplay; fullscreen"` set before navigation. Consent, reduced-motion and Data Saver gates remain unchanged; reduced motion/manual load does not delegate autoplay. Do not send undocumented provider commands, synthesize clicks, change embed eligibility, alter the cover registry, or grant popup/navigation permissions. The parent records `provider-permitted-unverified` only: granting the browser permission does not call Play and cannot establish actual playback across origins. A visible Play control is manual fallback evidence, not autoplay success. Keep the experiment isolated until real device proof; the normal gallery is unchanged. For testing, inspect the current 24-record catalog using the same one-frame lifecycle, without attempting to bypass held or unavailable media.

## Direct-feed trial retired — wall first (31 December 2026)

The physical iPhone owner reported that the autoplay permission experiment does not start the videos. The subsequent direct-feed trial was rejected by the owner: opening Gallery must always show the normal wall, not the player. The legacy `fm-gallery-feed=1` query now opens the same wall and no iframe is installed before a card tap. After a tap, the selected eligible official iframe is requested eagerly, with the original provider Play control intact. Keep the native-first order, all existing thumbnails and real vertical scroll track; one active iframe only, no hidden pre-rendered video frames, no simulated or covered controls. Back restores the wall without automatically reopening. Consent revocation, reduced motion and Data Saver retain the prior safe behavior. Preview-only items have no Play claim.

The site cannot dispatch a trusted tap into the cross-origin Instagram iframe, and no supported provider Play command or independent styling of its internal controls has been established. Permission delegation is not a Play command. Parent fullscreen is not video-only fullscreen. Native playback requires an authorized current source; do not promote discovery-only data or report synthetic tests as physical iPhone playback.


## Compact cinema sizing trial

Opt-in only: `fm-gallery-compact=1` enlarges the logical provider iframe viewport (at most 658 CSS px wide), then uniformly scales the complete frame to the existing host, with a 75 percent minimum scale. It preserves provider attribution, actual controls, existing safe-area gutters and true wall-first navigation. No provider DOM modification, control overlay or synthetic tap. The width/height are recomputed by a lifecycle-scoped ResizeObserver (resize fallback), and the observer is removed as soon as the active slide is released. `fm-gallery-compact=qa` (scaled) and `fm-gallery-compact=control` (unscaled) constrain the same host to 378×660 CSS px for desktop visual comparison. Default public behavior is unchanged. This tests relative chrome sizing, not automatic playback or physical iPhone behavior; do not promote before visual and touch validation.


## Maximum video focus trial

Opt-in `fm-gallery-max=1` (desktop equal mobile box QA: `fm-gallery-max=qa`). Gallery remains wall first. For the nine portrait embeds whose visible provider author, 4:5 media box, 54 px header and cover aspect were measured in the public browser on 31 Dec 2026, size the intact official iframe in a 658×1200 logical viewport and uniformly zoom/pan it to fill the available stage with the central 9:16 image. The user can restore the whole Instagram embed instantly using the Full player button; the same iframe is retained and author/Instagram attribution is always visible outside it. This is a reversible viewport enlargement, not native fullscreen, playback activation or control injection. Square/4:5/unknown or ineligible items remain in fit mode. The original cover dimensions are an approximation of the playing media; if the provider layout changes, restore the full player. Never infer geometry from a private stream or download. No thumbnail or playback eligibility changes. Keep the stable default untouched until physical iPhone validation.


## One direct Play gesture — experimental feasibility panel

Opt-in only: `fm-gallery-max=1&fm-gallery-direct-tap=1` on the All gallery.
The normal wall and all stored covers stay untouched; a clearly labelled, separate
single-Reel test tile above the wall is the one deliberate difference in this
isolated route. It selects the first currently approved portrait layout, starts only
with external-media consent and when visible, and uses the exact same public embed
as MAX CINEMA. Instagram's visible real Play receives the gesture, not a parent
overlay or a generated click. The parent can observe only whether the frame itself
has acquired focus, not whether Play was clicked or media is playing. After a
700 ms focus delay, the same iframe is enlarged using the existing cinema geometry
without replacing it or changing its URL. Manual Maximise and Full player remain
available; Back closes/unloads the experiment. No hidden or multiple concurrent
frames; opening any ordinary gallery tile stops the experiment first. Reduced motion,
Data Saver, revoked consent, hidden document and leaving the gallery suppress/unload
the preview. Browser/OS focus behavior is variable and iPhone may not signal focus;
do not promote the experiment without actual physical-device one-tap evidence.
No new stream, no automatic Play command, and no catalog or thumbnail changes.

## Integrated One Tap — staged rollout

After the owner confirmed the separate Direct Play panel on a physical iPhone,
the opt-in route `fm-gallery-max=1&fm-gallery-one-tap=1` extends the same genuine
provider interaction to eligible gallery tiles. Gallery still opens as a wall,
with the original order, records and covers; only a visible eligible card's
surface temporarily becomes the official iframe. At most six nearby visible
frames can exist, with consent and no reduced-motion/Data Saver restriction;
all other cards remain normal previews. The frame focus signal is not proof of
Play, and the same connected frame is enlarged after a 700 ms delay without
changing its source or parent. A manual expand control is available if focus
does not transfer; only the real provider control starts audio/video. The
existing scrolling player takes over when the user advances to the next slide.
The previous MAX CINEMA and single-tile test routes are unchanged. No source
acquisition, video download, additional thumbnail or audio manipulation. The
new integrated route requires fresh physical iPhone validation before it can
replace the stable default. The prior owner's iPhone confirmation applies to
the feasibility panel only.

## One Tap + Swipe — owner iPhone confirmation and follow-up (1 January 2027)

The owner confirmed the integrated One Tap3 gallery on a physical iPhone:
tapping the real visible Play opens the video and playback starts. Their
screenshot identified the mixed square/4:5 provider chrome and they reported
that vertical navigation inside the playing iframe was still missing.

Opt-in `fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=1` keeps the
exact original iframe and source. After provider-frame focus, change only
pointer hit-testing on the playing surface, allowing the entire video area
to deliver normal touch/wheel input to the existing native scroll-snap
stage. No simulated click, playback command, reparenting, or gesture-based
fake carousel. Controls and Full player restore genuine provider interaction
without a reload. A newly mounted ordinary iframe exposes its actual Play
in the center and parent-native swipe gutters at its edges until the focus
signal; the same reversible Controls/Swipe button always remains available.
A manual expand without detected Play remains interactive first. Preview-only
cards remain preview-only; leaving the active slide releases its frame.

Measure the three nonportrait embed media boxes in the existing 320px
logical iframe: BoinxXVnZGK and CGasTqbFKQq square, CHNIjSajbwK 4:5, all
with observed 305px content width and 54px header. Crop the live tile to
the observed media area, not the header/footer; keep the original static
cover in place underneath the live surface. The registered portrait
layouts and expanded fit geometry remain unchanged. Future unmeasured
embeds preserve their static thumbnail and manual in-site player until
geometry is verified. No thumbnail asset or catalog changes, no video download.
Preserve the previous user-confirmed One Tap3 URL (without swipe flag)
as a rollback. A new physical iPhone test is still required for the
full-area swipe mode and the corrected tile geometry.

### One Tap + Touch plane (swipe=2)

Owner iPhone report for swipe=1: video opens and plays, but touch swipe does
not advance. Preserve swipe=1 and One Tap3 for rollback. New opt-in
`fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=2` uses an explicit
same-document transparent touch plane ABOVE the official iframe after a real
provider tap. Before playback, peripheral rails leave the genuine center
Play exposed; Controls restores the entire official iframe. Non-passive
touch handlers update the actual stage scrollTop continuously, temporarily
disable CSS snap, keep the current iframe mounted during the gesture, and
land at the adjacent snap position on release. Cancellation restores the
initial position; no simulated Play, provider stream acquisition, thumbnail
changes, new paid services, or media downloads. Desktop mouse drag/wheel
also supported. Real iPhone touch validation remains an owner acceptance
gate; unit-event tests alone are not physical iPhone evidence.

### Motion 3 (swipe=3)

Owner iPhone confirmed Touch 2 swipe succeeds, but release feels abrupt and
the next Instagram video does not start. Keep Touch 2 and One Tap rollback
routes. Motion 3 adds cubic ease-out to the actual scroll offset (130–280 ms,
reduced motion respected); the first retained iframe moves via compositor
translation during the drag, rather than recalculating frame geometry on
every touch event. An adjacent eligible official Instagram document is
prewarmed only after player entry and external-media consent, with no
autoplay delegation, no simulated Play, no stream fetching, and a hard
limit of one adjacent frame. Its DOM host and src remain unchanged on
promotion. Ready portrait clips keep the genuine central Play target
exposed and reserve the rest for swiping. Native autoplay remains silent
and available only for exact authorised sources. The public original-Reel
native registry is empty: no evidence that third-party Instagram embeds
will autoplay after swipe; the real provider Play remains necessary.
No thumbnail, feed or media assets are changed. Owner iPhone re-test is
required for the new motion and the real Play experience.

### Next Tap (isolated opt-in, 1 January 2027)

Owner proposes separate controls at top and bottom: one real tap on the
previous/next Reel's Play must immediately select and enlarge the same
provider document. Keep Motion 3 exactly as before when the new query
parameter is absent. Add `fm-gallery-next-tap=1` to Motion 3 to enable
only this experiment. After explicit player entry and media consent,
display at most two compact, clearly labelled adjacent provider windows
with the actual visible Instagram Play target. Use only already-approved
embeds and independently measured portrait or square/4:5 geometry. No
hidden click layer or simulated input. The first genuine focus signal
selects the same iframe, leaving parent and src unchanged; no playback
claim based on focus alone. Keep real inertial swipe and the current
player across the gesture, and hide the adjacent controls during drag.
Preview-only or unmeasured items have honestly labelled native navigation
controls; native playback is still rights-vetted and silent. At most
three provider frames (active and two neighbors) in the player, no source,
cover, catalog or audio changes; no new services, no downloads. Back and
consent revocation remove the neighboring frames and listeners. Physical
iPhone validation is required for actual playback after real Play taps.
