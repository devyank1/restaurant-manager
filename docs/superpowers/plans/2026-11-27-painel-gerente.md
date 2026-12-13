# Painel do gerente — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O app do gerente vira um painel de PC + celular: casca com menu lateral/barra inferior, tema claro/escuro, gráficos SVG, números do negócio por período escolhível, foto de perfil, sino e suporte.

**Architecture:** Front `apps/equipe` ganha uma casca só do `DONO` (`src/casca/`), gráficos SVG próprios (`src/graficos/`) e um painel novo (`src/paineis/negocio/`). A API ganha `GET /equipe/painel/negocio` e `/recentes` (cálculo de período puro em `intervalo-negocio.ts`, agregação no Postgres), foto no banco e central de notificações a partir da tabela `Evento`.

**Tech Stack:** React 19 + Vite + vitest/Testing Library; NestJS 11 + Prisma 6.19 + Postgres; zod; sem dependência nova.

**Spec:** `docs/superpowers/specs/2026-11-27-painel-gerente-design.md` (referência visual: `docs/superpowers/specs/assets/ui-gerente.png`).

## Global Constraints

- Nenhuma dependência nova de UI/gráfico (spec §4, opção A).
- Telas usam só variáveis de `apps/equipe/src/estilo/tokens.css`; nada de cor/tamanho solto.
- Dia de serviço 05:00–04:59 America/Sao_Paulo; semana começa segunda 05:00. Usar `inicioDoDiaDeServico` / `inicioDaSemanaDeServico` de `apps/api/src/comum/dia-servico.ts`.
- Cozinha e garçom não mudam: mesmo `Topo`, sempre tema escuro.
- Sem ranking de garçom por número (anti-objetivo).
- Gráfico sempre com o mesmo dado em texto (tabela para leitor de tela + dica no foco/toque).
- Testes de front por papel/nome acessível; textos de UI em pt-BR exatamente como neste plano.
- Rotas novas de painel/foto/notificação são só `DONO` (`exigirDono`), exceto `GET /equipe/usuarios/:id/foto` (qualquer usuário do mesmo restaurante).
- Commits em inglês, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca `git push`. Nunca rodar o seed no banco de dev. Nunca commitar `.env`/`production.env`.

## Review Focus

1. Período que cruza fim de mês curto (31/03 → "mês passado" é fevereiro inteiro, sem cair em 03/03) — teste no Task 4.
2. Conta fechada às 02:00 entra no dia de serviço **anterior** na série e nos números — teste no Task 5.
3. Prato vendido e depois apagado (`ItemRodada.pratoId` sem `Prato`) não quebra Mais pedidos nem a rosca — teste no Task 5.
4. Foto que não é JPEG, ou grande demais, é recusada com mensagem — teste no Task 7.
5. Garçom logando num aparelho onde o gerente escolheu tema claro vê o app escuro — teste no Task 1.
6. Período sem nenhuma venda: cartões com "—" na variação, gráficos com "Sem dados no período." — teste no Task 6.

## Comandos

- API unit: `pnpm --filter api test -- <arquivo>`
- API e2e: `pnpm --filter api test:e2e -- <arquivo>` (Postgres de teste em 5433 precisa estar de pé: `docker compose up -d postgres`)
- Front: `pnpm --filter equipe test -- <arquivo>`; lint `pnpm --filter equipe lint`; tipos `pnpm --filter equipe build`
- Suítes completas no fim de cada task: `pnpm --filter api test && pnpm --filter api test:e2e && pnpm --filter equipe test`

---

### Task 1: Tema claro/escuro (tokens + preferência)

**Files:**
- Create: `apps/equipe/src/tema/tema.ts`, `apps/equipe/src/tema/tema.test.ts`
- Modify: `apps/equipe/src/estilo/tokens.css`, `apps/equipe/src/main.tsx`

**Interfaces:**
- Produces:
  - `type PreferenciaTema = 'claro' | 'escuro' | 'auto'`
  - `lerPreferencia(): PreferenciaTema` (chave `equipe:tema`, padrão `'auto'`, valor inválido → `'auto'`)
  - `salvarPreferencia(p: PreferenciaTema): void`
  - `lembrarPapel(papel: Papel): void` / `lerUltimoPapel(): Papel | null` (chave `equipe:ultimo-papel`)
  - `aplicarTema(papel: Papel | null): 'claro' | 'escuro'` — grava `document.documentElement.dataset.tema` e devolve o tema aplicado. Papel ≠ `DONO` (ou null) → `'escuro'`. `'auto'` resolve por `matchMedia('(prefers-color-scheme: light)')`.
  - Tokens novos em ambos os temas: `--cat-1` … `--cat-6` (paleta categórica da rosca).
- Todo acesso a `localStorage` em try/catch (falha → padrão).

- [ ] **Step 1: Testes** (`tema.test.ts`)
  - `'garçom vê escuro mesmo com preferência claro'`: `salvarPreferencia('claro')`; `expect(aplicarTema('GARCOM')).toBe('escuro')`; `expect(document.documentElement.dataset.tema).toBe('escuro')`.
  - `'gerente com claro vê claro'`: `salvarPreferencia('claro')`; `aplicarTema('DONO')` → `'claro'`.
  - `'auto segue o sistema'`: stub `matchMedia` → `matches: true` para light; `aplicarTema('DONO')` → `'claro'`; com `matches: false` → `'escuro'`.
  - `'preferência inválida ou storage quebrado vira auto'`: `localStorage.setItem('equipe:tema','rosa')` → `lerPreferencia()` = `'auto'`; `vi.spyOn(Storage.prototype,'getItem').mockImplementation(() => { throw new Error() })` → `'auto'`.
  - `'último papel lembrado'`: `lembrarPapel('DONO')`; `lerUltimoPapel()` = `'DONO'`.
