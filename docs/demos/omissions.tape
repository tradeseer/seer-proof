Output docs/demos/omissions.gif
Set Rows 14
Set LoopOffset 86%
Source docs/demos/terminal.tape
Type "node research/omissions.mjs --omit 3"
Sleep 250ms
Enter
Wait+Screen /ROW_COUNT/
Sleep 2200ms
Type "node research/omissions.mjs --summary"
Sleep 250ms
Enter
Wait+Screen /Accepted after deletion/
Sleep 4s
