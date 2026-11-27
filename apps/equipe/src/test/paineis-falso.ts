// Parte de painéis, metas e tempos da API falsa (etapa 4B).
import type {
  ItemRecente,
  MedidaEstacao,
  MetaPessoa,
  MetasConfig,
  PainelEquipe,
  PainelEstacao,
  PainelGarcom,
  PainelNegocio,
  TemposCardapio,
} from '../api/tipos'

type Resposta = { status: number; corpo?: unknown }

export type PaineisFalso = {
  tempos: TemposCardapio
  metas: MetasConfig
  pessoas: Record<string, MetaPessoa>
  equipe: PainelEquipe
  eu: PainelGarcom | null
  estacoes: Record<string, PainelEstacao>
  negocio: PainelNegocio
  recentes: ItemRecente[]
}

export const medidaVazia = (estacao: string): MedidaEstacao => ({
  estacao,
  pedidos: 0,
  avaliados: 0,
  noTempo: 0,
  noTempoPct: null,
  mediaMin: null,
  esquecidos: [],
})

/** Painel do garçom com valores neutros (sobrescreve o que o teste pedir). */
export function meuPainel(
  p: { metaEquipe?: PainelGarcom['metaEquipe']; eu?: Partial<PainelGarcom['eu']> } = {},
): PainelGarcom {
  return {
    metaEquipe: p.metaEquipe ?? [],
    eu: {
      id: 'u-ana',
      nome: 'Ana',
      fotoVersao: null,
      emTurno: true,
      emTurnoDesde: null,
      avisos: [],
      metas: [],
      mesasHoje: 0,
      ...p.eu,
    },
  }
}

export function painelVazio(): PainelEquipe {
  return {
    periodo: 'DIA',
    inicio: '2026-11-11T08:00:00.000Z',
    metaEquipe: [],
    pessoas: [],
    operacao: {
      estacoes: [],
      chamadosDemorados: { quantidade: 0, mediaRespostaSeg: null },
      perdasSemana: [],
    },
  }
}

const numerosZerados = () => ({ faturamentoCentavos: 0, mesasAtendidas: 0, pedidos: 0, ticketMedioCentavos: null })

/** Hoje sem nenhuma venda (série de 3 horas zeradas). */
export function negocioVazio(): PainelNegocio {
  return {
    intervalo: { inicio: '2026-11-26T08:00:00.000Z', fim: '2026-11-26T11:00:00.000Z' },
    anterior: { inicio: '2026-11-25T08:00:00.000Z', fim: '2026-11-25T11:00:00.000Z' },
    granularidade: 'HORA',
    numeros: numerosZerados(),
    numerosAnterior: numerosZerados(),
    mesasAgora: { ocupadas: 0, total: 12 },
    serie: [8, 9, 10].map((h) => ({ inicio: `2026-11-26T${String(h).padStart(2, '0')}:00:00.000Z`, faturamentoCentavos: 0 })),
    maisPedidos: [],
    porCategoria: [],
    porPagamento: [],
    porHora: [],
    porDiaSemana: [0, 1, 2, 3, 4, 5, 6].map((dia) => ({ dia, mediaRodadas: 0 })),
  }
}

export function paineisVazio(): PaineisFalso {
  return {
    tempos: { categorias: [] },
    metas: {
      equipe: { VALOR: null, MESAS: null },
      garcomPadrao: { VALOR: null, MESAS: null },
      estacoes: [],
      garcons: [],
      horasSemPausa: 4,
    },
    pessoas: {},
    equipe: painelVazio(),
    eu: meuPainel(),
    estacoes: {},
    negocio: negocioVazio(),
    recentes: [],
  }
}

export function rotaPaineis(e: PaineisFalso, metodo: string, caminho: string, corpo: unknown): Resposta | undefined {
  const p = caminho.replace(/^\/api\/equipe/, '')
  let m: RegExpExecArray | null
  if (p === '/tempos' && metodo === 'GET') return { status: 200, corpo: e.tempos }
  if ((m = /^\/tempos\/(categorias|pratos)\/([^/]+)$/.exec(p)) && metodo === 'PATCH') {
    const { tempoPreparoMin } = corpo as { tempoPreparoMin: number | null }
    for (const c of e.tempos.categorias) {
      if (m[1] === 'categorias' && c.id === m[2]) c.tempoPreparoMin = tempoPreparoMin
      for (const prato of c.pratos) if (m[1] === 'pratos' && prato.id === m[2]) prato.tempoPreparoMin = tempoPreparoMin
    }
    return { status: 200, corpo: { id: m[2], tempoPreparoMin } }
  }
  if ((m = /^\/painel(\?periodo=(DIA|SEMANA))?$/.exec(p)) && metodo === 'GET') {
    return { status: 200, corpo: { ...e.equipe, periodo: m[2] ?? 'DIA' } }
  }
  if (/^\/painel\/negocio(\?.*)?$/.test(p) && metodo === 'GET') return { status: 200, corpo: e.negocio }
  if (p === '/painel/recentes' && metodo === 'GET') return { status: 200, corpo: e.recentes }
  if (p === '/painel/eu' && metodo === 'GET') {
    return e.eu ? { status: 200, corpo: e.eu } : { status: 403, corpo: { mensagem: 'Acesso só para garçom' } }
  }
  if ((m = /^\/painel\/estacao\/([^/]+)$/.exec(p)) && metodo === 'GET') {
    const estacao = decodeURIComponent(m[1])
    return {
      status: 200,
      corpo: e.estacoes[estacao] ?? { estacao, metaEquipe: [], metas: [], medida: medidaVazia(estacao) },
    }
  }
  if (p === '/metas' && metodo === 'GET') return { status: 200, corpo: e.metas }
  if ((m = /^\/metas\/garcom\/pessoa\/([^/]+)$/.exec(p)) && metodo === 'GET') {
    const pessoa = e.pessoas[decodeURIComponent(m[1])]
    return pessoa ? { status: 200, corpo: pessoa } : { status: 404, corpo: { mensagem: 'Garçom não encontrado' } }
  }
  if (p.startsWith('/metas/') && metodo === 'PUT') return { status: 200, corpo: {} }
  if (p.startsWith('/metas/') && metodo === 'DELETE') return { status: 204 }
  if (p === '/configuracoes/painel' && metodo === 'PATCH') {
    e.metas.horasSemPausa = (corpo as { horasSemPausa: number }).horasSemPausa
    return { status: 200, corpo }
  }
  return undefined
}