- [ ] **Step 2:** rodar `pnpm --filter equipe test -- tema` → FAIL (módulo não existe).
- [ ] **Step 3:** implementar `tema.ts`. Em `tokens.css`: bloco `:root[data-tema='claro'] { … color-scheme: light; }` redefinindo superfícies, texto, bordas, fundos de significado e sombra (claro: fundo `#f6f6f7`, superfície `#ffffff`, superfície-2 `#f1f1f3`, borda `#e4e4e7`, texto `#18181b`, suave `#52525b`, apagado `#71717a`; `--destaque` `#f04e0f`; sucesso/alerta/perigo/info em tons escuros o bastante para contraste AA sobre branco). Adicionar `--cat-1..6` nos dois temas (laranja, azul, verde, roxo, amarelo, rosa; conferir contraste 3:1 contra a superfície de cada tema). `main.tsx`: chamar `aplicarTema(lerUltimoPapel())` antes do `createRoot(...).render`.
- [ ] **Step 4:** `pnpm --filter equipe test -- tema` → PASS; `pnpm --filter equipe lint` limpo.
- [ ] **Step 5:** commit `feat(equipe): light/dark theme preference for the manager`.

### Task 2: Casca do gerente (menu, topo, barra inferior, avatar, suporte)

**Files:**
- Create: `apps/equipe/src/casca/CascaGerente.tsx`, `MenuLateral.tsx`, `BarraInferior.tsx`, `Avatar.tsx`, `icones.tsx`, `suporte.ts`, `CascaGerente.test.tsx`, `suporte.test.ts`; `apps/equipe/src/estilo/casca.css`
- Modify: `apps/equipe/src/App.tsx` (ramo `DONO`), `apps/equipe/src/rotas.ts` (rota `configuracoes`), `apps/equipe/src/api/tipos.ts`, `apps/equipe/src/test/fixtures.ts`/`api-falsa.ts` (usuário com `restauranteNome`), `apps/equipe/src/vite-env.d.ts` (tipo de `VITE_SUPORTE_WHATSAPP`)
- Modify (API): `apps/api/src/equipe/auth.service.ts` (`paraUsuarioEquipe` inclui `restauranteNome`), `apps/api/src/equipe/equipe.types.ts`; teste em `apps/api/test/` do `/equipe/eu` existente
- Modify (deploy): `deploy/Dockerfile` (`ARG VITE_SUPORTE_WHATSAPP` + `ENV`), `README.md` (linha do build com `--build-arg VITE_SUPORTE_WHATSAPP=$(grep … production.env)`)

**Interfaces:**
- Consumes: `aplicarTema`, `lerPreferencia`, `salvarPreferencia`, `lembrarPapel` (Task 1).
- Produces:
  - `UsuarioEquipe` (API e front) ganha `restauranteNome: string`.
  - `Rota` ganha `{ nome: 'configuracoes' }` em `/configuracoes` (tela vem no Task 7; até lá renderiza `<main><h1>Configurações</h1></main>`).
  - `<CascaGerente usuario onSair titulo? children>`: `titulo` padrão = `Olá, <primeiro nome>` na rota `inicio`, senão o nome da tela (`Estoque`, `Metas`, `Tempo de preparo`, `Configurações`).
  - `<Avatar id nome fotoVersao? tamanho>`: sem foto → `<span>` com iniciais (2 letras) e cor de fundo `--cat-N` escolhida por hash do nome; `aria-hidden` (o nome vem ao lado). `fotoVersao` é usado no Task 7.
  - `linkSuporte(numero: string | undefined, restaurante: string, usuario: string): string | null` → `https://wa.me/<só dígitos>?text=<encodeURIComponent("Olá! Preciso de ajuda com o Cardápio (<restaurante>, usuário <usuario>).")>`; número vazio/ausente → `null`.
  - Slot do sino: `CascaGerente` renderiza `<Sino />` no topo a partir do Task 8; até lá nada.
- Menu (mesmos itens nos dois navs): Painel `/`, Estoque `/estoque` (rótulo `Estoque · N acabando` quando N > 0, N = `acabando.length + acabou.length` de `buscarResumo()`, recarregado no `estoque-mudou`), Metas `/metas`, Tempo de preparo `/tempos`, Configurações `/configuracoes`. Item ativo com `aria-current="page"` (rotas `estoque*` → Estoque; `meta-pessoa` → Metas).
- `MenuLateral`: `<nav aria-label="Menu principal">`; embaixo botão `Falar com suporte` (link `<a target="_blank" rel="noopener">`, só se `linkSuporte` ≠ null) e o cartão do usuário (Avatar + nome + `Gerente`) que abre menu com `Configurações` e `Sair`.
- `BarraInferior`: `<nav aria-label="Menu inferior">` com Painel, Estoque, Metas, `Mais`; `Mais` abre `role="dialog"` `aria-label="Mais opções"` com Tempo de preparo, Configurações, Falar com suporte, Sair.
- Topo da casca: `<h1>` com o título; botão de tema com `aria-label` `Usar tema claro` / `Usar tema escuro` (alterna entre os dois concretos, grava a preferência e chama `aplicarTema('DONO')`); Avatar.
- CSS (`casca.css`): ≥ 1024 px menu lateral 240 px com rótulos; 768–1023 px menu lateral só ícones (rótulo vira `aria-label` + `title`); < 768 px menu lateral escondido e barra inferior fixa (respeitar `safe-area-inset-bottom`). Conteúdo com `max-width: 1280px`. Visual da referência (cartões em `--superficie`, borda `--borda`, raio `--raio`, item ativo `--destaque-fundo`/`--destaque`).
- `App.tsx`: depois do `/eu`, `lembrarPapel(usuario.papel)` + `aplicarTema(usuario.papel)`; no logout, `aplicarTema(null)`. Para `DONO`, não renderiza `Topo`; envolve as telas atuais em `CascaGerente`. `Comemoracao` continua.

