from pathlib import Path
import cairosvg

ROOT = Path(__file__).resolve().parents[1]
ASSETS = [
    ("github-profile-banner.svg", "github-profile-banner.png", 1600),
    ("assets/project-portfolio.svg", "assets/project-portfolio.png", 1100),
    ("assets/project-mashinika.svg", "assets/project-mashinika.png", 1100),
    ("assets/project-tradebridge.svg", "assets/project-tradebridge.png", 1100),
    ("assets/project-kaberakin.svg", "assets/project-kaberakin.png", 1100),
    ("assets/project-githara-timber.svg", "assets/project-githara-timber.png", 1100),
]

for source_name, output_name, output_width in ASSETS:
    source = ROOT / source_name
    output = ROOT / output_name
    if not source.is_file():
        raise FileNotFoundError(f"Required profile artwork is missing: {source}")
    output.parent.mkdir(parents=True, exist_ok=True)
    cairosvg.svg2png(
        url=str(source),
        write_to=str(output),
        output_width=output_width,
    )
    if not output.is_file() or output.stat().st_size < 1024:
        raise RuntimeError(f"PNG output is missing or unexpectedly small: {output}")
    print(f"Rendered {source.relative_to(ROOT)} -> {output.relative_to(ROOT)} ({output.stat().st_size:,} bytes)")
