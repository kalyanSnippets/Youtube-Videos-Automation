# Drive videos and the Video library

Kalyan drops finished videos and their setup guides into one Google Drive folder. The site picks
them up, waits for his OK, then shows them on the public **Video library** (`/library`).

## How it works
- **Folder:** set on Videos → 🎬 Drive videos (`/videos/drive`). It defaults to his first folder. The
  folder must be shared as "Anyone with the link: Viewer"; it's read without a Google sign-in through
  Drive's public folder view (`embeddedfolderview`).
- **When:** every 12 hours, from the minute tick (`/api/comment-bot/run` → `maybeScanDrive`). "Check
  Drive now" runs it at once. A failed check waits for the next 12-hour slot.
- **Pairing by name:** a video (`.mp4 .mov .m4v .webm .mkv .avi`) and a guide (`.pdf .docx .md .txt`)
  with the same name once `_v2` / `final`, `_setup_guide` / `_guide` and the extension are removed
  (`R34_Rattle_v2.mp4` + `R34_Rattle_setup_guide.pdf`). If no name matches, the same episode code
  (`R34`) is used.
- **Title and description** come from the guide's first page (its big title and the first sentence),
  else from the file name. Both can be edited before approving.
- **Stored:** the guide file is copied into the database (`drive_videos.guide_data`), so it downloads
  even if the Drive file changes. The video is not copied: it plays through Drive's player
  (`/file/d/<id>/preview`). Whether it's tall (Reel) or wide is read from Drive's thumbnail.
- **ZIP of files:** a `.zip` next to the reel (same name, e.g. `R34_Rattle_files.zip`, or the only zip in a
  reel's subfolder) is copied to the server (`MEDIA_DIR/downloads/drive/<id>.zip`, up to 100 MB; Drive's
  usercontent link with `confirm=t` skips the virus-scan page). The library page gets "Download all files
  (ZIP)" (`/library/<slug>/zip`). A replaced zip is copied again on the next check.
- **Approval:** new videos are "Waiting for your OK" (Mission Control and Telegram get a note). Approve
  shows them on `/library`; "Take off website" and "Hide" remove them.

## Reel folders with an upload package (drafts)
The folder can also hold one subfolder per reel, e.g. `R34 · Rattle` with `R34_Rattle_v2.mp4`,
`R34_Rattle_setup_guide.pdf` and the Google Doc `R34_Rattle_upload_package`. On each check the site:
1. Pairs the reel, guide and doc (by name, or the only doc in a folder with one video).
2. Makes an Upload Package in drafts mode from the doc: the title marked "use this one", the description
   (guide link swapped for the library page), tags, hashtags, Instagram caption and cover text. Hermes scores
   each part and rewrites only parts under 90.
3. Makes the thumbnails and covers and sends them to Telegram, numbered. Nothing is uploaded yet.
4. When Kalyan OKs the pictures ("thumbnail 2 and cover 1 are good"), it saves the video to YouTube as a
   **Private draft** with everything filled in, turns on the comment bot for the doc's keyword (the DM links the
   video's library page with the guide) and approves the library entry.
5. Instagram has no drafts for apps: the Reel waits for "Post to Instagram" on the package page (or
   `post_upload_package_to_instagram` from Telegram). The video file is kept on the server until then.

## From Telegram (Hermes skill 1.14.0)
- `list_drive_videos`: what's waiting, approved or hidden, with guide links.
- `check_drive_videos_now`: read the folder now.
- `approve_drive_video`: approve (only when Kalyan clearly says so), or `hide` / `unapprove` / `save`,
  with an optional new title and summary.
- `set_drive_folder`: use a different folder.
- Drafts packages: `get_upload_package` (pictures listed by number), `approve_upload_package_pictures`,
  `redo_upload_package_part` (thumbnails: new pictures are sent again), `post_upload_package_to_instagram`.

## Public pages
- `/library`: all approved videos, newest first.
- `/library/<slug>`: the player, the description, the guide shown on the page, and a download button.
- `/library/<slug>/guide` (`?download=1` to download) and `/library/<slug>/thumb`. Unapproved items
  only open for the signed-in creator.

Code: `apps/web/src/lib/drive-videos.ts`, `lib/actions/drive-videos.ts`, `app/(app)/videos/drive`,
`app/library`. Table `drive_videos`, plus `site_settings.drive_folder_id` / `drive_checked_at`
(migration 0025). Drafts packages: `video_packages.publish_mode` / `source_doc` / `drive_video_id` and
`drive_videos.package_file_id` / `package_file_name` / `video_package_id` (migration 0026).