- [ ] **Step 1: Testes**
  - `suporte.test.ts`: `linkSuporte('+55 98 98711-7793','Cantina Demo','Carla')` começa com `https://wa.me/5598987117793?text=` e o `text` decodificado é `Olá! Preciso de ajuda com o Cardápio (Cantina Demo, usuário Carla).`; `linkSuporte(undefined, …)` e `linkSuporte('', …)` → `null`.
  - `CascaGerente.test.tsx` (usuário `carla` DONO via API falsa, `render(<App />)`):
    - `'gerente vê menu principal e barra inferior com Painel ativo'`: `getByRole('navigation',{name:'Menu principal'})` contém links `Painel` (`aria-current="page"`), `Estoque`, `Metas`, `Tempo de preparo`, `Configurações`; `getByRole('heading',{level:1,name:'Olá, Carla'})`.
    - `'estoque acabando aparece no menu'`: resumo falso com 2 acabando + 1 acabou → link `Estoque · 3 acabando`.
    - `'menu navega e marca a tela ativa'`: clicar `Metas` → `location.pathname` `/metas`, link Metas com `aria-current="page"`, h1 `Metas`.
    - `'Mais abre Tempo de preparo, Configurações e Sair'` (barra inferior).
    - `'botão de tema alterna e grava'`: clicar `Usar tema claro` → `document.documentElement.dataset.tema === 'claro'` e botão vira `Usar tema escuro`.
    - `'sem número de suporte não mostra o botão'`: `vi.stubEnv('VITE_SUPORTE_WHATSAPP','')` → `queryByRole('link',{name:'Falar com suporte'})` null; com número → link com `href` de `linkSuporte`.
    - `'garçom continua com o topo antigo'`: usuário GARCOM → `queryByRole('navigation',{name:'Menu principal'})` null e `dataset.tema === 'escuro'`.
  - API: no e2e que cobre `GET /equipe/eu`, `expect(body.restauranteNome).toBe('Cantina Demo')`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar. Ícones: SVG inline 20 px, traço `currentColor`, `aria-hidden`.
- [ ] **Step 4:** `pnpm --filter equipe test` (suíte toda: telas antigas do DONO continuam passando dentro da casca; ajustar testes que procuravam o `Topo` no DONO) e o e2e do `/eu` → PASS; lint + build.
- [ ] **Step 5:** commit `feat(equipe): manager shell with sidebar, bottom bar, theme toggle and support link`.

### Task 3: Gráficos SVG

**Files:**
- Create: `apps/equipe/src/graficos/tipos.ts`, `TabelaOculta.tsx`, `GraficoLinha.tsx`, `GraficoRosca.tsx`, `GraficoBarras.tsx`, `graficos.test.tsx`; estilos em `apps/equipe/src/estilo/graficos.css`

**Interfaces:**
- Produces (a fronteira para trocar por Recharts depois):
  - `type Ponto = { rotulo: string; valor: number }`
  - `type PropsGrafico = { titulo: string; dados: Ponto[]; formatar: (n: number) => string }`
  - `GraficoLinha(props: PropsGrafico)` — viewBox `0 0 600 220`, área suave sob a linha em `--destaque`, eixo Y com 4 marcas, no máximo 7 rótulos no eixo X (distribuídos).
  - `GraficoBarras(props: PropsGrafico)` — viewBox `0 0 600 200`, barras em `--destaque`.
  - `GraficoRosca(props: PropsGrafico & { centro: { valor: string; legenda: string } })` — viewBox `0 0 200 200`, fatias em `--cat-1..6` (ciclando), legenda em lista ao lado/abaixo com cor + rótulo + valor formatado + %.
  - Todos: `<figure>` com `<svg role="img" aria-label={titulo}>`; `<TabelaOculta titulo dados formatar>` (classe `so-leitor`, `<caption>` = título, colunas rótulo/valor); cada ponto/barra/fatia é `<g tabIndex={0} aria-label={`${rotulo}: ${formatar(valor)}`}>`; foco ou ponteiro mostra `<div className="grafico-dica" role="status">` com `rotulo` e `formatar(valor)`. `dados` vazio ou soma 0 (rosca) / todos 0 (linha, barras) → `<p className="vazio">Sem dados no período.</p>` no lugar do SVG.
  - Só props → SVG; nada de medir largura.

- [ ] **Step 1: Testes** (`graficos.test.tsx`, `fmt = (n) => \`R$ ${n}\``)
  - `'linha: um alvo por ponto e tabela para leitor de tela'`: 3 pontos → `getByRole('img',{name:'Faturamento'})`; `getByLabelText('Seg: R$ 10')`, `getByLabelText('Ter: R$ 20')`, `getByLabelText('Qua: R$ 30')` existem e têm `tabIndex` 0; `getByRole('table',{name:'Faturamento'})` com 3 linhas.
  - `'foco num ponto mostra a dica'`: `act(() => alvo.focus())` → `getByRole('status')` tem texto `Ter` e `R$ 20`.
  - `'rosca: legenda com porcentagem e centro'`: dados `[{Pizzas,75},{Bebidas,25}]` → legenda contém `Pizzas`, `R$ 75`, `75%`; centro mostra `centro.valor` e `centro.legenda`.
  - `'barras: uma barra por dado'`.
  - `'sem dados mostra aviso'`: `dados=[]` nos três e rosca com tudo 0 → `Sem dados no período.` e nenhum `img`.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** PASS + lint.
- [ ] **Step 5:** commit `feat(equipe): accessible SVG line, bar and donut charts`.

### Task 4: Cálculo do período (API, função pura)

**Files:**
- Create: `apps/api/src/paineis/intervalo-negocio.ts`, `apps/api/src/paineis/intervalo-negocio.spec.ts`

