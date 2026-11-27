# Painel do gerente (app de PC + celular) — Documento de projeto

Complementa `2026-11-09-estoque-e-metas-design.md` (4A estoque, 4B painéis e metas, prontos). Esta etapa muda a **cara** do app do gerente e amplia os números do negócio. Não muda o app da cozinha nem o do garçom.

Marcação:
- **[dono]**: decidido pelo dono do projeto nesta conversa.
- **[nossa decisão]**: escolha do Claude, que o dono pode revisar.
- **[aberto]**: só o dono responde; ver §9.

## 1. Intenção

O app do gerente (`cardapio-gerente.devyank.com.br`, perfil `DONO`) vai ser **um app aberto no PC** o dia todo, e também usado no celular [dono]. Hoje ele é uma coluna estreita pensada para celular, só no tema escuro. O dono quer que pareça **um painel de verdade** [dono], tomando como referência a imagem [`assets/ui-gerente.png`](assets/ui-gerente.png) (painel "Bonfol", fundo claro, cartões brancos com borda cinza suave e cantos ~12 px, laranja `#f04e0f` como destaque, item ativo do menu com fundo rosado): menu lateral, cartões de números no topo, gráfico de faturamento com dica ao passar o mouse, tabela "mais pedidos" com foto, lista de atividades recentes, rosca de total.

Pedidos explícitos [dono]:
- Gráficos de **pizza (rosca)** e **linha**, e botões/estrutura aproveitados da referência.
- **Mais pedidos com imagem**: a foto é um quadro do vídeo do prato.
- **Números do negócio**: total de mesas atendidas (no lugar de "número de clientes" — ver §2.1), total de pedidos e valor médio, por **dia, semana, mês, 3 meses ou personalizado** ("às vezes tem feriado e a pessoa quer ver como foi").
- **Avatar com foto e nome** de quem está logado, "pra mostrar que seria realmente um painel".
- Botão de **configurações**, **modo claro e escuro**, **falar com suporte** (o dev), **sino de notificações**.
- Abrangência **B** [dono]: o app do gerente **inteiro** ganha o visual novo (menu lateral no PC, barra embaixo no celular; Painel, Estoque, Metas, Tempos e Configurações no mesmo estilo), não só o Início.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Casca nova do gerente: menu lateral (PC), barra inferior (celular), topo com sino, tema e avatar [dono].
- Painel com período escolhível e comparação com o período anterior [dono; comparação: nossa decisão].
- Gráficos próprios em SVG: linha, rosca e barras [dono: opção A].
- Foto de perfil enviada pelo próprio usuário [nossa decisão: único jeito de "ter foto"].
- Tema claro/escuro só do gerente [nossa decisão].
- Central de notificações (sino) com o que já é avisado hoje [nossa decisão sobre o conteúdo].
- Botão de suporte que abre conversa com o dev [dono; canal: aberto].

**Não-objetivos (agora)**
- Cozinha e garçom continuam como estão (tema escuro, layout de celular).
- Exportar CSV, busca global, "selecionar loja" e o assistente "Setup store" da referência.
- Cadastro de pratos/vídeos, upload de vídeo (é a 4C).
- Biblioteca de gráficos. Se o dono quiser comparar com Recharts depois, os gráficos ficam atrás de uma interface pequena (§5.4) para trocar sem mexer nas telas [dono: "qualquer coisa vamos testar o B"].

**Anti-objetivos**
- **Nada de ranking de garçom por venda.** Vale a regra da 4B [dono, spec 4B §1]: o painel não compara pessoas por número. Os cartões da equipe seguem como estão (metas próprias, sem ordem por valor).
- Não deixar o celular pior: tudo que existe hoje no celular continua acessível em até dois toques.
- Não esconder dado atrás de gráfico: todo gráfico tem o mesmo dado legível em texto para leitor de tela e no toque/foco.

### 2.1 Couvert e número de clientes [dono]

- O primeiro restaurante não cobra couvert: a opção foi **desligada** no servidor (`couvertHabilitado = false`); o código continua, para quem precisar.
- Sem couvert, o garçom nunca informa "quantas pessoas". O dono não quer esse passo a mais, então o painel **não mostra número de clientes**: mostra **mesas atendidas** (contas fechadas), que é exato.
- Não existe valor "por pessoa" em lugar nenhum do painel.

## 3. Restrições

- Stack atual: React 19 + Vite no `apps/equipe`, NestJS + Prisma na API. Sem dependência nova de UI [dono: A].
- O dia de serviço vai das 05:00 às 04:59 (America/Sao_Paulo); semana começa segunda 05:00 (regra da 4B). Todos os períodos novos seguem essa régua.
- Testes como no resto do projeto: vitest + Testing Library no front (consultas por papel/nome acessível), e2e na API.
- Acessibilidade: o que a 4B já garante (meter, regiões nomeadas, foco visível) continua.
- Deploy: mesma imagem `cardapio-web`/`cardapio-api` no marnessa; disco do servidor cheio (97%) → nada de arquivo grande novo no servidor; foto de perfil vai no banco, pequena.
- Tokens de cor: as telas só usam variáveis de `tokens.css` (regra já existente).

