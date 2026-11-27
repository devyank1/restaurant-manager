import type { MotivoPerda, UnidadeEstoque } from '@prisma/client';
import type { MedidaEstacao } from './pedidos-estacao';
import type { ProgressoMeta } from './progresso';

export type CartaoPessoa = {
  id: string;
  nome: string;
  /** Versão da foto de perfil; null sem foto. */
  fotoVersao: number | null;
  emTurno: boolean;
  emTurnoDesde: string | null;
  /** Avisos de cuidado (pausa, mesas a mais). Nunca ranking. */
  avisos: string[];
  /** VALOR e/ou MESAS; alvo = ajuste ?? padrão; [] sem padrão. */
  metas: ProgressoMeta[];
  mesasHoje: number;
};

export type PainelEquipe = {
  periodo: 'DIA' | 'SEMANA';
  inicio: string;
  metaEquipe: ProgressoMeta[];
  pessoas: CartaoPessoa[];
  operacao: {
    estacoes: MedidaEstacao[];
    chamadosDemorados: { quantidade: number; mediaRespostaSeg: number | null };
    perdasSemana: {
      item: string;
      unidade: UnidadeEstoque;
      quantidade: number;
      motivo: MotivoPerda | null;
    }[];
  };
};

export type PainelGarcom = { metaEquipe: ProgressoMeta[]; eu: CartaoPessoa };

export type PainelEstacao = {
  estacao: string;
  metaEquipe: ProgressoMeta[];
  metas: ProgressoMeta[];
  medida: MedidaEstacao;
};

/** Evento interno: alguém ligou ou desligou "Em turno". */
export const TURNO_MUDOU = 'equipe.turno-mudou';
export type TurnoMudou = { restauranteId: string };

// ---------- Painel do negócio (gerente) ----------

export type NumerosNegocio = {
  faturamentoCentavos: number;
  mesasAtendidas: number;
  pedidos: number;
  ticketMedioCentavos: number | null;
};

export type PainelNegocio = {
  intervalo: { inicio: string; fim: string };
  anterior: { inicio: string; fim: string };
  granularidade: 'HORA' | 'DIA' | 'SEMANA';
  /** Contas fechadas (com 10% e couvert) e rodadas confirmadas. */
  numeros: NumerosNegocio;
  numerosAnterior: NumerosNegocio;
  mesasAgora: { ocupadas: number; total: number };
  /** Faturamento por hora/dia/semana, um balde por passo, inclusive zerados. */
  serie: { inicio: string; faturamentoCentavos: number }[];
  /** Vendas em itens (sem 10% e couvert). */
  maisPedidos: {
    pratoId: string;
    nome: string;
    posterUrl: string | null;
    categoria: string;
    quantidade: number;
    vendasCentavos: number;
  }[];
  porCategoria: { categoria: string; vendasCentavos: number; itens: number }[];
  porPagamento: {
    forma: 'CARTAO' | 'PIX' | 'DINHEIRO';
    faturamentoCentavos: number;
    contas: number;
  }[];
  porHora: { hora: number; rodadas: number }[];
  porDiaSemana: { dia: number; mediaRodadas: number }[];
};

export type SituacaoItem =
  'NA_FILA' | 'EM_PREPARO' | 'PRONTO' | 'ENTREGUE' | 'CANCELADO';

export type ItemRecente = {
  id: string;
  nome: string;
  posterUrl: string | null;
  mesa: number;
  quantidade: number;
  precoUnitarioCentavos: number;
  situacao: SituacaoItem;
  confirmadaEm: string;
};
