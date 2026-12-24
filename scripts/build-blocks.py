#!/usr/bin/env python3
"""
Gera public/blocks.json a partir dos setores censitários IBGE 2022.

Filtra apenas o município de São Paulo (3550308), calcula o centroide
de cada setor e serializa (lat0, lon0, scale, lat[], lon[], pop[])
no mesmo formato do publicworks.nyc.

Uso:
    python3 scripts/build-blocks.py

Dependências:
    pip install geopandas
"""

import json
import math
import os
import sys
import urllib.request
import zipfile
from pathlib import Path

try:
    import geopandas as gpd
except ImportError:
    sys.exit("Instale geopandas:  pip install geopandas")

# ---------------------------------------------------------------------------
SP_MUN    = "3550308"
ZIP_URL   = (
    "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/"
    "Agregados_por_Setores_Censitarios/malha_com_atributos/"
    "setores/shp/UF/SP/SP_setores_CD2022.zip"
)
OUT_DIR   = Path(__file__).parent.parent / "public"
OUT_FILE  = OUT_DIR / "blocks.json"
CACHE_ZIP = Path("/tmp/SP_setores_CD2022.zip")
SCALE     = 100_000   # 5 casas decimais ≈ 1 m de precisão
# ---------------------------------------------------------------------------


def download(url: str, dest: Path) -> None:
    print(f"Baixando {url} → {dest}  (~83 MB)…")
    def progress(count, block, total):
        pct = min(count * block / total * 100, 100)
        print(f"\r  {pct:5.1f}%", end="", flush=True)
    urllib.request.urlretrieve(url, dest, reporthook=progress)
    print()


def load_sp(zip_path: Path) -> gpd.GeoDataFrame:
    print("Lendo shapefile…")
    gdf = gpd.read_file(f"zip://{zip_path}")

    print(f"  Colunas disponíveis: {list(gdf.columns)}")

    # --- Filtra município SP ------------------------------------------------
    if "CD_MUN" in gdf.columns:
        gdf = gdf[gdf["CD_MUN"] == SP_MUN].copy()
    elif "CD_SETOR" in gdf.columns:
        gdf = gdf[gdf["CD_SETOR"].str[:7] == SP_MUN].copy()
    else:
        sys.exit("Coluna de município não encontrada (CD_MUN / CD_SETOR)")

    print(f"  {len(gdf)} setores no município de São Paulo")

    # --- Coluna de população ------------------------------------------------
    pop_col = None
    for c in ["V0001", "v0001", "POP", "pop", "PESSOAS", "TOTAL"]:
        if c in gdf.columns:
            pop_col = c
            break
    if pop_col is None:
        # última tentativa: coluna numérica que parece população
        num_cols = gdf.select_dtypes("number").columns.tolist()
        print(f"  Colunas numéricas: {num_cols}")
        sys.exit("Coluna de população não encontrada (V0001)")

    print(f"  Usando coluna de população: {pop_col}")
    gdf = gdf.rename(columns={pop_col: "pop"})
    gdf["pop"] = gdf["pop"].fillna(0).astype(int)

    return gdf


def build_json(gdf: gpd.GeoDataFrame) -> dict:
    print("Calculando centroides…")
    # garante CRS geográfico (SIRGAS 2000 / WGS84 — praticamente idênticos)
    if gdf.crs and not gdf.crs.is_geographic:
        gdf = gdf.to_crs(epsg=4674)

    centroids = gdf.geometry.centroid
    lats = centroids.y.to_numpy()
    lons = centroids.x.to_numpy()
    pops = gdf["pop"].to_numpy()

    # remove setores sem população e fora do bbox de SP
    mask = (
        (pops > 0) &
        (lats > -24.01) & (lats < -23.356) &
        (lons > -46.826) & (lons < -46.365)
    )
    lats, lons, pops = lats[mask], lons[mask], pops[mask]
    print(f"  {len(lats)} setores com população dentro do município")

    # ordena por lat (melhora compressão e lookup no grid)
    order = lats.argsort()
    lats, lons, pops = lats[order], lons[order], pops[order]

    lat0 = float(math.floor(lats.min() * 1000) / 1000)   # arredonda para baixo
    lon0 = float(math.floor(lons.min() * 1000) / 1000)

    lat_enc = [int(round((float(v) - lat0) * SCALE)) for v in lats]
    lon_enc = [int(round((float(v) - lon0) * SCALE)) for v in lons]
    pop_enc = [int(v) for v in pops]

    total_pop = sum(pop_enc)
    print(f"  População total incluída: {total_pop:,}")

    return {
        "lat0":  lat0,
        "lon0":  lon0,
        "scale": SCALE,
        "lat":   lat_enc,
        "lon":   lon_enc,
        "pop":   pop_enc,
    }


def main() -> None:
    if not CACHE_ZIP.exists():
        download(ZIP_URL, CACHE_ZIP)
    else:
        print(f"Usando cache: {CACHE_ZIP}")

    gdf  = load_sp(CACHE_ZIP)
    data = build_json(gdf)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(OUT_FILE, "w") as f:
        json.dump(data, f, separators=(",", ":"))

    size_kb = OUT_FILE.stat().st_size / 1024
    print(f"\nGerado: {OUT_FILE}  ({size_kb:.0f} KB)")
    print(f"Setores: {len(data['pop'])}")
    print("Pronto. Agora rode 'npm run dev' no frontend.")


if __name__ == "__main__":
    main()
