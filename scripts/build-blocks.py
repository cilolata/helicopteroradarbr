#!/usr/bin/env python3
"""
Gera public/blocks.json a partir dos setores censitários IBGE 2022
e public/buildings.json com centroides de edificações do GeoSampa.

Filtra apenas o município de São Paulo (3550308), calcula o centroide
de cada setor e serializa (lat0, lon0, scale, lat[], lon[], pop[])
no mesmo formato do publicworks.nyc.

Também emite backend/data/sp-sectors.json com mapeamento de setores
para distritos, usado pelo backend para o agregado diário de ruído.

Uso:
    python3 scripts/build-blocks.py              # só blocks.json
    python3 scripts/build-blocks.py --buildings  # + buildings.json (GeoSampa WFS)

Dependências:
    pip install geopandas
"""

import json
import math
import os
import sys
import time
import urllib.request
import urllib.parse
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

    # --- Edificações GeoSampa (opcional: --buildings) -----------------------
    if "--buildings" in sys.argv:
        print("\n=== Baixando edificações GeoSampa ===")
        features = download_geosampa_buildings()
        if features:
            bldg_data = build_buildings_json(gdf, features)
            if bldg_data:
                BUILDINGS_OUT = OUT_DIR / "buildings.json"
                with open(BUILDINGS_OUT, "w") as f:
                    json.dump(bldg_data, f, separators=(",", ":"))
                bldg_kb = BUILDINGS_OUT.stat().st_size / 1024
                print(f"\nGerado: {BUILDINGS_OUT}  ({bldg_kb:.0f} KB)")
                print(f"Edificações: {len(bldg_data['lat'])}")
    else:
        print("\nDica: use --buildings para gerar buildings.json com edificações GeoSampa.")

    print("Pronto. Agora rode 'npm run dev' no frontend.")


# ---------------------------------------------------------------------------
# GeoSampa buildings download
# ---------------------------------------------------------------------------

GEOSAMPA_WFS = "https://wfs.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wfs"
GEOSAMPA_CACHE = Path("/tmp/geosampa_cache")
GRID_M      = 40     # downsampling grid (metres) → ~300k buildings
# 15×20 = 300 tiles; expected ~9k features/tile avg (safe under server limit).
# Note: startIndex, propertyName, srsName all cause HTTP 400 on this server.
TILE_ROWS   = 15
TILE_COLS   = 20
WFS_COUNT   = 50_000  # max per tile request (server returns all matching if lower)
# SP WGS84 bbox (same as blocks.json filter)
_SP = dict(lat_min=-24.01, lat_max=-23.356, lon_min=-46.826, lon_max=-46.365)


def _fetch_wfs_json(url: str, retries: int = 3) -> dict:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                headers={"Accept": "application/json", "Accept-Encoding": "gzip, deflate"},
            )
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = resp.read()
                # urllib handles gzip transparently when Content-Encoding is set
                return json.loads(data)
        except Exception as exc:
            if attempt == retries - 1:
                raise
            wait = 2 ** attempt
            print(f" [retry {attempt+1} in {wait}s: {exc}]", end="", flush=True)
            time.sleep(wait)


def _tile_url(lat_min, lat_max, lon_min, lon_max) -> str:
    # Only bbox and count — startIndex/propertyName/srsName all return HTTP 400
    params = urllib.parse.urlencode({
        "service":      "WFS",
        "version":      "2.0.0",
        "request":      "GetFeature",
        "typeName":     "geoportal:edificacao",
        "outputFormat": "application/json",
        "bbox":         f"{lon_min},{lat_min},{lon_max},{lat_max},EPSG:4326",
        "count":        WFS_COUNT,
    })
    return f"{GEOSAMPA_WFS}?{params}"


def download_geosampa_buildings() -> list:
    """Download all SP edificações via WFS (300 bbox tiles), using disk cache."""
    GEOSAMPA_CACHE.mkdir(parents=True, exist_ok=True)

    lat_step = (_SP["lat_max"] - _SP["lat_min"]) / TILE_ROWS
    lon_step = (_SP["lon_max"] - _SP["lon_min"]) / TILE_COLS
    all_features: list = []
    total_tiles = TILE_ROWS * TILE_COLS
    done = 0

    for row in range(TILE_ROWS):
        for col in range(TILE_COLS):
            tlat_min = _SP["lat_min"] + row * lat_step
            tlat_max = _SP["lat_min"] + (row + 1) * lat_step
            tlon_min = _SP["lon_min"] + col * lon_step
            tlon_max = _SP["lon_min"] + (col + 1) * lon_step

            cache_file = GEOSAMPA_CACHE / f"t{row}_{col}.json"
            if cache_file.exists():
                with open(cache_file) as f:
                    data = json.load(f)
                feats = data.get("features", [])
            else:
                url = _tile_url(tlat_min, tlat_max, tlon_min, tlon_max)
                data = _fetch_wfs_json(url)
                feats = data.get("features", [])
                # Warn if tile hit the count ceiling (may be missing features)
                matched = data.get("numberMatched", len(feats))
                if isinstance(matched, int) and matched > len(feats):
                    print(f"  AVISO tile({row},{col}): {matched} matched mas só {len(feats)} retornados (tile muito grande!)")
                with open(cache_file, "w") as f:
                    json.dump({"features": feats}, f)
                time.sleep(0.3)   # polite rate limiting

            all_features.extend(feats)
            done += 1
            pct = done / total_tiles * 100
            cached = " (cache)" if cache_file.exists() and not feats else ""
            print(f"\r  [{pct:5.1f}%] {done}/{total_tiles} tiles — {len(all_features):,} features", end="", flush=True)

    print(f"\nTotal features baixados: {len(all_features)}")
    return all_features


