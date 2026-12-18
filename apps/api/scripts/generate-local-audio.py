"""Generate the approved Fluency Activator curriculum audio with edge-tts."""
import asyncio
from collections import Counter
import hashlib
import json
from pathlib import Path
import random
import subprocess
import tempfile

import edge_tts

PROJECT = Path(__file__).resolve().parents[3]
ROOT = PROJECT / ".local-audio"
MANIFEST = ROOT / "manifest.json"
SOURCE = """
import { buildInitialFourBoxCurriculum as build } from './curriculum/initial-four-boxes.mjs';
import { audioTextForRole as text } from './apps/api/lib/audio-role.mjs';
const exercises = build().combinations.flatMap(entry => entry.exercises);
console.log(JSON.stringify(exercises.flatMap(exercise => {
  const roles = ['PRIMARY', 'QUESTION'];
  if (text(exercise, 'QUESTION') !== text(exercise, 'COMBINED_QUESTION')) roles.push('COMBINED_QUESTION');
  return roles.map(role => ({ exerciseCode: exercise.code, role, text: text(exercise, role),
    voice: role === 'PRIMARY' ? 'en-US-BrianNeural' : 'ml-IN-SobhanaNeural' }));
})));
"""


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


async def synthesize(sample, raw):
    for attempt in range(4):
        await asyncio.sleep(random.uniform(0.5, 1) + (2 ** attempt if attempt else 0))
        try:
            await edge_tts.Communicate(
                sample["text"], sample["voice"], connect_timeout=15, receive_timeout=30
            ).save(str(raw))
            return
        except Exception as error:
            print(f'{sample["exerciseCode"]} {sample["role"]} attempt {attempt + 1}: {error}', flush=True)
            if attempt == 3:
                raise


def normalize(raw, output):
    subprocess.run([
        "ffmpeg", "-y", "-nostdin", "-v", "error", "-xerror", "-i", str(raw),
        "-af", "loudnorm=I=-18:TP=-2:LRA=7", "-ar", "24000", "-ac", "1",
        "-codec:a", "libmp3lame", "-q:a", "4", str(output),
    ], check=True)
    duration = float(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(output),
    ]))
    if duration <= 0:
        raise ValueError("Empty audio")
    return duration


async def main():
    rows = json.loads(subprocess.check_output(
        ["node", "--input-type=module"], input=SOURCE.encode(), cwd=PROJECT,
    ))
    counts = Counter(row["role"] for row in rows)
    if counts != {"PRIMARY": 490, "QUESTION": 490, "COMBINED_QUESTION": 6}:
        raise ValueError(f"Unexpected exercise-role counts: {counts}")
    if len({(row["exerciseCode"], row["role"]) for row in rows}) != len(rows):
        raise ValueError("Duplicate exercise-role mappings")
    voices = {item["ShortName"] for item in await edge_tts.list_voices()}
    if missing := {row["voice"] for row in rows} - voices:
        raise ValueError(f"Unavailable Edge TTS voices: {missing}")

    (ROOT / "clips").mkdir(parents=True, exist_ok=True)
    prior = json.loads(MANIFEST.read_text(encoding="utf-8")) if MANIFEST.exists() else []
    previous = {row["file"]: row for row in prior if row.get("status") == "done"}
    groups = {}
    for row in rows:
        identity = json.dumps([row["role"], row["text"], row["voice"]], ensure_ascii=False)
        key = hashlib.sha256(identity.encode()).hexdigest()
        row.update(file=f"clips/{key}.mp3", sha256=None, status="pending")
        groups.setdefault(row["file"], []).append(row)

    with tempfile.TemporaryDirectory(dir=ROOT) as temporary:
        staging = Path(temporary)

        def save():
            draft = staging / "manifest.json"
            draft.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            draft.replace(MANIFEST)

        for name, linked in groups.items():
            old = previous.get(name)
            path = ROOT / name
            if old and path.is_file() and digest(path) == old["sha256"]:
                for row in linked:
                    row.update(status="done", sha256=old["sha256"], durationSeconds=old["durationSeconds"])
        save()
        print(f'{len(groups)} unique clips; {sum(row["status"] == "done" for row in rows)} mappings already done', flush=True)

        for index, (name, linked) in enumerate(groups.items(), 1):
            sample = linked[0]
            if sample["status"] == "done":
                continue
            raw = staging / "raw.mp3"
            output = staging / "normalized.mp3"
            try:
                await synthesize(sample, raw)
                duration = normalize(raw, output)
                checksum = digest(output)
                output.replace(ROOT / name)
                for row in linked:
                    row.update(status="done", sha256=checksum, durationSeconds=duration)
            except Exception as error:
                for row in linked:
                    row.update(status="failed", error=str(error))
                save()
                raise
            save()
            if index == 1 or index % 10 == 0 or index == len(groups):
                print(f"{index}/{len(groups)} clips verified", flush=True)
    print(Counter(row["status"] for row in rows), flush=True)


if __name__ == "__main__":
    asyncio.run(main())
