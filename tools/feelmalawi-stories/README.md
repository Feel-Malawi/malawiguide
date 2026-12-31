# Feel Malawi — Saved Collections Media Gallery

## V12 catalog release · 31 December 2026

Canonical source: official Meta Saved Collections daily JSON export to the private brand Drive. The initial 29 December export held five unique videos. The 31 December authenticated Saved-grid reconciliation verified 24 unique videos, including 19 additions, nine named collections and three non-video items excluded. The public gallery preserves the five initial records and covers; exact shortcode deduplication retains multiple memberships. One uncollected video was assigned Senga Bay based on its explicit Salima caption. Content not verified as Malawi-specific remains gallery-only. Cape Maclear/combined area remains held.

Production catalog commit: 4bc81003f668dd521472f9b8c7ee576fee088310. Local QA: 78 Node and 47 Python tests passed. No video files downloaded.

## Daily workflow

- Existing brand-only task checks the latest official Saved export at 08:15 Europe/Rome. No additional paid service. Verify Gmail, source identity, actual free quotas and current repository before writing. The first unattended production run is not yet demonstrated.
- Read only saved_posts.json and saved_collections.json from the same verified export via the existing authorized Drive connection; no ZIP, other personal data or media. Keep raw metadata private.
- Use probe_meta_export.py and project_feed.py --confirmed-saved with current taxonomy and previous feed. Exact memberships only; preserve existing source URLs, titles, gallery-only flags and suppression. New explicit Reel links are link-only/gallery-only. Ambiguous /p/ entries need verified video type; retain previously verified IDs. Do not infer location, author or rights. No auto-deletion.
- resolve_previews.py can renew exact provider public share-cover metadata across the catalog, with bounded requests, signed expiry and source match. Preserve valid covers. Do not copy image/video assets, expose private tokens, bypass restrictions or fabricate frames.
- Validate delta and publish atomically through existing GitHub Pages with current branch lease, then perform live readback and Gmail check. Record actual outcomes in the existing HQ ledger.

## Conditional player

The default gallery V12 renders one authorized current native stream at a time; it uses the full-viewport scroll player, muted autoplay/playsinline and a same-origin playback manifest refreshed every 60 seconds while open. Missing, invalid, expired or failing streams remain preview-only; no Instagram iframe in the default gallery. Stream URLs require exact-ID official authorization, verified video/audio rights and original-device QA; a URL returned by an API is not proof of playback. The existing limited Make metadata monitor is not a full stream-source guarantee. At release, no original stream has passed these gates. Do not download video or regenerate thumbnails.

Test: python3 -m unittest discover -s tools/feelmalawi-stories -p "test_*.py"; python3 -m unittest discover -s tests/feelmalawi-stories -p "test*.py"; node --test tests/feelmalawi-stories/*.cjs. Local tests are not physical iPhone evidence. Maintain existing photos, route locks, noindex and HOLD.


### Production readback

Pages run 52870123930 succeeded: 24 catalog entries, 23 covers rendered on public Chrome; one TRIBAL cover link was incomplete and has been replaced from the exact visible Saved-grid source (5cb31c2). Gallery asset revision b5dad6f refreshes cached widget. Physical iPhone and native original streams remain unverified. The corrective deployment and live cover readback must be checked separately.
