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
- **Approval:** new videos are "Waiting for your OK" (Mission Control and Telegram get a note). Approve
  shows them on `/library`; "Take off website" and "Hide" remove them.

## From Telegram (Hermes skill 1.12.0)
- `list_drive_videos`: what's waiting, approved or hidden, with guide links.
- `check_drive_videos_now`: read the folder now.
- `approve_drive_video`: approve (only when Kalyan clearly says so), or `hide` / `unapprove` / `save`,
  with an optional new title and summary.
- `set_drive_folder`: use a different folder.

## Public pages
- `/library`: all approved videos, newest first.
- `/library/<slug>`: the player, the description, the guide shown on the page, and a download button.
- `/library/<slug>/guide` (`?download=1` to download) and `/library/<slug>/thumb`. Unapproved items
  only open for the signed-in creator.

Code: `apps/web/src/lib/drive-videos.ts`, `lib/actions/drive-videos.ts`, `app/(app)/videos/drive`,
`app/library`. Table `drive_videos`, plus `site_settings.drive_folder_id` / `drive_checked_at`
(migration 0025).