**Interfaces:**
- Produces:
  - `type PeriodoNegocio = 'DIA' | 'SEMANA' | 'MES' | 'TRIMESTRE'`
  - `type SelecaoPeriodo = { periodo: PeriodoNegocio } | { de: string; ate: string }` (datas `AAAA-MM-DD` = dias de serviço, inclusive)
  - `type Granularidade = 'HORA' | 'DIA' | 'SEMANA'`
  - `type Intervalo = { inicio: Date; fim: Date }` (fim exclusivo; reusar o tipo existente se já houver um exportável em `paineis.service.ts`, senão exportar daqui)
  - `class ErroPeriodo extends Error` (mensagem pt-BR para o usuário)
  - `intervaloNegocio(sel: SelecaoPeriodo, agora: Date): { atual: Intervalo; anterior: Intervalo; granularidade: Granularidade }`
- Regras (spec §5.2):
  - DIA: atual `[inícioDoDia(agora), agora]`; anterior = ambos −1 dia.
  - SEMANA: `[inícioDaSemana(agora), agora]`; anterior = ambos −7 dias.
  - MES: início = dia 1 às 05:00 SP do mês do dia de serviço atual; anterior.início = mesmo com mês −1; anterior.fim = `min(agora com mês −1 (Date.UTC com overflow), atual.inicio)`.
  - TRIMESTRE: início = inícioDoDia(agora) − 89 dias; fim = agora; anterior = ambos −90 dias.
  - Personalizado: início = `de` 05:00 SP; fim = `min(ate+1 dia 05:00 SP, agora)`; N = nº de dias de `de` a `ate`; anterior = ambos −N dias.
  - Granularidade pela duração do atual: ≤ 2 dias → HORA; ≤ 92 dias → DIA; senão SEMANA.
  - `ErroPeriodo`: data inexistente (`2026-02-30`) ou formato errado → `Data inválida`; `de > ate` → `A data inicial vem depois da final`; `ate` depois do dia de serviço atual → `Escolha datas até hoje`; mais de 366 dias → `Escolha no máximo 366 dias`.

- [ ] **Step 1: Testes** (`agora = new Date('2026-11-27T00:30:00Z')` = 26/11 21:30 SP, quinta)
  - DIA → atual `2026-11-26T08:00Z`–`agora`; anterior `2026-11-25T08:00Z`–`2026-11-26T00:30Z`; `HORA`.
  - SEMANA → atual início `2026-11-23T08:00Z`; anterior `2026-11-16T08:00Z`–`2026-11-20T00:30Z`; `DIA`.
  - MES → atual início `2026-11-01T08:00Z`; anterior `2026-10-01T08:00Z`–`2026-10-27T00:30Z`; `DIA`.
  - MES com `agora = 2026-03-31T15:00Z` → anterior `2026-02-01T08:00Z`–`2026-03-01T08:00Z` (Review Focus 1).
  - MES às 03:00 SP do dia 1 (`agora = 2026-12-01T06:00Z`) → ainda é novembro: atual início `2026-11-01T08:00Z`.
  - TRIMESTRE → atual `2026-08-29T08:00Z`–`agora`; anterior `2026-05-31T08:00Z`–`2026-08-29T00:30Z`; `DIA`.
  - `{de:'2026-11-01', ate:'2026-11-02'}` → atual `2026-11-01T08:00Z`–`2026-11-03T08:00Z`; anterior `2026-10-30T08:00Z`–`2026-11-01T08:00Z`; `HORA`.
  - `{de:'2026-11-20', ate:'2026-11-26'}` → fim = `agora`.
  - `{de:'2025-01-01', ate:'2026-01-05'}` com agora em 2026 → `Escolha no máximo 366 dias`; `ate:'2026-11-27'` → `Escolha datas até hoje`; `de:'2026-11-10', ate:'2026-11-09'` → `A data inicial vem depois da final`; `'2026-02-30'` → `Data inválida`.
  - `{de:'2026-01-01', ate:'2026-06-30'}` → `SEMANA`.
- [ ] **Step 2:** `pnpm --filter api test -- intervalo-negocio` → FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** commit `feat(api): business period selection with previous-period comparison`.

### Task 5: API do negócio (`/painel/negocio`, `/painel/recentes`)

**Files:**
- Create: `apps/api/src/paineis/negocio.service.ts`, `apps/api/test/negocio.e2e-spec.ts`, migração `apps/api/prisma/migrations/20261127120000_painel_negocio/migration.sql`
- Modify: `apps/api/prisma/schema.prisma` (`@@index([restauranteId, confirmadaEm])` em `Rodada`, `@@index([restauranteId, fechadaEm])` em `SessaoMesa`), `paineis.controller.ts`, `paineis.module.ts`, `paineis.types.ts`, `paineis.service.ts` (sai de `operacao`: `faturamentoCentavos`, `contas`, `ticketMedioCentavos`, `porHora`, `porDiaSemana`, `maisVendidos` — passam para o `NegocioService`), `apps/api/test/paineis.e2e-spec.ts` (testes desses blocos migram para `negocio.e2e-spec.ts`)
- Modify (front, só tipos/limpeza para compilar): `apps/equipe/src/api/tipos.ts` (`PainelEquipe['operacao']` sem os campos que saíram), `PainelEquipe.tsx` e `paineis-falso.ts` (remover o que lia esses campos; a tela nova vem no Task 6)

