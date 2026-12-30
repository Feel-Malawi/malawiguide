# Gallery V12 — gated pilot candidate (2026-12-30)

Route after deployment: `?fm-gallery=v12#/gallery`. The current five pilot post IDs are the only eligible V12 catalog items; imported categories do not enlarge the scope. Default gallery, V11, V10, homepage, editorial, and published data remain unchanged.

## Source contract
Native streams continue to use the existing exact-source authorized registry. Optional fields: `poster_kind: "first_frame"`, `poster_rights_status: "verified"`, `poster_url`, optional `poster_expires_at` (ISO timestamp). For a source with explicit frame-capture rights and anonymous CORS, `first_frame_capture: "authorized_cors"` permits capture from the active video at its initial decoded frame in memory. It does not fetch another video, write media to disk, upload a poster, or persist the frame. Without exact authorization, this is disabled. Share covers are identified as provider_share_cover, not first frames. Expired or failed poster URLs are not presented as verified covers. No source URLs are inferred.

## Verification
- 23/23 existing and extended mock-DOM Node tests passed locally. A silent synthetic browser fixture was generated for QA but WebKit and Chromium binaries are missing from the executor; no browser test passed in this session.
- Five existing original share-cover URLs returned HTTP 200 image/jpeg to HEAD requests on 2026-12-30. All expire 2027-01-03.
- Existing native playback registry has zero registered original streams; none of the five first frames has been verified. No original video or audio was downloaded, archived or fetched by this session.
- Provider embeds remain provider-controlled and manually activated; link-only post has no embedded playback. No guaranteed original autoplay.
- Live V11 script and noindex were independently read back. Physical iPhone 16 Pro test is outstanding.
- Release gate: exact authorized sources for all five; first-frame validation; actual production playback on physical iPhone; existing noindex and UI locks; P0 budget and HQ reconciliation. Do not extend or mark DONE.
