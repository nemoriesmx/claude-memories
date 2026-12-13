---
name: shell-pkill-self-kill
description: "pkill -f / pgrep|kill with a pattern that also appears in the same bash command line kills the agent's own shell (exit 144)"
metadata:
  node_type: memory
  type: feedback
  modified: 2026-11-19T11:19:04.199Z
---

`pkill -f "scripts/train.py"` (or `kill $(pgrep -f ...)`) inside a Bash call whose command text also contains that
string (e.g. a heredoc editing scripts/train.py, or a later relaunch) matches the shell itself and kills it (exit 144),
silently dropping the rest of the command.

**Why:** happened three times on 2026-11-19 while restarting training runs.
**How to apply:** run the kill as its own Bash call with a split pattern, e.g. `kill $(pgrep -f "scripts/tr""ain.py")`,
then do edits / relaunch in a separate call.