**Interfaces:**
- Consumes: `intervaloNegocio`, `ErroPeriodo` (Task 4).
- Produces (tipos em `paineis.types.ts`, espelhados em `apps/equipe/src/api/tipos.ts`):
  ```ts
  type NumerosNegocio = { faturamentoCentavos: number; mesasAtendidas: number; pedidos: number; ticketMedioCentavos: number | null };
  type PainelNegocio = {
    intervalo: { inicio: string; fim: string }; anterior: { inicio: string; fim: string };
    granularidade: Granularidade;
    numeros: NumerosNegocio; numerosAnterior: NumerosNegocio;
    mesasAgora: { ocupadas: number; total: number };
    serie: { inicio: string; faturamentoCentavos: number }[];
    maisPedidos: { pratoId: string; nome: string; posterUrl: string | null; categoria: string; quantidade: number; vendasCentavos: number }[];
    porCategoria: { categoria: string; vendasCentavos: number; itens: number }[];
    porPagamento: { forma: 'CARTAO' | 'PIX' | 'DINHEIRO'; faturamentoCentavos: number; contas: number }[];
    porHora: { hora: number; rodadas: number }[];
    porDiaSemana: { dia: number; mediaRodadas: number }[];
  };
  type SituacaoItem = 'NA_FILA' | 'EM_PREPARO' | 'PRONTO' | 'ENTREGUE' | 'CANCELADO';
  type ItemRecente = { id: string; nome: string; posterUrl: string | null; mesa: number; quantidade: number; precoUnitarioCentavos: number; situacao: SituacaoItem; confirmadaEm: string };
  ```
  - `NegocioService.negocio(sel: SelecaoPeriodo, usuario: UsuarioToken, agora = new Date()): Promise<PainelNegocio>`; `NegocioService.recentes(usuario: UsuarioToken): Promise<ItemRecente[]>`.
  - Rotas: `GET /equipe/painel/negocio?periodo=DIA|SEMANA|MES|TRIMESTRE` (padrão `DIA`) ou `?de=&ate=` (os dois juntos; só um → 422); `GET /equipe/painel/recentes`. Não-DONO → 403. `ErroPeriodo` → 422 `{ mensagem }`.
- Definições (spec §5.2, "duas medidas de dinheiro"):
  - Faturamento, mesas atendidas, ticket médio, `porPagamento` e `serie`: `SessaoMesa` fechadas com `fechadaEm` no intervalo (`totalCentavos`, inclui 10%/couvert). `mesasAtendidas` = nº de contas; ticket = faturamento ÷ contas (arredondado; 0 contas → null).
  - Pedidos: rodadas `CONFIRMADA` com `confirmadaEm` no intervalo.
  - `maisPedidos` (top 5 por quantidade, desempate por nome) e `porCategoria` (desc por vendas): `ItemRodada` de rodadas `CONFIRMADA` no intervalo; vendas = Σ quantidade × `precoUnitarioCentavos`; agrupar por `pratoId` e buscar `Prato` (nome atual, `posterUrl`, `categoria.nome`); prato inexistente → nome do item, `posterUrl: null`, categoria `Outros`.
  - `serie`: um balde por hora/dia/semana de serviço cobrindo o intervalo inteiro, inclusive baldes zerados; agregação no banco com `$queryRaw` + `date_bin(<1 hour|1 day|7 days>, "fechadaEm", <origem>)`, origem = `atual.inicio` (para SEMANA, `inicioDaSemanaDeServico(atual.inicio)`); preencher os vazios em TS.
  - `porHora` (do intervalo) e `porDiaSemana` (28 dias antes de hoje): mover os métodos atuais sem mudar o comportamento.
  - `mesasAgora`: `ocupadas` = mesas distintas com sessão `ABERTA`; `total` = mesas do restaurante.
  - `recentes`: 8 últimos `ItemRodada` cuja rodada tem `confirmadaEm` (desc por `confirmadaEm`, depois id); `situacao` = `CANCELADO` se a rodada está `CANCELADA`, senão `item.status`; `mesa` = `rodada.sessao.mesa.numero`; foto do `Prato`.

- [ ] **Step 1: Testes** (`negocio.e2e-spec.ts`; montar dados com o Prisma direto, datas relativas a um `agora` injetado onde der, ou a partir de `new Date()` com folga)
  - `'números do dia e comparação com ontem'`: 2 contas hoje (R$ 100 e R$ 50, PIX e CARTAO), 1 ontem (R$ 30) → `numeros = { faturamentoCentavos: 15000, mesasAtendidas: 2, pedidos: <rodadas de hoje>, ticketMedioCentavos: 7500 }`, `numerosAnterior.faturamentoCentavos = 3000`, `porPagamento` contém `{forma:'PIX', faturamentoCentavos:10000, contas:1}`.
  - `'conta fechada às 02:00 conta no dia de serviço anterior'` (Review Focus 2): conta fechada 02:00 SP do dia D entra no balde de D−1 na série de `?de=D-1&ate=D`.
  - `'série cobre o intervalo com baldes zerados'`: `?periodo=SEMANA` → `serie.length` = dias desde segunda até hoje, `granularidade: 'DIA'`.
  - `'mais pedidos com foto e prato apagado'` (Review Focus 3): item de prato com `posterUrl` → vem a URL; item com `pratoId` inexistente → `{ posterUrl: null, categoria: 'Outros' }`, sem erro.
  - `'rodada cancelada não conta em pedidos nem em vendas'`.
  - `'recentes: 8 mais novos, cancelado aparece como CANCELADO, com número da mesa'`.
  - `'mesas agora'`: 1 sessão aberta → `{ ocupadas: 1, total: <mesas do seed> }`.
  - `'período inválido dá 422 com mensagem'`: `?de=2026-02-30&ate=2026-03-01` → 422 `Data inválida`; só `de` → 422.
  - `'garçom e cozinha recebem 403'` nas duas rotas.
  - `paineis.e2e-spec.ts` continua verde sem os blocos que saíram.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** migração (`pnpm --filter api exec prisma migrate dev --name painel_negocio --create-only`, renomear a pasta para o timestamp acima, aplicar no banco de teste), service, rotas. **Step 4:** `pnpm --filter api test && pnpm --filter api test:e2e` e `pnpm --filter equipe test` → PASS.
- [ ] **Step 5:** commit `feat(api): business dashboard endpoint with period series, top dishes and recent items`.

### Task 6: Painel novo no front