## 4. Abordagens consideradas (gráficos)

| | O que é | Ganha | Perde |
|---|---|---|---|
| **A — SVG próprio** [dono: escolhida] | 3 componentes React desenhando SVG | zero dependência; segue os tokens nos dois temas; testável no jsdom; acessível | dica e tamanho escritos à mão |
| B — Recharts | biblioteca React mais usada | pronta, animada | ~100 KB; largura 0 no jsdom; a11y fraca |
| C — Chart.js | canvas | ~70 KB | invisível ao teste e ao leitor de tela |

Escolhida **A**: poucos tipos de gráfico e o projeto valoriza teste e acessibilidade. B fica como plano de troca (§5.4).

## 5. Como fica

### 5.1 Casca (layout) — só para `DONO`

**PC (≥ 1024 px)** [nossa decisão]:

```
┌──────────────┬─────────────────────────────────────────────────┐
│ Cantina Demo │  Olá, Carla                    🔔3  ☀/🌙  (CA)  │
│              ├─────────────────────────────────────────────────┤
│ ▣ Painel     │                                                 │
│ ▤ Estoque  3 │                (tela da rota)                   │
│ ◎ Metas      │                                                 │
│ ⏱ Tempos     │                                                 │
│ ⚙ Config.    │                                                 │
│              │                                                 │
│ ? Suporte    │                                                 │
│ (CA) Carla ▾ │                                                 │
└──────────────┴─────────────────────────────────────────────────┘
```

- Menu lateral fixo: nome do restaurante no topo; itens Painel, Estoque (com número de itens acabando, como o atalho de hoje), Metas, Tempo de preparo, Configurações; embaixo, Suporte e o cartão do usuário (avatar + nome + "Gerente"), que abre menu com Configurações e Sair.
- Item ativo destacado como na referência (fundo `--destaque-fundo`, texto `--destaque`).
- Topo: saudação "Olá, <primeiro nome>" (ou título da tela fora do Painel), sino, alternador de tema, avatar.
- Entre 768 e 1023 px: menu lateral só com ícones (rótulo em `aria-label` e dica) [nossa decisão].

**Celular (< 768 px)**:
- Topo: nome do restaurante, sino, avatar (o avatar abre o menu com Configurações, Suporte, tema e Sair).
- Barra inferior com 4 itens: Painel, Estoque, Metas, Mais (Mais = Tempos, Configurações, Suporte).
- O botão "Voltar" que existe hoje continua nas telas internas (estoque-item, meta-pessoa etc.).

O componente `Topo` atual segue para garçom e cozinha. A casca nova é um componente separado, usado só quando `usuario.papel === 'DONO'`.

### 5.2 Painel (Início do gerente)

Ordem, de cima para baixo (no PC em grade de 12 colunas; no celular uma coluna) [nossa decisão, espelhando a referência]:

1. **Barra de período**: chips `Hoje · Semana · Mês · 3 meses · Personalizado`. Personalizado abre dois campos de data (de/até, dias de serviço, inclusive). Limite: 366 dias; "até" não pode passar de hoje; "de" ≤ "até". A escolha fica na URL (`/?periodo=MES` ou `/?de=2026-11-01&ate=2026-11-02`) para sobreviver ao recarregar e poder ser copiada [nossa decisão].
   - Hoje = dia de serviço atual. Semana = desde segunda 05:00. Mês = desde dia 1 às 05:00. 3 meses = os últimos 90 dias de serviço até hoje [nossa decisão: rótulos "Semana", "Mês" querem dizer "esta semana", "este mês"].
2. **Cartões de números** (4 no PC, 2×2 no celular): **Faturamento**, **Mesas atendidas**, **Pedidos**, **Ticket médio**. Cada um com a variação vs. o período anterior ("+12% vs. semana passada", verde/vermelho com seta e texto — não só cor).
   - Faturamento = soma de `totalCentavos` das contas fechadas no período (como hoje).
   - Pedidos = rodadas confirmadas no período (cada envio de uma mesa). "Total de pedidos" [dono].
   - Ticket médio = faturamento ÷ contas fechadas (como hoje), ou seja, gasto médio por mesa. "Média do valor dos pedidos" [dono].
   - Mesas atendidas = contas fechadas no período [dono].
   - **Duas medidas de dinheiro, sem misturar** [nossa decisão]: *faturamento* = contas fechadas (`SessaoMesa.totalCentavos`, inclui 10% e couvert, datado por `fechadaEm`) — usado no cartão, no gráfico de linha e na rosca "Por pagamento". *Vendas em itens* = `ItemRodada` (qtd × preço, sem 10% nem couvert, datado por `Rodada.confirmadaEm`, inclui contas ainda abertas) — usado em "Mais pedidos" e na rosca "Por categoria", com o rótulo "Vendas em itens (sem 10% e couvert)". O centro da rosca mostra o total da medida dela: "R$ x · N contas" (pagamento) ou "R$ x · N itens" (categoria).
   - Período anterior = o mesmo intervalo deslocado para trás (ontem; semana passada; mês passado; os 90 dias antes; no personalizado, os N dias imediatamente antes), **cortado no mesmo ponto já decorrido** quando o período atual ainda está em andamento (ex.: "este mês até dia 27, 21h" compara com "mês passado até dia 27, 21h") [nossa decisão]. Sem dado no anterior → mostra "—" em vez de "+∞%".
