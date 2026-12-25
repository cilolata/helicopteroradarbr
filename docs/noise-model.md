# Modelo de Ruído e Exposição Populacional

> **Escopo:** a física/matemática do ruído e o pipeline de exposição. Para como o resultado é animado na tela, ver [map-animation.md](./map-animation.md).

## Modelo de propagação — `utils/noiseUtils.ts`

ISO 9613-2, campo livre, fonte pontual:

- `L_REF = 86 dB(A)` a 100 m de distância inclinada (slant) — média da frota AW109/AW139/AS350 de SP, corrigida pelo índice de diretividade do rotor (~10 dB para baixo). Dados ICAO Annex 16 Ch. 11.
- `α = 3,5 dB/km` de absorção atmosférica — valor central ISO 9613-1 para condições de SP (25 °C, 70 % UR, faixa 500–2000 Hz). O valor anterior de 1,9 dB/km era o mínimo teórico e produzia raios ~2× maiores que o observado.
- Altitude ADS-B é barométrica MSL; o modelo subtrai 760 m (elevação média de SP) para obter AGL. Sem altitude → `HELIPAD_ALT_FT` (~30 m AGL, operação em rooftop).

Funções:

- `noiseRadiusM(altFt, targetDb)` — raio no solo onde o ruído instantâneo = alvo, por bisseção (50 iterações). Retorna 0 se a aeronave está alta demais.
- `metersToPixels(m, zoom)` — metros → pixels MapLibre na latitude de SP.

## Pipeline de exposição — `utils/exposureUtils.ts`

Setores censitários IBGE (26 889 em SP) carregados de `public/blocks.json` (delta-encoded: `lat0/lon0 + lat[i]/scale`). Desde a migração para `maxResidents`, o `blocks.json` inclui também `dist[]` (índice de distrito por setor) e `districts[]` (96 distritos SP com code + name).

```
blocks.json ─► buildBlockIndex ─► (grid espacial ~1 km, typed arrays, dist, districts)
                     │
aircrafts ───────────┼─► computeExposure           ─► { db60, db70, db80 } moradores (live)
                     ├─► computeNoisyBlocks         ─► NoisyBlock[] ─► noisyBlocksToGeoJson ─► heatmap
                     └─► computeAffectedDistricts   ─► AffectedDistrict[] (aba ao vivo)
```

- **`buildBlockIndex`** — roda uma vez; decodifica coordenadas, monta grid de células (`CELL_DEG ≈ 1 km`), e se `blocks.dist` existir, constrói `Int32Array` de índices de distrito + copia `blocks.districts`.
- **`computeExposure`** — moradores dentro de cada isófona (60/70/80 dB). Cada setor é um círculo de raio `SECTOR_R = 134 m`; usa fração de sobreposição círculo-círculo (área de lente) para eliminar falsos-zeros. Entre múltiplos helicópteros, cada morador conta uma vez, na banda mais severa.
- **`computeNoisyBlocks`** — versão discreta para o heatmap: cada setor cujo centróide está dentro de R60 recebe um `db` representativo (65/75/85 para as bandas ≥60/≥70/≥80).
- **`computeAffectedDistricts(ac, idx, maxResults=4)`** — para a aeronave selecionada, encontra os distritos com mais moradores dentro de R70 e devolve `AffectedDistrict[]` (nome + residentes, ordenado decrescente). Requer `idx.dist` e `idx.districts` (disponíveis quando `blocks.json` tem os campos). Exibido no card expandido do LiveTab.
- **`noisyBlocksToGeoJson`** — converte em `FeatureCollection<Point>` (GeoJSON é `[lon, lat]`).

### Semântica: live vs. diário

| Função | Onde usado | O que calcula |
|--------|-----------|---------------|
| `computeExposure` | LiveTab (card expandido) | Moradores expostos **agora** (posição animada) |
| `computeAffectedDistricts` | LiveTab (distritos ≥70 dB) | Distritos com mais moradores dentro de R70 **agora** |
| `NoiseTab` (backend) | Aba Ruído | `maxResidents70` = pico histórico do dia (SQL `GREATEST`) |
| `leqFromSecs` (backend use-case) | Aba Ruído (detalhe expandido) | `Leq` = ruído equivalente acumulado de helicópteros em 24 h |

### Leq — ruído equivalente acumulado

```
Leq(24h) = 10·log₁₀((sec₆₅ × 10^6.5 + sec₇₅ × 10^7.5 + sec₈₅ × 10^8.5) / 86400)
```

Onde `sec₆₅ = max(0, sec60 − sec70)`, `sec₇₅ = max(0, sec70 − sec80)`, `sec₈₅ = sec80`.

Os tempos acumulados por banda são salvos a cada poll pelo backend (`sector-grid.ts`). O Leq é calculado no momento da consulta em `get-noise-districts-use-case.ts` sem nova coluna no banco.

**Referência OMS**: distritos sob rotas frequentes tipicamente atingem Leq ≥ 55 dB(A) — acima do limiar de efeitos adversos à saúde definido pela WHO Environmental Noise Guidelines (2018).

## Visualização — `NoiseHeatmap`

Camada `circle` com raio geográfico fixo de `SECTOR_R` (interpolação exponencial base 2 no zoom), cor e opacidade interpoladas na propriedade `db`:

| Banda | `db` | Cor |
|---|---|---|
| ≥ 60 dB (audível) | 65 | `#FFEB3B` amarelo, opacidade 0.35 |
| ≥ 70 dB (incômodo) | 75 | `#FF9800` âmbar, 0.55 |
| ≥ 80 dB (severo) | 85 | `#FF3D00` vermelho, 0.75 |

A posição usada é a **animada** (registro), não a do poll — ver a regra em [map-animation.md](./map-animation.md).