**Files:**
- Create: `apps/equipe/src/paineis/negocio/selecao.ts`, `selecao.test.ts`, `BarraPeriodo.tsx`, `CartoesNumeros.tsx`, `MaisPedidos.tsx`, `VendasRosca.tsx`, `PedidosRecentes.tsx`, `PainelNegocio.tsx`, `PainelNegocio.test.tsx`; `apps/equipe/src/estilo/negocio.css`
- Modify: `apps/equipe/src/api/paineis.ts` (`buscarNegocio(busca: string)`, `buscarRecentes()`), `apps/equipe/src/test/paineis-falso.ts` (`negocio`, `recentes`, `negocioVazio()`), `apps/equipe/src/paineis/numeros.ts` (`variacao`), `apps/equipe/src/paineis/PainelEquipe.tsx` (vira só a parte de Metas e equipe + Cozinha e bar + Chamados + Perdas; tira os atalhos, que agora estão no menu; cartões ganham `Avatar`), `apps/equipe/src/App.tsx` (rota `inicio` do DONO → `<PainelNegocio />`), `deploy/comum.inc` (`location /demo/ { alias /srv/cliente/demo/; }` com cache de assets), `apps/equipe/vite.config.ts` (proxy `/demo` → `http://localhost:5173`)

**Interfaces:**
- Consumes: gráficos (Task 3), `PainelNegocio`/`ItemRecente` (Task 5), `CascaGerente`/`Avatar` (Task 2).
- Produces:
  - `type Selecao = { periodo: 'DIA' | 'SEMANA' | 'MES' | 'TRIMESTRE' } | { de: string; ate: string }`
  - `lerSelecao(busca: string): Selecao` (sem nada ou inválido → `{periodo:'DIA'}`; `de` sem `ate` → DIA) e `buscaDe(sel: Selecao): string` (`periodo=MES` / `de=…&ate=…`; DIA → `''`).
  - `variacao(atual: number | null, anterior: number | null): { texto: string; sentido: 'subiu' | 'caiu' | 'igual' } | null` — anterior 0/null ou atual null → `null`; texto `+12%`, `−5%`, `0%` (arredondado a inteiro; sinal de menos `−`).
- Tela (spec §5.2, nesta ordem):
  1. `BarraPeriodo`: `role="group" aria-label="Período"`, chips `Hoje`, `Semana`, `Mês`, `3 meses`, `Personalizado` com `aria-pressed`. Personalizado mostra `<input type="date">` rotulados `De` e `Até` e botão `Ver`; vazio ou `De > Até` → mensagem local `Escolha as duas datas` / `A data inicial vem depois da final`. Trocar o período chama `navegar('/?' + buscaDe(sel))` (ou `/` para DIA); a tela lê `window.location.search`.
  2. `CartoesNumeros`: `Faturamento`, `Mesas atendidas`, `Pedidos`, `Ticket médio`, cada um em `<section aria-label=…>` com valor e linha de variação: `↑ +12% vs. ontem` (classe `subiu`), `↓ −5% …` (`caiu`), `0% …`, ou `— vs. …` quando `variacao` = null. Sufixo: DIA `vs. ontem`, SEMANA `vs. semana passada`, MES `vs. mês passado`, TRIMESTRE `vs. 3 meses antes`, personalizado `vs. período anterior`.
  3. `Mesas agora`: `7/12 mesas ocupadas`.
  4. `Faturamento no período`: `GraficoLinha` com rótulos `20h` (HORA), `26/11` (DIA), `sem. 23/11` (SEMANA), `formatar = formatarReais`.
  5. `MaisPedidos`: `<table>` com caption `Mais pedidos`, colunas `Prato`, `Pedidos`, `Vendas`; foto `<img src={posterUrl} alt="" loading="lazy">` 40 px com raio; sem `posterUrl` → quadrado com a inicial em `--cat-N` (hash da categoria). Nota abaixo: `Vendas em itens (sem 10% e couvert)`.
  6. `VendasRosca`: alternador `Por categoria` / `Por pagamento` (`aria-pressed`); centro `R$ x · N itens` (categoria) ou `R$ x · N contas` (pagamento); nomes de pagamento `Cartão`, `Pix`, `Dinheiro`; nota `Vendas em itens (sem 10% e couvert)` só no modo categoria.
  7. `PedidosRecentes`: tabela com caption `Pedidos recentes`: foto, prato, `Mesa 5`, `2×`, preço unitário, selo com texto `Na fila` / `Preparando` / `Pronto` / `Entregue` / `Cancelado` (cores: info, alerta, sucesso, apagado, perigo).
  8. `Movimento`: `GraficoBarras` por hora (`20h`) e por dia da semana (`Seg`…).
  9. `PainelEquipe` (metas e equipe, cozinha e bar, chamados, perdas) como hoje, com `Hoje/Semana` próprio.
- Recarrega `negocio` e `recentes` com `painel-mudou` e `producao-mudou` (recentes muda de situação na produção). Erro da API (422) → `role="alert"` com a `mensagem`.
- Layout PC: grade de 12 colunas (cartões 4×3; linha 8 + mais pedidos 4; recentes 8 + rosca 4; barras 6+6); celular: uma coluna, cartões 2×2.