3. **Mesas agora**: "7/12 mesas ocupadas" (ao vivo, independe do período) — equivale ao "Available tables" da referência [nossa decisão].
4. **Faturamento no período** — gráfico de **linha** (área suave) com dica ao passar o mouse / tocar / navegar por teclado: data ou hora, valor, variação. Agrupamento: Hoje e períodos de até 2 dias → por hora; até 92 dias → por dia; acima → por semana [nossa decisão].
5. **Mais pedidos** — tabela: foto, prato, quantidade, faturamento. Top 5 no período. Foto = `posterUrl` do prato (o quadro do vídeo); prato sem vídeo mostra um quadrado com a inicial e a cor da categoria [nossa decisão]. Na demo só 10 de 33 pratos têm vídeo.
6. **Vendas por categoria** — **rosca**, com total no meio ("R$ 9.431,42 · 228 pedidos") e legenda. Alternador "Por categoria | Por pagamento" (Cartão, Pix, Dinheiro) [nossa decisão: pagamento é útil para conferir caixa].
7. **Pedidos recentes** — os últimos 8 itens confirmados (independe do período, ao vivo): foto, prato, mesa, qtd, preço unitário, situação (Na fila / Preparando / Pronto / Entregue / Cancelado) como selo colorido + texto.
8. **Movimento** — **barras**: por hora (do período) e por dia da semana (média, como hoje).
9. **Metas e equipe** — o que a 4B mostra hoje (meta da equipe, cartões por pessoa com o próprio Hoje/Semana), agora com avatar nas pessoas. Sem ranking (anti-objetivo).
10. **Cozinha e bar**, **Chamados que demoraram**, **Perdas da semana** — os blocos da 4B, como cartões menores.

Tudo recarrega com o `painel-mudou` do socket, como hoje.

### 5.3 API nova / alterada

- `GET /equipe/painel/negocio?periodo=DIA|SEMANA|MES|TRIMESTRE` ou `?de=AAAA-MM-DD&ate=AAAA-MM-DD` (só DONO). Devolve: `intervalo {inicio, fim}`, `anterior {inicio, fim}`, `numeros {faturamento, mesasAtendidas, pedidos, ticketMedio}` e o mesmo para o anterior, `serie [{inicio, faturamentoCentavos}]` com `granularidade: HORA|DIA|SEMANA`, `maisPedidos [{pratoId, nome, posterUrl, quantidade, faturamentoCentavos}]`, `porCategoria [{categoria, faturamentoCentavos, itens}]`, `porPagamento [{forma, faturamentoCentavos, contas}]`, `porHora`, `porDiaSemana`. 422 para datas inválidas, invertidas, no futuro ou intervalo > 366 dias.
- `GET /equipe/painel/recentes` (DONO): últimos 8 itens confirmados com situação.
- `GET /equipe/painel` continua (metas, pessoas, estações, chamados, perdas), sem os blocos que migraram para `negocio`.
- Mesas ocupadas: reaproveita `GET /equipe/mesas` (já existe) ou um contador no `negocio` — escolha do construtor.
- Índice `Rodada(restauranteId, confirmadaEm)` (minor deferido da 4B, agora necessário: 3 meses de rodadas) e `SessaoMesa(restauranteId, fechadaEm)` se não existir.

### 5.4 Gráficos (SVG próprio)

- Pasta `apps/equipe/src/graficos/`: `GraficoLinha`, `GraficoRosca`, `GraficoBarras`.
- Interface comum e pequena: `dados: {rotulo: string; valor: number}[]`, `formatar: (n) => string`, `titulo: string`. Só isso entra nas telas — é a fronteira para trocar por Recharts se o dono quiser testar.
- Desenho por `viewBox` (escala sozinho; nada de medir largura).
- Acessível: `role="img"` + `aria-label` com o resumo, e uma tabela com os mesmos dados visível só para leitor de tela; cada ponto/fatia/barra focável por teclado mostra a mesma dica que o mouse.
- Cores: só tokens; rosca usa uma paleta categórica nova em `tokens.css` (6 cores, conferidas nos dois temas).

