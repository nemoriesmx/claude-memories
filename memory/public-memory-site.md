---
name: public-memory-site
description: This memory folder is published publicly at nemoriesmx.github.io/claude-memories via ~/Desktop/claude-memories/publish.sh
metadata:
  type: reference
---

Repo https://github.com/nemoriesmx/claude-memories (public), web https://nemoriesmx.github.io/claude-memories/ (GitHub Pages).
Update: `PATH=~/.local/bin:$PATH ~/Desktop/claude-memories/publish.sh` (gh 2.107 in ~/.local/bin, logged in as nemoriesmx; no sudo on ictu).
Site = agent_office 3D room (index.html, OFFICE_STATIC=1 replays demo_events.jsonl in the browser on a loop) + memory panel + memories.html. build.py copies from agent_office/, strips originSessionId and IPs (-> ictu). Real events.jsonl is NOT published (holds IPs, ssh commands, prompts); user wants the 3D room shown, not the GitHub repo. Local live view: agent_office `/memories`.

**Why:** user (2026-12-13) asked for memories to be viewable by anyone.
**How to apply:** never write secrets, passwords, private IPs or personal emails into memories; re-run publish.sh after changing memories if the user wants the site current.
