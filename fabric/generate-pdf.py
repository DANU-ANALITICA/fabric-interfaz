#!/usr/bin/env python3
"""Regenera GUIA-SALIDA-NOTEBOOK-PORTAL.pdf desde el HTML de la guía."""

import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "GUIA-SALIDA-NOTEBOOK-PORTAL.html"
PDF = ROOT / "GUIA-SALIDA-NOTEBOOK-PORTAL.pdf"
CHROME = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def main() -> None:
    if not HTML.exists():
        raise SystemExit(f"No se encontró {HTML}")

    if not CHROME.exists():
        raise SystemExit(
            "Google Chrome no está instalado. Abre GUIA-SALIDA-NOTEBOOK-PORTAL.html "
            "en el navegador y usa Imprimir → Guardar como PDF."
        )

    subprocess.run(
        [
            str(CHROME),
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={PDF}",
            HTML.as_uri(),
        ],
        check=True,
    )
    print(f"PDF creado: {PDF} ({PDF.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
