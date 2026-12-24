#!/usr/bin/env python3
"""
Gera public/blocks.json a partir dos setores censitários IBGE 2022.

Filtra apenas o município de São Paulo (3550308), calcula o centroide
de cada setor e serializa (lat0, lon0, scale, lat[], lon[], pop[])
no mesmo formato do publicworks.nyc.

Também emite backend/data/sp-sectors.json com mapeamento de setores
para distritos, usado pelo backend para o agregado diário de ruído.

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
    import numpy as np
except ImportError:
    sys.exit("Instale geopandas:  pip install geopandas")

# ---------------------------------------------------------------------------
SP_MUN    = "3550308"
ZIP_URL   = (
    "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/"
    "Agregados_por_Setores_Censitarios/malha_com_atributos/"
    "setores/shp/UF/SP/SP_setores_CD2022.zip"
)
OUT_DIR        = Path(__file__).parent.parent / "public"
OUT_FILE       = OUT_DIR / "blocks.json"
BACKEND_DIR    = Path(__file__).parent.parent.parent / "backend"
OUT_SECTORS    = BACKEND_DIR / "data" / "sp-sectors.json"
CACHE_ZIP      = Path("/tmp/SP_setores_CD2022.zip")
SCALE          = 100_000   # 5 casas decimais ≈ 1 m de precisão
# ---------------------------------------------------------------------------


def download(url: str, dest: Path) -> None:
    print(f"Baixando {url} → {dest}  (~83 MB)…")
    def progress(count, block, total):
        pct = min(count * block / total * 100, 100)
        print(f"\r  {pct:5.1f}%", end="", flush=True)
    urllib.request.urlretrieve(url, dest, reporthook=progress)
    print()


def load_sp_full(zip_path: Path) -> gpd.GeoDataFrame:
    """Load full SP shapefile (all sectors, with district columns)."""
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

    print(f"  {len(gdf)} setores no município de São Paulo (total)")

    # --- Coluna de população ------------------------------------------------
    pop_col = None
    for c in ["V0001", "v0001", "POP", "pop", "PESSOAS", "TOTAL"]:
        if c in gdf.columns:
            pop_col = c
            break
    if pop_col is None:
        num_cols = gdf.select_dtypes("number").columns.tolist()
        print(f"  Colunas numéricas: {num_cols}")
        sys.exit("Coluna de população não encontrada (V0001)")

    print(f"  Usando coluna de população: {pop_col}")
    gdf = gdf.rename(columns={pop_col: "pop"})
    gdf["pop"] = gdf["pop"].fillna(0).astype(int)

    # Garante CRS geográfico
    if gdf.crs and not gdf.crs.is_geographic:
        gdf = gdf.to_crs(epsg=4674)

    return gdf


def load_sp(zip_path: Path) -> gpd.GeoDataFrame:
    gdf = load_sp_full(zip_path)
    return gdf


def build_sectors_json(gdf_full: gpd.GeoDataFrame) -> dict:
    """Build backend/data/sp-sectors.json with district mapping."""
    print("Construindo sp-sectors.json…")

    # Detect district code/name columns
    dist_code_col = None
    dist_name_col = None
    for c in ["CD_DIST", "CD_DISTRITO", "CD_DISTRIT"]:
        if c in gdf_full.columns:
            dist_code_col = c
            break
    for c in ["NM_DIST", "NM_DISTRITO", "NM_DISTRIT"]:
        if c in gdf_full.columns:
            dist_name_col = c
            break

    if dist_code_col is None or dist_name_col is None:
        # Fallback: try to derive from CD_SETOR (first 9 digits = district code)
        print("  Colunas de distrito não encontradas; derivando de CD_SETOR")
        if "CD_SETOR" in gdf_full.columns:
            gdf_full = gdf_full.copy()
            gdf_full["_CD_DIST"] = gdf_full["CD_SETOR"].str[:9]
            gdf_full["_NM_DIST"] = gdf_full["_CD_DIST"]
            dist_code_col = "_CD_DIST"
            dist_name_col = "_NM_DIST"
        else:
            sys.exit("Não foi possível determinar colunas de distrito")
    else:
        print(f"  Colunas de distrito: code={dist_code_col}, name={dist_name_col}")

    centroids = gdf_full.geometry.centroid
    lats = centroids.y.to_numpy()
    lons = centroids.x.to_numpy()
    pops = gdf_full["pop"].to_numpy()
    dist_codes = gdf_full[dist_code_col].to_numpy()
    dist_names = gdf_full[dist_name_col].to_numpy()

    # Bbox filter (same as blocks.json)
    mask = (
        (pops > 0) &
        (lats > -24.01) & (lats < -23.356) &
        (lons > -46.826) & (lons < -46.365)
    )
    lats     = lats[mask]
    lons     = lons[mask]
    pops     = pops[mask]
    dist_codes = dist_codes[mask]
    dist_names = dist_names[mask]

    print(f"  {len(lats)} setores com população dentro do município")

    # Sort by lat (consistent with blocks.json)
    order = lats.argsort()
    lats       = lats[order]
    lons       = lons[order]
    pops       = pops[order]
    dist_codes = dist_codes[order]
    dist_names = dist_names[order]

    # Build district list (unique, in order of first appearance)
    dist_index: dict[str, int] = {}
    districts_list = []
    dist_arr = []
    for code, name in zip(dist_codes, dist_names):
        code_str = str(code)
        name_str = str(name)
        if code_str not in dist_index:
            dist_index[code_str] = len(districts_list)
            districts_list.append({"code": code_str, "name": name_str, "_lats": [], "_pops": [], "_lons": []})
        dist_arr.append(dist_index[code_str])

    # Compute weighted centroid per district
    for i, (lat, lon, pop, di) in enumerate(zip(lats, lons, pops, dist_arr)):
        d = districts_list[di]
        d["_lats"].append(float(lat) * int(pop))
        d["_lons"].append(float(lon) * int(pop))
        d["_pops"].append(int(pop))

    final_districts = []
    for d in districts_list:
        total = sum(d["_pops"]) or 1
        final_districts.append({
            "code": d["code"],
            "name": d["name"],
            "lat":  round(sum(d["_lats"]) / total, 6),
            "lon":  round(sum(d["_lons"]) / total, 6),
        })

    lat0 = float(math.floor(lats.min() * 1000) / 1000)
    lon0 = float(math.floor(lons.min() * 1000) / 1000)

    lat_enc = [int(round((float(v) - lat0) * SCALE)) for v in lats]
    lon_enc = [int(round((float(v) - lon0) * SCALE)) for v in lons]
    pop_enc = [int(v) for v in pops]

    total_pop = sum(pop_enc)
    print(f"  {len(final_districts)} distritos")
    print(f"  População total: {total_pop:,}")

    return {
        "lat0":      lat0,
        "lon0":      lon0,
        "scale":     SCALE,
        "lat":       lat_enc,
        "lon":       lon_enc,
        "pop":       pop_enc,
        "dist":      [int(d) for d in dist_arr],
        "districts": final_districts,
    }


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

    # --- Emite backend/data/sp-sectors.json ---------------------------------
    sectors_data = build_sectors_json(gdf)

    OUT_SECTORS.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_SECTORS, "w") as f:
        json.dump(sectors_data, f, separators=(",", ":"))

    sectors_kb = OUT_SECTORS.stat().st_size / 1024
    print(f"\nGerado: {OUT_SECTORS}  ({sectors_kb:.0f} KB)")
    print(f"Setores (backend): {len(sectors_data['pop'])}")
    print(f"Distritos: {len(sectors_data['districts'])}")
    print(f"Soma pop: {sum(sectors_data['pop']):,}")
    print("Pronto. Agora rode 'npm run dev' no frontend.")


if __name__ == "__main__":
    main()
