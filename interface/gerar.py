from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile
import argparse
import json
import re
import shutil

BASE = Path(__file__).resolve().parent
PROJECT = BASE.parent
RESEARCH = PROJECT / "pesquisa"

def read(path):
    return path.read_text(encoding="utf-8-sig")

def inline(path, mime):
    return "data:" + mime + ";base64," + b64encode(path.read_bytes()).decode("ascii")

def attach_maps(cards):
    by_id = {card["id"]: card for card in cards}
    allowed = re.compile(
        r"https://(?:mapgenie\.io/grand-theft-auto-6/maps/leonida\?(?:locationIds|catIds)=\d+(?:,\d+)*"
        r"|www\.gtabase\.com/gta-6/map/\?feature=[a-z0-9-]+#[a-z0-9-]+"
        r"|gta6map\.page/\?m=[a-z0-9-]+|mygta\.gg/map/\?find=[a-z0-9]+"
        r"|vicerepere\.com/pt-br#onglet=carte&lieu=[a-z0-9-]+"
        r"|www\.powerpyx\.com/gta-6-(?:search-for-the-skunk-ape|help-kirk-find-mr-mangrove)-walkthrough/)"
    )
    for card_id, entries in json.loads(read(RESEARCH / "mapas.json")).items():
        steps = {s["nome"]: s for s in by_id[card_id]["etapas"]}
        for name, pins in entries.items():
            if not pins or len({p["url"] for p in pins}) != len(pins):
                raise ValueError(f"Destinos repetidos ou vazios em {card_id} / {name}")
            for p in pins:
                if (p["tipo"] not in {"ponto", "referencia", "area", "colecao"} or
                        not p["nome"].strip() or not allowed.fullmatch(p["url"])):
                    raise ValueError(f"Marcador inválido em {card_id} / {name}: {p}")
            steps[name]["mapas"] = pins

def localize_cheats(cards):
    labels = json.loads(read(BASE / "acervo" / "trapacas.json"))
    for card in cards:
        if not card["id"].startswith("cheats-"):
            continue
        for step in card["etapas"]:
            original = step["nome"].rsplit(" · ", 1)[-1]
            label = labels[original]
            unlock, controls = step["solucao"].rsplit(". ", 1)
            legend, arrows = controls.removesuffix(".").split(": ")
            if not re.fullmatch(r"[↑↓←→](?: [↑↓←→])*", arrows):
                raise ValueError(f"Sequência inválida em {original}")
            step.update(
                nome=f"{label['titulo']} · {original}",
                icone=label["icone"],
                requisito=label.get("requisito", unlock + "."),
                legenda="Código no direcional" if legend == "Direcional" else legend,
                comando=arrows,
                efeito=label.get("efeito", ""),
            )
            step["solucao"] = f"{step['requisito']} {step['legenda']}: {arrows}."
            if original in ("Raise Heat Level", "Raise Wanted Level"):
                step["pista"] = "O jogo conta as perseguições de três estrelas das quais você escapou."

