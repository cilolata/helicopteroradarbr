# Padrões de código — frontend

> **Escopo:** regras de onde cada artefato vive, como componentes são compostos, e como manter a documentação. Para animação e RAF, ver [map-animation.md](./map-animation.md); para estado e dados, [data-and-state.md](./data-and-state.md).

---

## Mapa de pastas

| Pasta | O que vai aqui | Nunca vai aqui |
|---|---|---|
| `src/utils/` | Funções puras: recebem dados, devolvem dados, sem React, sem efeitos colaterais | Hooks, chamadas de API, estado |
| `src/hooks/` | Hooks de domínio (`useLandings`, `useTrackPath`) e hooks de comportamento de mapa (`useMapTracker` etc.) | Lógica que pode ser função pura |
| `src/queries/` | Hooks SWR exclusivamente — um arquivo por endpoint | Transformação de dados (vai em `utils/`) |
| `src/stores/` | Stores Zustand exclusivamente | Lógica derivada (fica no hook ou util) |
| `src/constants/` | Constantes nomeadas pelo consumidor: `AircraftMarker.ts` → consumido por `AircraftMarker.tsx` | Tipos, funções |
| `src/interfaces/` | Interfaces TypeScript compartilhadas | Nunca `src/types/`, `src/models/` ou duplicatas |
| `src/components/` | Componentes React que orquestram lógica (composition pattern) | Matemática inline em `useEffect` |
| `src/components/ui/` | Componentes presentacionais sem lógica de domínio — sem SWR, sem Zustand, sem `useEffect` de negócio | Componentes que fazem fetch ou guardam estado de domínio |
| `src/__tests__/` | Testes Vitest — um arquivo por módulo testado | Código de produção |
| `docs/` | Documentação de comportamento — atualizar no mesmo PR quando o comportamento muda | Código |

---

## Regras por pasta

### `utils/` — funções puras

- Sem `import React`, sem hooks, sem efeitos colaterais.
- Entrada: dados. Saída: dados. Testável com `expect(fn(x)).toEqual(y)`.
- Se a função usa `useEffect` ou `useState` → não é utils, é um hook.
- Se você está escrevendo matemática dentro de um `useEffect`, extraia para `utils/` antes.

### `hooks/` — hooks de domínio e mapa

Dois subtipos, mesma pasta:

| Subtipo | Exemplos | Característica |
|---|---|---|
| Domínio | `useLandings`, `useTrackPath`, `useExposure` | Lêem dados de queries/stores, derivam estado, escrevem no store |
| Comportamento de mapa | `useMapAutoFit`, `useMapClickDeselect`, `useMapTracker` | Precisam de `useMap()` do MapLibre; chamados por `MapBehaviors` |

- Lógica que pode ser função pura → extraia para `utils/` e teste lá.
- Hooks de comportamento de mapa **nunca** são chamados diretamente de componentes de feature — passam por `MapBehaviors`.

### `queries/` — SWR

- Um arquivo por endpoint: `useHelipadsQuery.ts`, `useLiveAircrafts.ts`.
- Nenhuma transformação de dado dentro da query — transformações ficam em `utils/`.
- Nomes sempre com prefixo `use` e sufixo `Query` (imutáveis) ou sem sufixo (polls).

### `stores/` — Zustand

- Um store por domínio de UI: `trackingStore`, `helipadUiStore`, `routesUiStore`.
- Nunca dados de servidor — só estado de UI derivado ou seleção do usuário.

### `constants/` — constantes nomeadas pelo consumidor

- O arquivo é nomeado pelo **componente/hook que o consome**, não pelo conteúdo.
  - `constants/AircraftMarker.ts` → consumido por `components/Map/AircraftMarker.tsx`
  - `constants/useLandings.ts` → consumido por `hooks/useLandings.ts`
- Se uma constante é usada por mais de um consumidor, vai em `constants/Map.ts` (o componente raiz da feature) ou em `utils/` como valor exportado.

### `interfaces/` — tipos compartilhados

- `src/interfaces/` é a única fonte de verdade para tipos compartilhados.
- Nunca duplicar em `src/types/`, `src/models/` ou dentro de componentes.
- Tipos locais (usados por um único arquivo) ficam no próprio arquivo como `interface Props { … }`.

### `components/` — composition pattern

Ver seção completa abaixo.

Componentes com estado interno compartilhado (ex.: `Sidebar`, `HelipadPanel`) exportam um **namespace** de sub-componentes:

