---
description: Fix a Rugs Email problem, then let the checking team test it
---
Fix this problem: $ARGUMENTS

1. Make the smallest fix, following CLAUDE.md.
2. Before you finish, run the `rugs-tester` agent. Also run `rugs-security` if the change touches sign-in, mail access,
   server code, the database or HTML display, and `rugs-design` if the screen changes.
3. If any check fails, fix it and check once more. If it still fails, undo the change and say so.
4. End with a short result: what was fixed, and each checker's verdict.
