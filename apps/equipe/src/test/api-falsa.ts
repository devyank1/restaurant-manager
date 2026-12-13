// API da equipe em memória para os testes. `uma(...)` desvia a próxima chamada.
import { vi } from 'vitest'
import { calcularConta, precoUnitario, resumirOpcoes } from '@cardapio/opcoes'
import type { CardapioPublico } from '../api/cardapio'
import { estoqueVazio, rotaEstoque } from './estoque-falso'
import { paineisVazio, rotaPaineis } from './paineis-falso'
import type {
  ChamadoEquipe,
  FilaProducao,
  ItemRodadaEquipe,
  Notificacao,
  MesaEquipe,
  MesaResumo,
  UsuarioEquipe,
} from '../api/tipos'

type Resposta = { status: number; corpo?: unknown }
type Rota = (corpo: unknown, caminho: string) => Resposta | undefined | Promise<Resposta>

export const ana: UsuarioEquipe = { id: 'u-ana', nome: 'Ana', papel: 'GARCOM', emTurno: false, restauranteNome: 'Cantina Demo', fotoVersao: null }
export const dani: UsuarioEquipe = { id: 'u-dani', nome: 'Dani', papel: 'COZINHA', emTurno: false, restauranteNome: 'Cantina Demo', fotoVersao: null }