### 5.5 Foto de perfil

- Configurações → "Sua foto": escolher imagem; o navegador recorta quadrado e reduz para 256×256 JPEG (~20 KB) antes de enviar [nossa decisão].
- `PUT /equipe/eu/foto` (corpo binário ≤ 200 KB, só image/jpeg), `DELETE /equipe/eu/foto`, `GET /equipe/usuarios/:id/foto` (mesma empresa; cache com versão na URL). Guardada no banco (`Usuario.foto Bytes?`, `fotoVersao Int`) — evita arquivo no disco cheio do servidor.
- Sem foto → iniciais sobre cor derivada do nome.
- Vale para qualquer perfil (garçom também pode pôr foto pelo próprio app? **não agora**: só o gerente tem Configurações; os cartões da equipe mostram a foto se existir) [nossa decisão].

### 5.6 Tema claro/escuro

- Só na casca do gerente. Opções em Configurações e no botão do topo: Claro, Escuro, Automático (segue o sistema). Padrão: Automático [nossa decisão].
- Guardado no aparelho (`localStorage`), aplicado como `data-tema` no `<html>` antes da primeira pintura (sem piscar).
- O papel só se sabe depois do `/eu`. Regra [nossa decisão]: o aparelho guarda também o papel do último login (`equipe:ultimo-papel`). O script de boot aplica o tema escolhido só se esse papel for `DONO`; senão, escuro. Depois do `/eu`, o app corrige (login de outro papel → escuro e atualiza a chave). Pisca só no primeiro login de um papel diferente naquele aparelho.
- `tokens.css` ganha o conjunto claro; as telas não mudam porque já só usam tokens.
- Cozinha e garçom ignoram e ficam escuros.

### 5.7 Sino de notificações

- Lista no topo (painel suspenso no PC, tela cheia no celular) com os últimos 30 avisos dos últimos 7 dias, do mais novo ao mais velho [nossa decisão sobre conteúdo]:
  - item de estoque **acabando / acabou** (já existe);
  - **perda** registrada (já existe);
  - **meta batida** (já existe, Evento `MetaBatida`);
  - **pedido cancelado**.
- Número no sino = avisos depois da última vez que o usuário abriu o sino (`Usuario.notificacoesVistasEm`). Abrir o sino zera.
- Ao vivo pelo socket. Clicar num aviso leva à tela certa (item do estoque, Metas…).
- O push do celular (já existente) continua igual; ligar/desligar fica em Configurações.

### 5.8 Configurações

Tela nova `/configuracoes` (DONO): **Perfil** (foto, nome só leitura), **Aparência** (tema), **Notificações** (ativar push neste aparelho — sai do Início), **Painel** (horas sem pausa — continua também em Metas), **Sair**.

### 5.9 Suporte

Botão "Falar com suporte" no menu. Abre o canal do dev em nova aba com mensagem pronta: "Olá! Preciso de ajuda com o Cardápio (Cantina Demo, usuário Carla)." O contato vem de variável de build (`VITE_SUPORTE_*`); sem variável, o botão não aparece. Canal: WhatsApp (§9).

## 6. O que fica para o construtor

- Ícones: SVG inline próprios (traço simples, 20 px), sem pacote.
- Breakpoints exatos dentro das faixas acima, espaçamentos, raio e sombra dos cartões (seguir a referência: cartões brancos/escuros com borda suave, laranja como destaque — já é a cor `--destaque`).
- Como dividir o `paineis.service.ts` (já grande) entre `painel` e `negocio`.
- Mesas ocupadas: endpoint existente ou contador novo.

## 7. Riscos

- Consultas de 3 meses / 366 dias: precisam dos índices (§5.3) e de agregação no banco (groupBy / SQL), não em memória.
- Fuso: agrupamento por dia/hora tem que usar o dia de serviço em São Paulo, não UTC.
- Tema claro: telas antigas com cor solta quebrariam — a regra de tokens já proíbe; conferir com um teste visual rápido por tela.

## 8. Ordem de entrega (sugestão para o plano)

1. Tokens do tema claro + casca nova (menu, topo, barra inferior) com as telas atuais dentro.
2. Gráficos SVG.
3. API `negocio` + `recentes` + índices.
4. Painel novo.
5. Foto de perfil + Configurações + tema.
6. Sino.
7. Suporte.

## 9. Decisões do dono

Nenhuma em aberto. O contato do suporte é WhatsApp [dono]; o número fica só no `production.env` local (fora do git) e entra no build da imagem web como `VITE_SUPORTE_WHATSAPP` (só dígitos, com DDI). O botão abre `https://wa.me/<número>?text=<mensagem pronta>`.
