#!/bin/bash
# Copies the raw, unedited agent logs into agent-logs/ for the submission.
# Run it last, after the final Claude Code session has ended, so that session is complete.
#
#   bash scripts/collect-agent-logs.sh
#
# Files are copied byte for byte (cp -p); SHA256SUMS lets anyone check they match the originals.
# INDEX.md is generated: it says which session is which. Nothing inside the logs is changed.
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
src="$HOME/.claude/projects/$(echo "$repo" | sed 's#[/.]#-#g')"
dest="$repo/agent-logs"

[ -d "$src" ] || { echo "No Claude Code logs at $src" >&2; exit 1; }
rm -rf "$dest"
mkdir -p "$dest/sessions" "$dest/sandcastle-gate-logs" "$dest/pull-requests"

# 1. Claude Code sessions: the interactive ones (planning, review, UI grilling) and every
#    sandcastle-pro Implementer, Review Session and Pull Request body writer.
cp -p "$src"/*.jsonl "$dest/sessions/"
for dir in "$src"/*/; do
  name="$(basename "$dir")"
  [ "$name" = memory ] && continue
  [ -d "$dir/subagents" ] && mkdir -p "$dest/sessions/$name" && cp -Rp "$dir/subagents" "$dest/sessions/$name/"
done

# 2. sandcastle-pro Gate logs (git-ignored in the repo, so copied here).
cp -p "$repo"/.sandcastle/logs/* "$dest/sandcastle-gate-logs/" 2>/dev/null || true

# 3. Every Pull Request with its body and comments, as GitHub has it.
for n in $(gh pr list --state all --limit 100 --json number -q '.[].number'); do
  gh pr view "$n" --json number,title,url,state,baseRefName,headRefName,createdAt,mergedAt,body,comments \
    > "$dest/pull-requests/pr-$(printf %02d "$n").json"
done

# 4. Checksums of the copied session files, to show they are unedited.
(cd "$dest" && find sessions sandcastle-gate-logs -type f | sort | xargs shasum -a 256) > "$dest/SHA256SUMS"

# 5. The index.
python3 - "$dest" <<'EOF'
import json, os, re, sys
dest = sys.argv[1]
known = {
    "84fb8336": "Interactive: repo setup (skills, issue tracker, labels)",
    "0a68e5c6": "Interactive: grilling the brief, Spec and Issues, then reviewing every Run, PR and the UI",
    "78e128b6": "Interactive: UI grilling session, three prototype variants, Issues 08 and 09",
    "d01cbc3a": "Interactive: retro of Issues 01–09 and their agent sessions (retro-findings.md)",
    "fdfca396": "Interactive: revision after the Discovered Reviewer's feedback: grilling, Spec, Issues 10 and 11, Issue 11 checks and fixes",
}
rows = []
for f in sorted(os.listdir(os.path.join(dest, "sessions"))):
    if not f.endswith(".jsonl"):
        continue
    path = os.path.join(dest, "sessions", f)
    start, first = "", ""
    with open(path) as fh:
        for line in fh:
            try:
                o = json.loads(line)
            except ValueError:
                continue
            start = start or o.get("timestamp", "")
            if not first and o.get("type") == "user":
                c = o.get("message", {}).get("content")
                if isinstance(c, list):
                    c = " ".join(x.get("text", "") for x in c if isinstance(x, dict))
                if c and not c.startswith("<"):
                    first = c
    sid = f[:8]
    issue = re.search(r"^# (\d\d: .*)$", first, re.M)
    issue = issue.group(1) if issue else ""
    if sid in known:
        kind = known[sid]
    elif "You are the Implementer" in first:
        kind = f"sandcastle-pro Implementer, Issue {issue}"
    elif "You are the Review Session" in first:
        kind = f"sandcastle-pro Review Session, Issue {issue}"
    elif "You write the body of the Pull Request" in first:
        kind = f"sandcastle-pro Pull Request body writer, Issue {issue}"
    else:
        kind = "Interactive: " + first[:80].replace("\n", " ").replace("|", "/")
    sub = " (+ subagents)" if os.path.isdir(os.path.join(dest, "sessions", f[:-6], "subagents")) else ""
    rows.append((start[:16].replace("T", " "), f, kind + sub, os.path.getsize(path) // 1024))
rows.sort()
with open(os.path.join(dest, "INDEX.md"), "w") as out:
    out.write("# Agent logs\n\n")
    out.write("Raw, unedited Claude Code transcripts (JSON Lines, one event per line), copied byte for byte from `~/.claude/projects/`. ")
    out.write("`SHA256SUMS` lists their checksums: run `shasum -a 256 -c SHA256SUMS` in this folder to check them. Times are UTC.\n\n")
    out.write("- `sessions/`: every session in this repo, in the table below. Subagent transcripts are in `sessions/<session id>/subagents/`.\n")
    out.write("- `sandcastle-gate-logs/`: the Gate's output (typecheck, tests, build) for each Run that reached it.\n")
    out.write("- `pull-requests/`: each Pull Request's title, body and comments as GitHub has them.\n\n")
    out.write("| Started (UTC) | File | What it is | KB |\n|---|---|---|---|\n")
    for start, f, kind, kb in rows:
        out.write(f"| {start} | `sessions/{f}` | {kind} | {kb:,} |\n")
EOF

echo "Copied to $dest:"
echo "  $(ls "$dest/sessions"/*.jsonl | wc -l | tr -d ' ') sessions, $(ls "$dest/sandcastle-gate-logs" | wc -l | tr -d ' ') Gate logs, $(ls "$dest/pull-requests" | wc -l | tr -d ' ') Pull Requests"
du -sh "$dest"
