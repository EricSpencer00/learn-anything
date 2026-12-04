"""Build Cloudflare Pages' dashboard Direct Upload zip from the same Worker used on Workers."""
from pathlib import Path
import io
import json
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
build = root / ".pages-build"
build.mkdir(exist_ok=True)
subprocess.run(["wrangler", "deploy", "--dry-run", "--config", "wrangler.template.json",
                "--outdir", str(build / "worker")], check=True, cwd=root)
bundle = build / "numerical-studio-pages.zip"
with zipfile.ZipFile(bundle, "w", zipfile.ZIP_DEFLATED) as archive:
    for file in sorted((root / "public").rglob("*")):
        if file.is_file() and not any(part.startswith(".") for part in file.relative_to(root / "public").parts):
            archive.write(file, file.relative_to(root / "public"))
    source = io.BytesIO()
    # Only tracked framework files belong in the public release.
    tracked = subprocess.check_output(["git", "ls-files", "-z", "."], cwd=root.parent).decode().split("\0")
    with zipfile.ZipFile(source, "w", zipfile.ZIP_DEFLATED) as source_zip:
        for name in filter(None, tracked):
            source_zip.write(root.parent / name, "learn-anything/" + name)
    archive.writestr("numerical-studio-source.zip", source.getvalue())
    archive.write(build / "worker/worker.js", "_worker.js")
    archive.writestr("_routes.json", json.dumps({"version":1,"include":["/api/*","/auth/*","/cal/*"],"exclude":[]}))
print(bundle)
