# Quick Wins — heading/navigation checkpoint (2027-01-01)

Status: PARTIAL_VERIFIED; not a closure of batches 02–10 or all 212 pages.
- Static public sitemap audit: 19 URLs; no duplicate IDs, unresolved local anchors or missing noopener for target blank in the checks; Flora had H1→H3 jump.
- Flora source commit df97ed17907cc3a970343f29ee765c15c9031fc3: visually hidden H2 Highland habitats, preserving imagery/layout. Live desktop DOM confirmed H1→H2→H3 and noindex,nofollow.
- Shared index commit 8e36c4143cc3fae2a345b990f8f417a8959bf93f: scoped place/restaurant guide H2, aria-labelledby, contextual link names; 45 configured routes, not all browser tested. Live desktop Mvuu Camp DOM confirmed heading, labelled panel and both contextual links. Unit route guard checks passed; latest concurrent Gallery source preserved byte-for-byte outside targeted insertion. No Gallery player/widget file edited.
- Previous canonical QA: 52 routes × Chromium/WebKit iPhone emulation = 104 passes; 189/212 provisional >=8.5, 23 below threshold, 0 final certified. Prior QA does not certify this new release.
- Physical iPhone not tested. No new photos or rights claims. No paid services enabled. Remaining work: full current-release mobile/desktop route QA, remaining editorial/photo and other batch tasks. Retain HOLD/noindex.
