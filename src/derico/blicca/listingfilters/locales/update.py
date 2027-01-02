"""Update message catalogs using i18ndude.

Usage:
    python update.py
"""

import subprocess
from pathlib import Path


DOMAIN = "derico.blicca.listingfilters"
LOCALES = Path(__file__).resolve().parent
POT = f"{DOMAIN}.pot"

# ignore node_modules files resulting in errors
EXCLUDES = "*.html *json-schema*.xml"
I18NDUDE_ERROR = "There was an error"


def _run(*command):
    # From locales/, so that the catalogs name their sources as ../views/...
    process = subprocess.run(command, cwd=LOCALES, stdout=subprocess.PIPE, text=True)
    print(process.stdout, end="")
    process.check_returncode()
    return process.stdout


def _rebuild():
    output = _run(
        "i18ndude", "rebuild-pot", "--pot", POT, "--exclude", EXCLUDES, "--create", DOMAIN, ".."
    )
    # i18ndude exits with 0 here, and a sync would delete the file's translations.
    if I18NDUDE_ERROR in output:
        raise SystemExit("Catalogs not synced: fix the files i18ndude could not process.")


def _catalogs():
    """Each language's catalog, relative to ``locales/``; one language per folder."""
    return [
        Path(folder.name, "LC_MESSAGES", f"{DOMAIN}.po")
        for folder in sorted(LOCALES.iterdir())
        if folder.is_dir() and folder.name != "__pycache__"
    ]


def _create_missing(catalogs):
    for catalog in catalogs:
        if (LOCALES / catalog).exists():
            continue
        (LOCALES / catalog).parent.mkdir(exist_ok=True)
        language = catalog.parts[0]
        _run(
            "msginit",
            f"--locale={language}",
            f"--input={POT}",
            f"--output={catalog}",
        )


def _sync(catalogs):
    _run("i18ndude", "sync", "--pot", POT, *map(str, catalogs))


def update_locale():
    _rebuild()
    catalogs = _catalogs()
    _create_missing(catalogs)
    _sync(catalogs)


if __name__ == "__main__":
    update_locale()