def build_buildings_json(gdf_sectors, all_features: list) -> dict | None:
    """
    Filter buildings to populated sector areas, downsample with a 40 m grid,
    and return a compact dict (lat0, lon0, scale, lat[], lon[]).

    gdf_sectors: full SP sector GeoDataFrame (polygon geometries, SIRGAS/WGS84).
    """
    if not all_features:
        return None

    print("Construindo GeoDataFrame de edificações…")
    gdf = gpd.GeoDataFrame.from_features(all_features)

    # Detect output CRS from first centroid coordinate
    sample_x = float(gdf.geometry.iloc[0].centroid.x)
    if abs(sample_x) > 1_000:
        # GeoServer returned native EPSG:31983 (UTM zone 23S)
        print("  Reprojetando EPSG:31983 → EPSG:4326…")
        gdf = gdf.set_crs(epsg=31983, allow_override=True).to_crs(epsg=4326)
    else:
        gdf = gdf.set_crs(epsg=4326, allow_override=True)

    # Centroid column (buildings are polygons)
    gdf = gdf.copy()
    gdf["_lat"] = gdf.geometry.centroid.y
    gdf["_lon"] = gdf.geometry.centroid.x

    # Basic quality filter: min 15 m² footprint, within SP bbox
    area_col = "qt_area_projecao_beiral"
    mask = (
        (gdf[area_col].fillna(0) >= 15) &
        (gdf["_lat"] > _SP["lat_min"]) & (gdf["_lat"] < _SP["lat_max"]) &
        (gdf["_lon"] > _SP["lon_min"]) & (gdf["_lon"] < _SP["lon_max"])
    )
    gdf = gdf[mask].copy()
    print(f"  Após filtro de área: {len(gdf):,} edificações")

    # Spatial join: keep buildings inside ANY sector (pop ≥ 0 — includes commercial/
    # industrial areas with zero residential population, since workers are also exposed).
    sectors_crs = gdf_sectors.crs
    sectors_join = gdf_sectors[["geometry"]].copy()
    if sectors_crs and not sectors_crs.is_geographic:
        sectors_join = sectors_join.to_crs(epsg=4326)

    # Use point geometry for the join
    gdf_pts = gdf.copy()
    gdf_pts["geometry"] = gdf_pts.apply(
        lambda r: __import__("shapely").geometry.Point(r["_lon"], r["_lat"]), axis=1
    )
    gdf_pts = gdf_pts.set_crs(epsg=4326, allow_override=True)

    gdf_joined = gpd.sjoin(gdf_pts, sectors_join, how="inner", predicate="within")
    gdf_joined = gdf_joined.drop_duplicates(subset=["_lat", "_lon"])
    print(f"  Após spatial join com setores: {len(gdf_joined):,} edificações")

    # Grid downsampling at GRID_M: keep building with largest floor_area per cell
    ht_col = "qt_altura_edificacao"
    gdf_joined["_floor_area"] = (
        gdf_joined[area_col].fillna(20) *
        gdf_joined[ht_col].fillna(3.0).clip(lower=3.0) / 3.0
    )
    grid_lat = GRID_M / 111_320
    grid_lon = GRID_M / (111_320 * math.cos(math.radians(-23.55)))
    gdf_joined["_gi"] = (gdf_joined["_lat"] / grid_lat).astype(int)
    gdf_joined["_gj"] = (gdf_joined["_lon"] / grid_lon).astype(int)

    gdf_sampled = (
        gdf_joined
        .sort_values("_floor_area", ascending=False)
        .groupby(["_gi", "_gj"], sort=False)
        .first()
        .reset_index(drop=True)
    )
    print(f"  Após downsampling {GRID_M} m: {len(gdf_sampled):,} edificações")

    lats = gdf_sampled["_lat"].to_numpy()
    lons = gdf_sampled["_lon"].to_numpy()

    order = lats.argsort()
    lats = lats[order]
    lons = lons[order]

    lat0 = float(math.floor(lats.min() * 1000) / 1000)
    lon0 = float(math.floor(lons.min() * 1000) / 1000)

    lat_enc = [int(round((float(v) - lat0) * SCALE)) for v in lats]
    lon_enc = [int(round((float(v) - lon0) * SCALE)) for v in lons]

    return {"lat0": lat0, "lon0": lon0, "scale": SCALE, "lat": lat_enc, "lon": lon_enc}


if __name__ == "__main__":
    main()
