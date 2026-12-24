# Documentação do Frontend — Radar de Helicópteros SP

Documentação separada por contexto. Cada arquivo cobre **um escopo** e aponta para os demais quando os assuntos se tocam.

| Documento | Escopo | Quando ler |
|---|---|---|
| [architecture.md](./architecture.md) | Padrão de composição, regras de pastas, fluxo de dados | Antes de criar qualquer arquivo novo |
| [map-animation.md](./map-animation.md) | Animação no mapa: registro de posições, marcador, rastro, onda de som | Antes de mexer em qualquer coisa que se move na tela |
| [data-and-state.md](./data-and-state.md) | Fetching (SWR), estado de UI (Zustand), hooks de domínio | Ao adicionar dados novos ou estado compartilhado |
| [noise-model.md](./noise-model.md) | Modelo acústico ISO 9613-2, exposição populacional, heatmap | Ao alterar cálculo ou visualização de ruído |
| [testing.md](./testing.md) | Filosofia de testes, mapa de cobertura por arquivo | Antes de escrever ou alterar testes |

O [CLAUDE.md](../CLAUDE.md) na raiz do frontend é o resumo operacional (comandos + visão geral) e linka de volta para cá.

## Regra de ouro

> Lógica pura vive em `src/utils/` como funções pequenas e compostas; componentes e hooks apenas **orquestram** essas funções com o ciclo de vida do React/MapLibre. Se você está escrevendo um `if` com matemática dentro de um `useEffect`, extraia para uma função pura e teste-a diretamente.

Detalhes em [architecture.md](./architecture.md).