```tsx
// uso em App.tsx
<Sidebar.Root>
  <Sidebar.Header />
  <Sidebar.Tabs />
  <Sidebar.Content />
  <Sidebar.Footer />
</Sidebar.Root>
```

Cada sub-componente lê o estado via `useContext` de um provider interno ao `Root`. Nunca expor o Context diretamente — use um hook `useSidebar()` que lança erro fora do `Root`.

### `components/ui/` — componentes presentacionais

- Sem `useSWR`, sem `useStore`, sem `useEffect` de lógica de negócio.
- Aceitam tudo via props; não sabem de onde os dados vêm.
- Shared e domain-agnostic → `components/ui/` (atualmente em `components/common/`).
- Presentacional mas específico de domínio → subfolder da feature (ex.: `components/helipad/PermitSection.tsx`).

### `__tests__/` — testes

- Um arquivo de teste por módulo: `helipadUtils.test.ts` testa `utils/helipadUtils.ts`.
- Nunca montar o mapa — testar as funções puras que os componentes compõem.
- Nova função pura → teste no mesmo PR. Bug fix → teste de regressão que falha antes do fix.
- Fixtures: usar só os campos que existem na interface de produção (nunca campos extras).

---

## Composition pattern — componentes

O padrão tem duas camadas:

```
utils/   →  funções puras compostas em pipeline
hooks/   →  orquestram utils com ciclo de vida React
components/ →  orquestram hooks e utils com JSX
```

**Regras:**

1. Nenhuma matemática ou lógica de transformação inline em `useEffect` ou no corpo do componente — extraia para `utils/`.
2. Componentes de mapa que só executam hooks retornam `null` (`MapBehaviors` é o modelo).
3. Animação RAF escreve diretamente em refs + `source.setData()` — zero `setState` por frame.
4. O registro `animatedPositions` é o único source of truth para posições on-screen. `AircraftMarker` é o único escritor; `TrackLayer` e `NoiseHeatmap` são leitores.

**Exemplo — como classificar:**

| O que você quer escrever | Onde vai |
|---|---|
| `function distanceM(lat1, lon1, lat2, lon2)` | `utils/helipadUtils.ts` |
| `function useLandings(helipads, aircrafts)` | `hooks/useLandings.ts` |
| `const RADIUS_M = 350` (usado por `useLandings`) | `constants/useLandings.ts` |
| `interface Helipad { … }` | `interfaces/helipad.ts` |
| `function HelipadMarker({ hp })` com `useState` de popup | `components/Map/HelipadMarker.tsx` |
| `function PermitSection({ label, badge })` sem lógica | `components/helipad/PermitSection.tsx` |
| `function ExternalLink({ href })` genérico | `components/ui/ExternalLink.tsx` |

---

## Nomenclatura

| Artefato | Convenção | Exemplo |
|---|---|---|
| Arquivo de utils | `camelCase.ts` | `helipadUtils.ts` |
| Arquivo de hook | `useNomeDomínio.ts` | `useLandings.ts` |
| Arquivo de query | `useNomeQuery.ts` ou `useNome.ts` | `useHelipadsQuery.ts` |
| Arquivo de store | `nomeUiStore.ts` | `helipadUiStore.ts` |
| Arquivo de constants | igual ao consumidor | `AircraftMarker.ts` |
| Arquivo de componente | `PascalCase.tsx` | `HelipadMarker.tsx` |
| Arquivo de teste | `nomeDoMódulo.test.ts(x)` | `helipadUtils.test.ts` |
| Interface | `PascalCase` sem prefixo `I` | `Aircraft`, `Helipad` |

---

## Documentação de mudanças

Sempre que o **comportamento** muda (nova feature, refactor, bug fix relevante), atualizar o doc correspondente no mesmo PR:

| O que mudou | Doc a atualizar |
|---|---|
| Nova pasta, nova convenção de nomenclatura | `docs/patterns.md` (este arquivo) |
| Mudança no fluxo de animação / RAF / `animatedPositions` | `docs/map-animation.md` |
| Novo endpoint, store ou hook de domínio | `docs/data-and-state.md` |
| Mudança no modelo de ruído ou exposição | `docs/noise-model.md` |
| Nova estratégia de teste ou cobertura | `docs/testing.md` |
| Mudança geral de stack ou padrão de composição | `docs/architecture.md` |

Comentários no código explicam o **porquê** (invariante não óbvia, bug conhecido, workaround). Nunca o **o quê** — nomes de funções e variáveis já fazem isso.
