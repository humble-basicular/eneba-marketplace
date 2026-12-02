#!/usr/bin/env python3
"""Export the Claude Code session transcripts (lead agent + sub-agents) to Markdown.

Usage: python3 tools/export_ai_log.py <session.jsonl> <subagents_dir> > docs/AI_LOG.md

What is kept: every user prompt, every assistant reply, every tool call (name + input)
and tool result (truncated to keep the file readable).
What is removed: harness-injected <system-reminder> blocks (they carry the author's
private global instructions for unrelated projects), model thinking, secrets.
"""
import json
import re
import sys
from pathlib import Path

MAX_RESULT = 1800
MAX_INPUT = 2500

REDACTIONS = [
    (re.compile(r"postgres(ql)?://[^\s\"']+"), "postgres://<redacted>"),
    (re.compile(r"\b[A-Za-z0-9._%+-]+@gmail\.com\b"), "<author-email>"),
    (re.compile(r"Bearer [A-Za-z0-9._-]{20,}"), "Bearer <redacted>"),
    (re.compile(r"npg_[A-Za-z0-9]+"), "<redacted>"),
    (re.compile(r"\"token\":\"[0-9a-f]{32,}\""), "\"token\":\"<redacted>\""),
]
SYSTEM_BLOCK = re.compile(r"<system-reminder>.*?</system-reminder>", re.S)


def clean(text: str) -> str:
    text = SYSTEM_BLOCK.sub("", text)
    for pattern, repl in REDACTIONS:
        text = pattern.sub(repl, text)
    return text.strip()


def clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[:limit] + f"\n… [{len(text) - limit} more characters truncated]"


def content_items(message):
    content = message.get("content")
    if isinstance(content, str):
        return [{"type": "text", "text": content}]
    return content or []


def result_text(item) -> str:
    c = item.get("content")
    if isinstance(c, str):
        return c
    parts = []
    for p in c or []:
        if p.get("type") == "text":
            parts.append(p["text"])
        elif p.get("type") == "image":
            parts.append("[image]")
    return "\n".join(parts)


def render(path: Path, title: str, out):
    out.write(f"\n\n# {title}\n")
    for line in path.open():
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        if row.get("type") not in ("user", "assistant") or "message" not in row:
            continue
        msg = row["message"]
        ts = row.get("timestamp", "")[:19].replace("T", " ")
        for item in content_items(msg):
            kind = item.get("type")
            if kind == "text":
                text = clean(item["text"])
                if not text:
                    continue
                who = "User" if msg.get("role") == "user" else "Assistant"
                # Sub-agent "user" turns are the lead agent's brief, not the human.
                if who == "User" and title != "Lead agent session":
                    who = "Brief from lead agent"
                out.write(f"\n## {who} · {ts}\n\n{text}\n")
            elif kind == "image":
                out.write("\n*[image attached]*\n")
            elif kind == "tool_use":
                inp = clean(json.dumps(item.get("input", {}), ensure_ascii=False, indent=1))
                out.write(f"\n**Tool call · {item.get('name')}**\n\n```json\n{clip(inp, MAX_INPUT)}\n```\n")
            elif kind == "tool_result":
                res = clean(result_text(item))
                out.write(f"\n<details><summary>Tool result</summary>\n\n```\n{clip(res, MAX_RESULT)}\n```\n</details>\n")


def main():
    session = Path(sys.argv[1])
    sub_dir = Path(sys.argv[2])
    out = sys.stdout
    out.write("# AI conversation log\n\nFull transcript of the Claude Code sessions that built this project: "
              "the lead agent (talking to me) and the sub-agents it started. Tool outputs are truncated; "
              "harness system reminders (my private instructions for unrelated projects) and secrets are removed.\n")
    render(session, "Lead agent session", out)
    for meta in sorted(sub_dir.glob("agent-*.meta.json")):
        jsonl = meta.with_name(meta.name.replace(".meta.json", ".jsonl"))
        info = json.loads(meta.read_text())
        name = info.get("description") or info.get("agentType") or jsonl.stem
        render(jsonl, f"Sub-agent: {name}", out)


if __name__ == "__main__":
    main()
