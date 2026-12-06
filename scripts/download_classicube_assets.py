#!/usr/bin/env python3
"""Download the official ClassiCube browser client and default texture pack."""

from pathlib import Path
import sys
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"
ASSETS = {
    STATIC / "classicube.js": "https://cs.classicube.net/client/latest/ClassiCube.js",
    STATIC / "default.zip": "https://classicube.net/static/default.zip",
}


def download(destination: Path, url: str) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix(destination.suffix + ".download")
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "personal-site-classicube-setup/1.0"},
    )

    try:
        with urllib.request.urlopen(request, timeout=60) as response, temporary.open("wb") as output:
            if response.status != 200:
                raise RuntimeError(f"Unexpected HTTP status {response.status} for {url}")
            while chunk := response.read(1024 * 1024):
                output.write(chunk)
    except (OSError, urllib.error.URLError, TimeoutError) as error:
        temporary.unlink(missing_ok=True)
        raise RuntimeError(f"Could not download {url}: {error}") from error

    if not temporary.is_file() or temporary.stat().st_size < 1024:
        temporary.unlink(missing_ok=True)
        raise RuntimeError(f"Downloaded file from {url} is unexpectedly small")

    if destination.name == "default.zip":
        with temporary.open("rb") as downloaded:
            if downloaded.read(4)[:2] != b"PK":
                temporary.unlink(missing_ok=True)
                raise RuntimeError("The texture pack response is not a ZIP archive")

    temporary.replace(destination)
    print(f"Downloaded {destination.relative_to(ROOT)} ({destination.stat().st_size:,} bytes)")


def main() -> int:
    try:
        for destination, url in ASSETS.items():
            download(destination, url)
    except RuntimeError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1
    print("ClassiCube browser assets are ready.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