- [ ] **Step 1: Testes**
  - `selecao.test.ts`: `lerSelecao('')` → DIA; `lerSelecao('?periodo=MES')` → MES; `lerSelecao('?periodo=ANO')` → DIA; `lerSelecao('?de=2026-11-01&ate=2026-11-02')` → `{de,ate}`; `lerSelecao('?de=2026-11-01')` → DIA; `buscaDe` ida e volta; `variacao(110,100)` → `{texto:'+10%',sentido:'subiu'}`; `variacao(95,100)` → `'−5%'`/`caiu`; `variacao(5,0)` → null.
  - `PainelNegocio.test.tsx`:
    - `'cartões com valores e comparação'`: falso com `faturamentoCentavos 15000` vs `10000` → região `Faturamento` mostra `reais(15000)` e `↑ +50% vs. ontem`.
    - `'Mês pede periodo=MES e muda a URL'`: clicar `Mês` → `location.search === '?periodo=MES'`, chamada `GET …/painel/negocio?periodo=MES`, sufixo `vs. mês passado`.
    - `'personalizado manda de e até'`: preencher `De` `2026-11-01`, `Até` `2026-11-02`, `Ver` → chamada com `de=2026-11-01&ate=2026-11-02`; `De` depois de `Até` → `A data inicial vem depois da final` sem chamada.
    - `'422 da API aparece como alerta'`: falso responde 422 `{mensagem:'Escolha datas até hoje'}` → `getByRole('alert')` com o texto.
    - `'mais pedidos com foto e sem foto'`: linha com `posterUrl` tem `img` com `src`; linha sem tem a inicial; nota `Vendas em itens (sem 10% e couvert)` presente.
    - `'rosca alterna para pagamento'`: clicar `Por pagamento` → legenda `Pix`, centro `· 3 contas`.
    - `'recentes mostram situação em texto'`: item `CANCELADO` → `Cancelado`; `Mesa 5`.
    - `'período sem vendas'` (Review Focus 6): `negocioVazio()` → cartões com `— vs. ontem`, linha/rosca com `Sem dados no período.`, sem erro.
    - `'socket painel-mudou recarrega'`.
    - Ajustar `PainelEquipe.test.tsx` (sem atalhos, sem operação migrada) e `CascaGerente.test.tsx` se preciso.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** suíte `equipe` + lint + build → PASS.
- [ ] **Step 5:** commit `feat(equipe): manager business dashboard with period picker and charts`.

### Task 7: Foto de perfil e Configurações

**Files:**
- Create: migração `apps/api/prisma/migrations/20261127130000_foto_usuario/migration.sql`; `apps/api/src/equipe/foto.controller.ts`, `apps/api/test/foto.e2e-spec.ts`; `apps/equipe/src/configuracoes/TelaConfiguracoes.tsx`, `TelaConfiguracoes.test.tsx`, `recorte.ts`, `recorte.test.ts`, `reduzirFoto.ts`; `apps/equipe/src/inicio/AtivarPush.tsx` (extraído do `Inicio`)
- Modify: `schema.prisma` (`Usuario.foto Bytes?`, `Usuario.fotoVersao Int @default(0)`), `apps/api/src/configurar-app.ts` (`app.use('/equipe/eu/foto', express.raw({ type: 'image/jpeg', limit: '200kb' }))`), `equipe.module.ts`, `auth.service.ts` (`UsuarioEquipe.fotoVersao: number | null` = null sem foto), `paineis.service.ts`/`paineis.types.ts` (`CartaoPessoa.fotoVersao`), `apps/equipe/src/api/equipe.ts` (`enviarFoto(blob)`, `removerFoto()`), `apps/equipe/src/api/tipos.ts`, `Avatar.tsx` (com foto → `<img src="/api/equipe/usuarios/{id}/foto?v={versao}" alt="">`), `App.tsx` (rota `configuracoes` → `TelaConfiguracoes`), `inicio/Inicio.tsx` (usa `AtivarPush`)

**Interfaces:**
- Consumes: `Avatar`, `CascaGerente` (Task 2); `lerPreferencia`, `salvarPreferencia`, `aplicarTema` (Task 1); `salvarHorasSemPausa`, `buscarMetas` (4B, `api/paineis.ts`).
- Produces:
  - `PUT /equipe/eu/foto` (`Content-Type: image/jpeg`, corpo binário) → 200 `UsuarioEquipe` com `fotoVersao` incrementado. Corpo sem os bytes `FF D8 FF` no início → 422 `Envie uma imagem JPEG`; > 200 KB → 413. Qualquer papel pode trocar a própria foto pela API (a tela é só do gerente).
  - `DELETE /equipe/eu/foto` → 200 `UsuarioEquipe` com `fotoVersao: null`.
  - `GET /equipe/usuarios/:id/foto` → 200 `image/jpeg`, `Cache-Control: private, max-age=31536000, immutable`; outro restaurante ou sem foto → 404.
  - `recorteQuadrado(largura: number, altura: number): { sx: number; sy: number; lado: number }` (centro).
  - `reduzirFoto(arquivo: File): Promise<Blob>` — `createImageBitmap` + canvas 256×256 com `recorteQuadrado`, `toBlob('image/jpeg', 0.85)` (sem teste de unidade: jsdom não tem canvas; coberto pelo teste da tela com `reduzirFoto` mockado).
- Tela `/configuracoes` (título `Configurações`), seções com `<h2>`:
  - `Perfil`: Avatar grande, nome (só leitura), `Trocar foto` (input file `accept="image/*"`, rótulo visível), `Remover foto` (só com foto). Erro da API → `role="alert"`.
  - `Aparência`: radios `Claro`, `Escuro`, `Automático` (marcado = `lerPreferencia()`); mudar grava e aplica.
  - `Notificações`: `<AtivarPush />` (mesmo comportamento do Início de hoje).
  - `Painel`: campo `Horas em turno sem pausa para avisar` (1–12) + `Salvar` (usa `salvarHorasSemPausa`).
  - Botão `Sair`.

- [ ] **Step 1: Testes**
  - `foto.e2e-spec.ts`: `'envia, lê e remove a foto'` (JPEG mínimo válido de fixture: bytes `FF D8 FF E0 …`): PUT → `fotoVersao: 1`; GET pelo garçom do mesmo restaurante → 200 `image/jpeg` com os mesmos bytes; DELETE → `fotoVersao: null`; GET → 404. `'PNG dá 422'` (Review Focus 4): corpo `89 50 4E 47…` com `Content-Type: image/jpeg` → 422 `Envie uma imagem JPEG`. `'mais de 200 KB dá 413'`. `'foto de outro restaurante dá 404'` (criar usuário em outro restaurante no teste). `'sem login dá 401'`.
  - `recorte.test.ts`: `recorteQuadrado(400,300)` → `{sx:50, sy:0, lado:300}`; `(300,400)` → `{sx:0, sy:50, lado:300}`.
  - `TelaConfiguracoes.test.tsx` (`vi.mock('./reduzirFoto')`): `'trocar foto envia e atualiza o avatar'` → `PUT /api/equipe/eu/foto` chamado, `img` do avatar com `?v=1`; `'Escuro marca e aplica'` → `dataset.tema === 'escuro'`; `'horas sem pausa salva'` → `PATCH …/configuracoes/painel` com `{horasSemPausa: 6}`; `'Sair volta ao login'`.
  - Cartão da equipe com `fotoVersao` mostra `img` (no `PainelEquipe.test.tsx`).
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar (migração como no Task 5). **Step 4:** suítes API + equipe + lint + build → PASS.
- [ ] **Step 5:** commit `feat: profile photo and manager settings screen`.