def compiled_html(asset=inline, *, site_dir=None):
    groups = ("misterios", "personagens", "exploracao", "completude")
    cards = [card for name in groups for card in json.loads(read(RESEARCH / (name + ".json")))]
    assert len({card["id"] for card in cards}) == len(cards)
    attach_maps(cards)
    localize_cheats(cards)
    covers = {card["id"]: asset(BASE / "capas" / (card["id"] + ".webp"), "image/webp") for card in cards}
    shots = json.loads(read(RESEARCH / "capturas" / "indice.json"))
    photos = [dict(name=name, desc=desc, src=asset(RESEARCH / "capturas" / f"{i:02}.webp", "image/webp"))
              for i, (name, desc) in enumerate(shots, 1)]
    geo = BASE / "cartografia"
    geography = json.loads(read(geo / "coordenadas.json"))
    for card in cards:
        for step in card["etapas"]:
            for pin in step.get("mapas", []):
                points = geography["destinos"][pin["url"]]
                assert points and all(0 <= i < len(geography["locais"]) for i in points)
    geography.update(base=asset(geo / "leonida.webp", "image/webp"), bounds=json.loads(read(geo / "extensao.json")))
    geography.update(pelican=asset(geo / "pelican.webp", "image/webp"), pelicanBounds=json.loads(read(geo / "extensao-pelican.json")))
    geography["hd"] = json.loads(read(geo / "hd" / "indice.json"))
    if site_dir is not None:
        tile_dir = site_dir / "interface/cartografia/hd"
        tile_dir.mkdir(parents=True, exist_ok=True)
        for key, tiles in geography["hd"]["inline"].items():
            script = f"unpackAtlasTiles({json.dumps(key)},{json.dumps(tiles, separators=(',', ':'))});"
            (tile_dir / f"{key}.js").write_text(script, encoding="utf-8")
        geography["hd"]["inline"] = {}
        for block in (geo / "hd").glob("*.js"):
            shutil.copyfile(block, tile_dir / block.name)
    tracker = json.loads(read(geo / "objetivos.json"))
    textures = BASE / "texturas"
    acervo = json.loads(read(BASE / "acervo" / "catalogo.json"))
    for local, source, credit, remote in acervo["images"].values():
        if not (BASE / "acervo" / "fotos" / local).is_file() or not source.startswith("https://") or not credit:
            raise ValueError(f"Foto sem arquivo ou crédito: {local}")
    acervo["thumbnails"] = {name: asset(BASE / "acervo" / "fotos" / name, "image/webp")
                           for name in sorted({photo[0] for photo in acervo["images"].values()})}
    category_design = json.loads(read(BASE / "acervo" / "categorias.json"))
    payload = dict(acervo=acervo, categoryDesign=category_design, palmLeaf=asset(textures / "palmas-folha.png", "image/png"), cards=cards, covers=covers, photos=photos, geography=geography, tracker=tracker, hero=asset(BASE / "capas" / "vice-beach.webp", "image/webp"))
    fonts = read(BASE / "fontes" / "fontes.css")
    for path in (BASE / "fontes").glob("*.woff2"):
        fonts = fonts.replace(path.name, asset(path, "font/woff2"))
    styles = read(BASE / "atlas.css").replace("texturas/grao.png", asset(textures / "grao.png", "image/png"))
    text = read(BASE / "modelo.html").replace("@@PALMS@@", asset(textures / "palmas-sombra.png", "image/png"))
    for marker, content in {
        "@@WEB_APP@@": ('<link rel="manifest" href="/interface/app/manifest.json">'
                        '<link rel="icon" sizes="192x192" href="/interface/app/sol-192.png">') if site_dir is not None else "",
        "@@STYLE@@": fonts + "\n" + read(geo / "leaflet.css") + "\n" + styles + "\n" + read(BASE / "mapa.css"),
        "@@ICONS@@": read(BASE / "icones.svg"),
        "@@SCRIPT@@": read(geo / "leaflet.js").split("//# sourceMappingURL=")[0] + "\n" + read(BASE / "atlas.js") + "\n" + read(BASE / "mapa.js") + "\n" + read(BASE / "objetivos.js") + "\n" + read(BASE / "catalogos.js") + "\n" + read(BASE / "acoes.js"),
        "@@DATA@@": json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
    }.items():
        assert text.count(marker) == 1, marker
        text = text.replace(marker, content)
    return text

def build_site():
    site_dir = PROJECT / "dist"
    def publish(path, mime=None):
        relative = path.relative_to(PROJECT)
        dest = site_dir / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)
        return relative.as_posix()

    html = compiled_html(publish, site_dir=site_dir)
    for name in ("manifest.json", "sol-192.png", "sol-512.png"):
        publish(BASE / "app" / name)
    (site_dir / "index.html").write_text(html, encoding="utf-8")
    for note in RESEARCH.glob("*.md"):
        publish(note)
    for file in [RESEARCH / "capturas" / "indice.json", RESEARCH / "mapas.json",
                 *(RESEARCH / f"{group}.json" for group in ("misterios","personagens","exploracao","completude")),
                 BASE / "cartografia" / "LICENSE", BASE / "icones-LICENSE.txt", *(BASE / "fontes").glob("*.txt")]:
        publish(file)
    shots = site_dir / "pesquisa" / "capturas"
    with ZipFile(shots / "originais.zip", "w") as archive:
        for photo in sorted(shots.glob("*.webp")):
            archive.write(photo, photo.name)
    summary = site_dir / "pesquisa" / "sintese.md"
    body = read(summary).replace("<../Atlas de Leonida.html>", "../")
    body = body.replace("(../interface/capas/)", "(../#explorar)").replace("ZIP original das fotos", "Capturas da partida")
    body = re.sub(r" · \[(?:Texto recuperado de Claude|Recibo resumido)\]\([^)]+\)", "", body)
    summary.write_text(body, encoding="utf-8")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--web", action="store_true", help="Gerar o site compartilhável na pasta dist.")
    if parser.parse_args().web:
        build_site()
        raise SystemExit
    target = PROJECT / "Atlas de Leonida.html"
    temporary = target.with_suffix(".html.tmp")
    temporary.write_text(compiled_html(), encoding="utf-8")
    temporary.replace(target)
