# Motion reference catalog

[MyDrive/Mograph References](https://drive.google.com/drive/folders/1O4sq419eUWPALACvdZPVSfgb4FHHgtSZ) · Google Drive connector snapshot, 2026-12-20 UTC

The [manifest](references/mograph-manifest.jsonl) contains **660 distinct Drive IDs**. The folder contains 374 MP4s, 156 Markdown files, 115 JSON sidecars, 14 subfolders and one contact-sheet ZIP. The root itself is excluded. The inventory counts every version and placement. The root was created and last modified at `2026-12-19T04:09:04.762Z`.

Search by filename or Drive ID with `rg -F 'kinetic-typography' references/mograph-manifest.jsonl`. Use the ID to join records. Four paths in folders 07 and 08 account for 48 different files named `manifest.json` or `notes-round2.md`. A path-only import would lose 44 entries.

## Search by technique

Start with the [second brain](skills/open-mograph/references/second-brain/README.md) for intent triggers, pacing, type and camera choices. The 14 clip shards cover all 374 video placements. Each cue links to an internal Markdown note by Drive ID and line. A sidecar supplies a reported length for 281 placements. The other 93 have no JSON duration here.

## Coverage

The connector returned 23 pages across the root and all 14 child folders. Each cell in the second column lists actual page lengths in order, with a request limit of 50. All terminal responses lacked a continuation token. No listing was truncated or skipped. The root page includes the folders and ZIP.

| Folder | Page lengths | MP4 | Markdown | JSON |
| --- | --- | ---: | ---: | ---: |
| Root | 18 | 0 | 3 | 0 |
| 01-os-app-ui | 28 | 25 | 3 | 0 |
| 02-kinetic-typography | 50 + 50 + 7 | 59 | 25 | 23 |
| 03-3d-product-commercial | 50 + 50 + 4 | 57 | 24 | 23 |
| 04-swiss-grid | 13 | 10 | 2 | 1 |
| 05-data-viz | 12 | 9 | 2 | 1 |
| 06-saas-repo-launch | 50 + 50 + 4 | 57 | 24 | 23 |
| 07-vertical-shorts-reels | 50 + 6 | 27 | 19 | 10 |
| 08-editorial-collage-halation | 50 + 3 | 27 | 16 | 10 |
| 09-ae-lyric-ui-edit | 32 | 28 | 4 | 0 |
| 10-logo-animation | 29 | 17 | 7 | 5 |
| 11-loop-gif-mograph | 26 | 16 | 6 | 4 |
| 12-anime-amv-edit | 28 | 16 | 7 | 5 |
| 13-sports-broadcast-package | 26 | 14 | 7 | 5 |
| 14-explainer-isometric | 24 | 12 | 7 | 5 |
| **Total** | **660** | **374** | **156** | **115** |

## Evidence and rights

- Each [schema](references/mograph-manifest.schema.json) row preserves the connector ID, parent listing, name, reconstructed path, MIME type, UTC creation/modification times and byte count. Folders have a null size. Rows sort by path, then ID.
- Equal byte counts only identify candidates. For the eight candidates, Drive supplied four matching SHA-256 pairs. This leaves **370 distinct video byte sequences** on the available evidence. Re-encodes or related edits may still depict the same work.
- Video and ZIP contents were excluded. A Drive listing establishes file metadata. Internal notes reflect their authors' observations. Cite note IDs for those claims, mark further inferences `[unverified-meta]` and never infer frame timing, license or visual quality from a filename. The [earlier contact-sheet study](research/README.md) counts sheets separately.
- Drive access and asset rights remain with the respective owners. Do not embed reference assets without permission. Keep raw responses, private note bodies, access links, credentials and pagination tokens outside Git.

## Validate or refresh

After `npm ci`, run `npm run validate:manifest` and `npm run test:references`. The validator checks every line against the schema and verifies parent paths, ID uniqueness, MIME/size constraints, duplicate candidate checksums and per-folder totals against [recorded page lengths](references/mograph-coverage.json). An additional JSONL path after `--` checks a candidate against the same coverage.

1. Use Google Drive `get_file_metadata` for root `1O4sq419eUWPALACvdZPVSfgb4FHHgtSZ`. Save `root.json` in a private checkpoint directory. Use `list_folder_page` with the returned URL and `page_size=50`. Follow each opaque continuation with the same folder, then recurse through every returned folder.
2. Save each completed page atomically as `page-<folder-id>-<sequence>.json` with `folder` (ID), one-based `page`, boolean `more` and `files`. Retain only `id`, `title`, `mime_type`, `size`, `created_time` and `modified_time` per item. Resume an interrupted folder by replaying its listing if its cursor is lost. Start each snapshot in a fresh directory.
3. For videos sharing a byte count, request metadata only and save `hash-<id>.json` with `id`, `size`, `modified_time` and `sha256_checksum`. The converter rejects stale hashes, missing pages and unknown MIME types. Review new file types before extending the schema.
4. Run `node research/mograph/snapshot.mjs /path/to/checkpoints`, validate and compare totals to the folder listings. Refresh this table and dependent indexes together. The converter requires no mount, network credentials or media.
