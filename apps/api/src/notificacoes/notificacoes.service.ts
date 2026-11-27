import { Injectable } from '@nestjs/common';
import type { Evento, TipoMeta } from '@prisma/client';
import { mensagem } from '../estoque/avisos-estoque.service';
import type { AvisoEstoque } from '../estoque/movimentos';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { PrismaService } from '../prisma/prisma.service';

export type TipoNotificacao =
  | 'ESTOQUE_ACABANDO'
  | 'ESTOQUE_ZERADO'
  | 'PERDA'
  | 'META_BATIDA'
  | 'PEDIDO_CANCELADO';

export type Notificacao = {
  id: string;
  tipo: TipoNotificacao;
  titulo: string;
  detalhe: string;
  url: string;
  criadoEm: string;
  nova: boolean;
};

export type Notificacoes = { naoVistas: number; itens: Notificacao[] };

const TIPOS_EVENTO = [
  'EstoqueAcabando',
  'PerdaRegistrada',
  'MetaBatida',
  'PedidoCancelado',
];
const DIAS = 7;
const LIMITE = 30;

const NOME_META: Record<TipoMeta, string> = {
  VALOR: 'Valor vendido',
  MESAS: 'Mesas atendidas',
  NO_TEMPO: 'Pedidos no tempo',
  ESQUECIDOS: 'Zero esquecidos',
};

type Texto = Pick<Notificacao, 'tipo' | 'titulo' | 'detalhe' | 'url'>;

/** Sino do gerente: avisos recentes lidos dos eventos [spec painel-gerente §5.5]. */
@Injectable()
export class NotificacoesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(
    usuario: UsuarioToken,
    agora = new Date(),
  ): Promise<Notificacoes> {
    exigirDono(usuario);
    const [eventos, eu] = await Promise.all([
      this.prisma.evento.findMany({
        where: {
          restauranteId: usuario.restauranteId,
          tipo: { in: TIPOS_EVENTO },
          criadoEm: { gte: new Date(agora.getTime() - DIAS * 86_400_000) },
        },
        orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
        take: LIMITE,
      }),
      this.prisma.usuario.findUnique({
        where: { id: usuario.id },
        select: { notificacoesVistasEm: true },
      }),
    ]);
    const vistasEm = eu?.notificacoesVistasEm ?? null;
    const mesas = await this.numerosDasMesas(usuario.restauranteId, eventos);
    const itens: Notificacao[] = [];
    for (const e of eventos) {
      const texto = textoDe(e, mesas);
      if (!texto) continue;
      itens.push({
        id: e.id,
        ...texto,
        criadoEm: e.criadoEm.toISOString(),
        nova: vistasEm === null || e.criadoEm > vistasEm,
      });
    }
    return { naoVistas: itens.filter((i) => i.nova).length, itens };
  }

  async marcarVistas(usuario: UsuarioToken, agora = new Date()): Promise<void> {
    exigirDono(usuario);
    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: { notificacoesVistasEm: agora },
    });
  }

  private async numerosDasMesas(restauranteId: string, eventos: Evento[]) {
    const ids = eventos
      .filter((e) => e.tipo === 'PedidoCancelado')
      .map((e) => (e.dados as { mesaId?: unknown }).mesaId)
      .filter((id): id is string => typeof id === 'string');
    if (ids.length === 0) return new Map<string, number>();
    const mesas = await this.prisma.mesa.findMany({
      where: { restauranteId, id: { in: [...new Set(ids)] } },
      select: { id: true, numero: true },
    });
    return new Map(mesas.map((m) => [m.id, m.numero]));
  }
}

/** Texto do aviso; null para dados que não reconhecemos (evento antigo). */
function textoDe(e: Evento, mesas: Map<string, number>): Texto | null {
  const dados = e.dados as Record<string, unknown> | null;
  if (!dados || typeof dados !== 'object') return null;
  switch (e.tipo) {
    case 'EstoqueAcabando':
    case 'PerdaRegistrada': {
      const aviso = dados as AvisoEstoque;
      if (!['ACABANDO', 'ZERADO', 'PERDA'].includes(aviso.tipo)) return null;
      const m = mensagem(aviso);
      return {
        tipo:
          aviso.tipo === 'PERDA'
            ? 'PERDA'
            : aviso.tipo === 'ZERADO'
              ? 'ESTOQUE_ZERADO'
              : 'ESTOQUE_ACABANDO',
        titulo: m.titulo,
        detalhe: m.corpo,
        url: `/estoque/itens/${encodeURIComponent(aviso.itemId)}`,
      };
    }
    case 'MetaBatida': {
      const nome = NOME_META[dados.tipo as TipoMeta];
      if (!nome) return null;
      return {
        tipo: 'META_BATIDA',
        titulo: 'Meta batida!',
        detalhe: `${nome} ${dados.periodo === 'SEMANA' ? 'na semana' : 'no dia'}`,
        url: '/metas',
      };
    }
    case 'PedidoCancelado': {
      const numero =
        typeof dados.mesaId === 'string' ? mesas.get(dados.mesaId) : undefined;
      return {
        tipo: 'PEDIDO_CANCELADO',
        titulo: 'Pedido cancelado',
        detalhe: numero === undefined ? 'Mesa removida' : `Mesa ${numero}`,
        url: '/',
      };
    }
    default:
      return null;
  }
}
