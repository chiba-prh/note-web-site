' bookmarks.html "Run now" button -> starts the daily 12:00 task immediately.
' Called by the note-web-site-run: link (registered by tools/register-run-button.ps1).
' The link's own text is ignored: this only ever starts the one fixed task.
CreateObject("WScript.Shell").Run "schtasks.exe /run /tn ""note-web-site-publish""", 0, False
