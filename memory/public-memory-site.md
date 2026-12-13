---
name: public-memory-site
description: This memory folder is published publicly at nemoriesmx.github.io/claude-memories via ~/Desktop/claude-memories/publish.sh
metadata:
  type: reference
---

Repo https://github.com/nemoriesmx/claude-memories (public), web https://nemoriesmx.github.io/claude-memories/ (GitHub Pages).
Update: `PATH=~/.local/bin:$PATH ~/Desktop/claude-memories/publish.sh` (gh 2.107 in ~/.local/bin, logged in as nemoriesmx; no sudo on ictu).
build.py strips originSessionId only. Local live view: agent_office `/memories`.

**Why:** user (2026-12-13) asked for memories to be viewable by anyone.
**How to apply:** never write secrets, passwords, private IPs or personal emails into memories; re-run publish.sh after changing memories if the user wants the site current.