export function criarApiFalsa() {
  const estado = {
    /** Pessoa logada (cookie válido); null = sem sessão. */
    usuario: null as UsuarioEquipe | null,
    notificacoes: [] as Notificacao[],
    senhas: { 'ana@demo.com': 'demo1234' } as Record<string, string>,
    chamados: [] as ChamadoEquipe[],
    mesas: [] as MesaResumo[],
    /** Detalhe por token; ausente = 404. */
    mesa: {} as Record<string, MesaEquipe>,
    cardapio: null as unknown,
    chavePush: null as string | null,
    /** Fila por estação; a primeira chave é a estação padrão. */
    producao: {} as Record<string, FilaProducao['pedidos']>,
    estoque: estoqueVazio(),
    paineis: paineisVazio(),
  }
  const desvios: { metodo: string; padrao: RegExp; rota: Rota }[] = []

  const padrao = (metodo: string, caminho: string, corpo: unknown): Resposta => {
    if (caminho === '/api/equipe/login' && metodo === 'POST') {
      const { email, senha } = corpo as { email: string; senha: string }
      if (estado.senhas[email] !== senha) return { status: 401, corpo: { mensagem: 'E-mail ou senha inválidos' } }
      estado.usuario = { ...ana }
      return { status: 200, corpo: estado.usuario }
    }
    if (caminho === '/api/equipe/logout') {
      estado.usuario = null
      return { status: 204 }
    }
    const publico = /^\/api\/publico\/mesas\/[^/]+\/cardapio$/.test(caminho)
    if (publico) return estado.cardapio ? { status: 200, corpo: estado.cardapio } : { status: 404 }
    if (!estado.usuario) return { status: 401, corpo: { mensagem: 'Faça login' } }

    if (caminho === '/api/equipe/eu') return { status: 200, corpo: estado.usuario }
    if (caminho === '/api/equipe/notificacoes' && metodo === 'GET') {
      return {
        status: 200,
        corpo: { naoVistas: estado.notificacoes.filter((n) => n.nova).length, itens: estado.notificacoes },
      }
    }
    if (caminho === '/api/equipe/notificacoes/vistas' && metodo === 'POST') {
      estado.notificacoes = estado.notificacoes.map((n) => ({ ...n, nova: false }))
      return { status: 204 }
    }
    if (caminho === '/api/equipe/eu/foto' && metodo === 'PUT') {
      estado.usuario = { ...estado.usuario, fotoVersao: Math.abs(estado.usuario.fotoVersao ?? 0) + 1 }
      return { status: 200, corpo: estado.usuario }
    }
    if (caminho === '/api/equipe/eu/foto' && metodo === 'DELETE') {
      estado.usuario = { ...estado.usuario, fotoVersao: null }
      return { status: 200, corpo: estado.usuario }
    }
    if (caminho === '/api/equipe/turno' && metodo === 'PATCH') {
      estado.usuario = { ...estado.usuario, emTurno: (corpo as { emTurno: boolean }).emTurno }
      return { status: 200, corpo: estado.usuario }
    }
    if (caminho === '/api/equipe/chamados') return { status: 200, corpo: estado.chamados }
    const chamado = /^\/api\/equipe\/chamados\/([^/]+)\/(lido|resolver)$/.exec(caminho)
    if (chamado) {
      const [, id, acao] = chamado
      const atual = estado.chamados.find((c) => c.id === id)
      if (!atual) return { status: 404, corpo: { mensagem: 'Chamado não encontrado' } }
      if (acao === 'resolver') {
        estado.chamados = estado.chamados.filter((c) => c.id !== id)
        return { status: 200, corpo: { ...atual, status: 'RESOLVIDO' } }
      }
      atual.status = 'LIDO'
      return { status: 200, corpo: atual }
    }
    if (caminho === '/api/equipe/mesas') return { status: 200, corpo: estado.mesas }
    const mesa = /^\/api\/equipe\/mesas\/([^/]+)$/.exec(caminho)?.[1]
    if (mesa) {
      const detalhe = estado.mesa[decodeURIComponent(mesa)]
      return detalhe ? { status: 200, corpo: detalhe } : { status: 404, corpo: { mensagem: 'Mesa não encontrada' } }
    }
    const itemRodada = /^\/api\/equipe\/rodadas\/([^/]+)\/itens(?:\/([^/]+))?$/.exec(caminho)
    if (itemRodada) {
      const [, rodadaId, itemId] = itemRodada
      const r = Object.values(estado.mesa)
        .flatMap((m) => m.rodadas)
        .find((x) => x.id === rodadaId)
      if (!r) return { status: 404, corpo: { mensagem: 'Rodada não encontrada' } }
      if (r.status !== 'AGUARDANDO_GARCOM') {
        return { status: 409, corpo: { mensagem: 'Esta rodada já foi confirmada ou recusada' } }
      }
      const pratos = ((estado.cardapio as CardapioPublico | null)?.categorias ?? []).flatMap((c) => c.pratos)
      const montar = (base: ItemRodadaEquipe, mudanca: Partial<ItemRodadaEquipe>): ItemRodadaEquipe => {
        const novo = { ...base, ...mudanca }
        const prato = pratos.find((p) => p.id === novo.pratoId)
        if (!prato) return novo
        return {
          ...novo,
          nome: prato.nome,
          resumoOpcoes: resumirOpcoes(prato, novo.selecao),
          precoUnitarioCentavos: precoUnitario(prato, novo.selecao),
        }
      }
      if (metodo === 'POST') {
        const novo = corpo as Omit<ItemRodadaEquipe, 'id' | 'nome' | 'resumoOpcoes' | 'precoUnitarioCentavos'>
        const vazio = { id: `i-${r.itens.length + 100}`, nome: '', resumoOpcoes: '', precoUnitarioCentavos: 0, status: 'NA_FILA' as const, estacao: 'Cozinha' }
        r.itens = [...r.itens, montar({ ...vazio, ...novo }, {})]
      } else {
        const edicao = corpo as Partial<ItemRodadaEquipe>
        r.itens = r.itens
          .map((i) => (i.id === itemId ? montar(i, edicao) : i))
          .filter((i) => i.quantidade > 0)
      }
      r.totalCentavos = r.itens.reduce((s, i) => s + i.precoUnitarioCentavos * i.quantidade, 0)
      return { status: metodo === 'POST' ? 201 : 200, corpo: r }
    }
    const fechar = /^\/api\/equipe\/mesas\/([^/]+)\/fechar$/.exec(caminho)
    if (fechar && metodo === 'POST') {
      const m = estado.mesa[decodeURIComponent(fechar[1])]
      if (!m) return { status: 404, corpo: { mensagem: 'Mesa não encontrada' } }
      if (!m.aberta) return { status: 409, corpo: { mensagem: 'Esta mesa já foi fechada' } }
      const c = corpo as { servico: boolean; couvert: boolean; pessoas?: number; totalCentavos: number }
      const conta = calcularConta({
        subtotalCentavos: m.totalConfirmadoCentavos,
        servico: c.servico,
        couvert: c.couvert,
        pessoas: c.pessoas ?? 0,
        couvertUnitarioCentavos: m.conta.couvert.valorCentavos,
      })
      if (conta.totalCentavos !== c.totalCentavos) {
        return { status: 409, corpo: { mensagem: 'A conta mudou. Confira o novo total.' } }
      }
      estado.mesa[decodeURIComponent(fechar[1])] = { ...m, aberta: false, rodadas: [], totalConfirmadoCentavos: 0 }
      return { status: 200, corpo: { mesa: { numero: m.mesa.numero }, totalCentavos: conta.totalCentavos } }
    }
    const depois = /^\/api\/equipe\/rodadas\/([^/]+)\/(entregar|cancelar)$/.exec(caminho)
    if (depois) {
      const [, id, acao] = depois
      for (const m of Object.values(estado.mesa)) {
        const r = m.rodadas.find((x) => x.id === id)
        if (!r) continue
        if (acao === 'cancelar') {
          if (!r.cancelavelAte || new Date(r.cancelavelAte) <= new Date()) {
            return { status: 409, corpo: { mensagem: 'O prazo para cancelar acabou' } }
          }
          r.status = 'CANCELADA'
          r.fase = 'CANCELADA'
          r.cancelavelAte = null
          m.totalConfirmadoCentavos -= r.totalCentavos
          return { status: 200, corpo: r }
        }
        if (!r.itens.some((i) => i.status === 'PRONTO')) {
          return { status: 409, corpo: { mensagem: 'Nada pronto para entregar' } }
        }
        r.itens = r.itens.map((i) => (i.status === 'PRONTO' ? { ...i, status: 'ENTREGUE' } : i))
        return { status: 200, corpo: r }
      }
      return { status: 404, corpo: { mensagem: 'Rodada não encontrada' } }
    }
    const rodada = /^\/api\/equipe\/rodadas\/([^/]+)\/(confirmar|recusar)$/.exec(caminho)
    if (rodada) {
      const [, id, acao] = rodada
      for (const m of Object.values(estado.mesa)) {
        const r = m.rodadas.find((x) => x.id === id)
        if (!r) continue
        if (r.status !== 'AGUARDANDO_GARCOM') {
          return { status: 409, corpo: { mensagem: 'Esta rodada já foi confirmada ou recusada' } }
        }
        r.status = acao === 'confirmar' ? 'CONFIRMADA' : 'CANCELADA'
        r.fase = r.status === 'CONFIRMADA' ? 'NA_COZINHA' : 'CANCELADA'
        if (r.status === 'CONFIRMADA') m.totalConfirmadoCentavos += r.totalCentavos
        return { status: 200, corpo: r }
      }
      return { status: 404, corpo: { mensagem: 'Rodada não encontrada' } }
    }
    if (caminho.startsWith('/api/equipe/producao')) return producao(metodo, caminho, corpo)
    const painel = rotaPaineis(estado.paineis, metodo, caminho, corpo)
    if (painel) return painel
    if (caminho.startsWith('/api/equipe/estoque') || caminho.startsWith('/api/equipe/pratos/')) {
      return rotaEstoque(estado.estoque, metodo, caminho, corpo)
    }
    if (caminho === '/api/equipe/push/chave') return { status: 200, corpo: { chavePublica: estado.chavePush } }
    if (caminho === '/api/equipe/push/inscricoes') return { status: 201 }
    return { status: 404, corpo: { mensagem: `rota falsa ausente: ${metodo} ${caminho}` } }
  }

  /** Produção: GET da fila, PATCH de item e de estação inteira. */
  const producao = (metodo: string, caminho: string, corpo: unknown): Resposta => {
    const estacoes = Object.keys(estado.producao).sort()
    if (metodo === 'GET') {
      const pedida = new URL(caminho, 'http://x').searchParams.get('estacao') ?? ''
      const estacao = estacoes.includes(pedida) ? pedida : estacoes[0]
      return { status: 200, corpo: { estacoes, pedidos: estado.producao[estacao] ?? [] } }
    }
    const { status, estacao } = corpo as { status: string; estacao?: string }
    const item = /\/itens\/([^/]+)$/.exec(caminho)?.[1]
    const rodada = /\/rodadas\/([^/]+)$/.exec(caminho)?.[1]
    for (const [nome, pedidos] of Object.entries(estado.producao)) {
      for (const p of pedidos) {
        const alvos = p.itens.filter((i) => i.id === item || (p.rodadaId === rodada && nome === estacao))
        if (alvos.length === 0) continue
        if (p.cancelada) return { status: 409, corpo: { mensagem: 'Este pedido mudou' } }
        for (const i of alvos) i.status = status as typeof i.status
        return { status: 200, corpo: { ok: true } }
      }
    }
    return { status: 404, corpo: { mensagem: 'Pedido não encontrado' } }
  }

  const fetch = vi.fn<typeof globalThis.fetch>(async (entrada, init) => {
    const caminho = String(entrada)
    const metodo = init?.method ?? 'GET'
    // Corpo binário (foto) não é JSON: chega como está.
    const corpo: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
    const desvio = desvios.find((d) => d.metodo === metodo && d.padrao.test(caminho))
    if (desvio) desvios.splice(desvios.indexOf(desvio), 1)
    const resposta = (await desvio?.rota(corpo, caminho)) ?? padrao(metodo, caminho, corpo)
    return new Response(resposta.corpo === undefined ? null : JSON.stringify(resposta.corpo), {
      status: resposta.status,
    })
  })

  return {
    estado,
    fetch,
    /** Próxima chamada que casar responde com `rota` (uma vez). */
    uma(metodo: string, padrao: RegExp, rota: Rota) {
      desvios.push({ metodo, padrao, rota })
    },
    /** Chamadas feitas para um método + caminho. */
    chamadas(metodo: string, padrao: RegExp) {
      return fetch.mock.calls.filter(([url, init]) => (init?.method ?? 'GET') === metodo && padrao.test(String(url)))
    },
  }
}

export type ApiFalsa = ReturnType<typeof criarApiFalsa>
