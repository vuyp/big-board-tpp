"""Bundle the optional two-file browser edition after building tools/companion."""
import hashlib
from pathlib import Path
import zipfile

dist = Path(__file__).resolve().parents[1] / "dist"
destination = dist / "big-board-offline.zip"
documents = ["Big Board - Guide.html", "Big Board - Interactive.html"]
with zipfile.ZipFile(destination, "w") as bundle:
    for name in documents:
        data = (dist / "offline" / name).read_bytes()
        if b"file:///" in data or b"localhost:" in data or b"<!--SOURCES-->" in data or b"/*LOGIC*/" in data:
            raise ValueError(f"Check local paths or unfilled templates in {name}")
        if name == documents[0] and b"Big%20Board%20-%20Interactive.html" not in data:
            raise ValueError("Guide is missing its link to the interactive board")
        entry = zipfile.ZipInfo("big-board-offline/" + name, (2026, 1, 1, 0, 0, 0))
        entry.external_attr = 0o100644 << 16
        entry.create_system = 3
        bundle.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
digest = hashlib.sha256(destination.read_bytes()).hexdigest()
index = dist / "SHA256SUMS.txt"
lines = [line for line in index.read_text("ascii").splitlines() if not line.endswith(destination.name)]
lines.append(digest + "  " + destination.name)
index.write_bytes(("\n".join(lines) + "\n").encode("ascii"))
print(lines[-1])