### Task 8: Sino de notificações

**Files:**
- Create: migração `apps/api/prisma/migrations/20261127140000_notificacoes_vistas/migration.sql`; `apps/api/src/notificacoes/notificacoes.module.ts`, `notificacoes.controller.ts`, `notificacoes.service.ts`, `apps/api/test/notificacoes.e2e-spec.ts`; `apps/equipe/src/casca/Sino.tsx`, `Sino.test.tsx`
- Modify: `schema.prisma` (`Usuario.notificacoesVistasEm DateTime?`), `app.module.ts`, `apps/api/src/estoque/avisos-estoque.service.ts` (exportar `mensagem`), `apps/equipe/src/api/equipe.ts` (`buscarNotificacoes()`, `marcarNotificacoesVistas()`), `apps/equipe/src/api/tipos.ts`, `apps/equipe/src/test/api-falsa.ts`, `CascaGerente.tsx` (renderiza `<Sino />`)

**Interfaces:**
- Produces:
  ```ts
  type TipoNotificacao = 'ESTOQUE_ACABANDO' | 'ESTOQUE_ZERADO' | 'PERDA' | 'META_BATIDA' | 'PEDIDO_CANCELADO';
  type Notificacao = { id: string; tipo: TipoNotificacao; titulo: string; detalhe: string; url: string; criadoEm: string; nova: boolean };
  type Notificacoes = { naoVistas: number; itens: Notificacao[] };
  ```
  - `GET /equipe/notificacoes` (DONO): eventos `EstoqueAcabando`, `PerdaRegistrada`, `MetaBatida`, `PedidoCancelado` dos últimos 7 dias, mais novo primeiro, no máximo 30. `nova` = `criadoEm > notificacoesVistasEm` (null → todas novas); `naoVistas` = quantas `nova` na lista.
  - `POST /equipe/notificacoes/vistas` (DONO) → grava agora, 204.
  - Textos: estoque/perda = `titulo`/`corpo` de `mensagem(aviso)` (`Acabando: Tomate` / `Está no mínimo`; `Acabou: …`; `Perda: 1,5 kg de Tomate` / motivo), `url` `/estoque/itens/<itemId>`; meta = `Meta batida!` / `<nome do tipo> <no dia|na semana>` com nomes `Valor vendido`, `Mesas atendidas`, `Pedidos no tempo`, `Zero esquecidos`, `url` `/metas`; cancelado = `Pedido cancelado` / `Mesa <número>` (buscar números das mesas em lote), `url` `/`.
- `Sino`: botão `aria-label` `Notificações, N novas` (N > 0, com selo) ou `Notificações`; abre `role="dialog" aria-label="Notificações"` (painel suspenso no PC, tela cheia < 768 px); abrir chama `marcarNotificacoesVistas()` e zera o selo; itens `nova` destacados; clicar item → `navegar(url)` e fecha; `Esc` fecha e devolve o foco ao botão; vazio → `Nenhum aviso nos últimos 7 dias.`; recarrega em `estoque`, `painel` e `metaBatida` do `useEquipeAoVivo`.

- [ ] **Step 1: Testes**
  - `notificacoes.e2e-spec.ts`: `'lista os 4 tipos com textos e urls'` (criar `Evento`s direto), `'mais de 7 dias não aparece'`, `'limite de 30'`, `'vistas zera naoVistas e marca nova=false'`, `'garçom recebe 403'`.
  - `Sino.test.tsx`: `'selo com o número de novas'` → botão `Notificações, 2 novas`; `'abrir marca como vistas'` → `POST …/notificacoes/vistas` e botão vira `Notificações`; `'clicar no aviso navega'` → `/estoque/itens/i-tomate`, diálogo fechado; `'Esc fecha e devolve o foco'`; `'sem avisos'`; `'estoque-mudou recarrega'`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** suítes → PASS.
- [ ] **Step 5:** commit `feat: manager notification bell`.

### Task 9: Telas antigas no visual novo + conferência no navegador

**Files:**
- Modify: `apps/equipe/src/estilo/app.css`, `estoque.css`, `paineis.css` (só o necessário para Estoque, Metas, Tempos e telas internas ficarem como cartões na grade da casca no PC, sem largura de celular esticada); nada de lógica.

- [ ] **Step 1:** subir API + equipe + cliente locais (`pnpm --filter api start:dev`, `pnpm --filter equipe dev`, `pnpm --filter cliente dev`), logar como `dono@demo.com` e conferir cada tela do gerente (Painel em todos os períodos, Estoque e telas internas, Metas, meta de pessoa, Tempos, Configurações, sino) em 1440 px, 900 px e 390 px, nos temas claro e escuro. Anotar no ledger o que ficou fora do lugar.
- [ ] **Step 2:** corrigir no CSS (só tokens). Conferir de novo.
- [ ] **Step 3:** suítes completas + lint + build verdes.
- [ ] **Step 4:** commit `style(equipe): existing manager screens fit the new desktop shell`.

Deploy no marnessa (build `api` e `web` com `VITE_EQUIPE_URL` e `VITE_SUPORTE_WHATSAPP` do `production.env`, migrações sobem sozinhas no start) **só depois do "sim" do dono** na revisão.
