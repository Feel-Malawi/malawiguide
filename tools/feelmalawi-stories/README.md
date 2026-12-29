# Feel Malawi — Saved Collections Media Gallery

Canonical source: @feelmalawi's official Meta Saved Collections JSON export to its private Drive.
The daily export is configured in Meta. The first real batch on 29 December 2026 contains 4 named collections, 5 unique canonical Reel links and 6 category memberships. Each candidate appeared in both the nested collections and Saved posts files. Saved Collections, not Highlight video or archive files, supply the original permalinks. The public feed contains only canonical links, category slugs and optional explicitly reviewed contextual route identifiers. No caption, account export, thumbnail, video file, CDN URL or token is published.

The adapter uses the existing native Instagram embed implementation in the SPA, not a new player. After external-media consent, the visible card may be mounted automatically. Instagram and the browser decide whether playback is available, and may require a tap. A link_only record does not mount an embed, and keeps its original source link; the mode persists across incremental imports. An unavailable or restricted post stays linked to its original; no bypass of privacy, embedding restrictions or access controls. No ability to guarantee autoplay audio/video. Standalone thematic pages link to the filtered gallery because they do not have the SPA's consent/player functions. Reduced motion, data saver, document visibility and consent are respected. Existing photos and design are kept. Cape Maclear/combined area remains held.

## Batch workflow

- Use the existing authorized, read-only Drive connection; only allowlisted metadata JSON from a verified Feel Malawi export folder is read. No ZIP/media downloads.
- In an authorized runtime with a scoped Drive credential, run `python3 tools/feelmalawi-stories/read_drive.py --folder-id VERIFIED_FOLDER_ID --output /private/report.json`. Credentials are never committed. The ChatGPT connector credential is not transferable to GitHub.
- Run `python3 tools/feelmalawi-stories/project_feed.py --confirmed-saved --report /private/report.json --previous assets/feelmalawi-stories/feed.json --output /private/feed-candidate.json`.
- Check changed items/categorization and any suppression list; unknown/unmapped schema is not automatically released. Incremental export absence does not delete existing entries. Cross-check source availability, and do not claim independent embed eligibility merely from the metadata. Native Instagram enforces availability. Use explicit review for exact contextual entity routes; do not infer species, hotels, location or date. Unavailable items can be suppressed persistently in the public projection.
- Publish only the validated sanitized feed through the existing GitHub Pages project release flow. No additional DB, scheduler or paid service. No unattended Drive runtime is currently confirmed: the daily export itself does not update the webpage.
- Keep the raw report private and dispose of transient downloaded metadata. No changes to Timing OS HOLD, noindex, HERO/UI locks or social publishing.

Tests: `python3 -m unittest discover -s tools/feelmalawi-stories -p 'test_*.py'` and `node --test tests/feelmalawi-stories/*.cjs`. DOM tests simulate lifecycle; they do not establish native media playback or physical iPhone QA.

Live initial verification: 4 of the 5 providers returned native post interfaces; one returned an Instagram unavailable message and was set to link_only. Native playback remains controlled by Instagram and may require tap. No independent copyright clearance or physical iPhone test is asserted.
