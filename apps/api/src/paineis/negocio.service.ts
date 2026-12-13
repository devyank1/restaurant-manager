import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  inicioDaSemanaDeServico,
  inicioDoDiaDeServico,
} from '../comum/dia-servico';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  ErroPeriodo,
  intervaloNegocio,
  type Granularidade,
  type Intervalo,
  type SelecaoPeriodo,
} from './intervalo-negocio';
import type {
  ItemRecente,
  NumerosNegocio,
  PainelNegocio,
} from './paineis.types';

const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;
const PASSO_MS: Record<Granularidade, number> = {
  HORA: HORA_MS,
  DIA: DIA_MS,
  SEMANA: 7 * DIA_MS,
};
const PASSO_SQL: Record<Granularidade, string> = {
  HORA: '1 hour',
  DIA: '1 day',
  SEMANA: '7 days',
};
const MAIS_PEDIDOS = 5;
const RECENTES = 8;
const DIAS_MEDIA_SEMANA = 28;
/** Categoria de item cujo prato foi apagado do cardápio. */
const SEM_CATEGORIA = 'Outros';

const horaSP = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  hourCycle: 'h23',
});

/** Instante no SQL cru: texto ISO convertido para o timestamp UTC do Prisma. */
const ts = (d: Date) => d.toISOString();

function confirmadasEm(i: Intervalo): Prisma.RodadaWhereInput {
  return {
    status: 'CONFIRMADA',
    confirmadaEm: { gte: i.inicio, lt: i.fim },
  };
}

function fechadasEm(i: Intervalo): Prisma.SessaoMesaWhereInput {
  return { status: 'FECHADA', fechadaEm: { gte: i.inicio, lt: i.fim } };
}

/** Números do negócio por período escolhido [spec painel-gerente §5.2–5.3]. */
@Injectable()
export class NegocioService {
  constructor(private readonly prisma: PrismaService) {}

  async negocio(
    sel: SelecaoPeriodo,
    usuario: UsuarioToken,
    agora = new Date(),
  ): Promise<PainelNegocio> {
    exigirDono(usuario);
    const r = usuario.restauranteId;
    let periodo: ReturnType<typeof intervaloNegocio>;
    try {
      periodo = intervaloNegocio(sel, agora);
    } catch (erro) {
      if (erro instanceof ErroPeriodo) {
        throw new UnprocessableEntityException({ mensagem: erro.message });
      }
      throw erro;
    }
    const { atual, anterior, granularidade } = periodo;
    const [
      numeros,
      numerosAnterior,
      mesasAgora,
      serie,
      vendas,
      porPagamento,
      porHora,
      porDiaSemana,
    ] = await Promise.all([
      this.numeros(r, atual),
      this.numeros(r, anterior),
      this.mesasAgora(r),
      this.serie(r, atual, granularidade),
      this.vendas(r, atual),
      this.porPagamento(r, atual),
      this.porHora(r, atual),
      this.porDiaSemana(r, agora),
    ]);
    return {
      intervalo: { inicio: ts(atual.inicio), fim: ts(atual.fim) },
      anterior: { inicio: ts(anterior.inicio), fim: ts(anterior.fim) },
      granularidade,
      numeros,
      numerosAnterior,
      mesasAgora,
      serie,
      ...vendas,
      porPagamento,
      porHora,
      porDiaSemana,
    };
  }

  /** Os últimos itens confirmados, com a situação na produção. */
  async recentes(usuario: UsuarioToken): Promise<ItemRecente[]> {
    exigirDono(usuario);
    const itens = await this.prisma.itemRodada.findMany({
      where: {
        restauranteId: usuario.restauranteId,
        rodada: { confirmadaEm: { not: null } },
      },
      orderBy: [{ rodada: { confirmadaEm: 'desc' } }, { id: 'desc' }],
      take: RECENTES,
      include: {
        rodada: {
          select: {
            status: true,
            confirmadaEm: true,
            sessao: { select: { mesa: { select: { numero: true } } } },
          },
        },
      },
    });
    const pratos = await this.pratos(itens.map((i) => i.pratoId));
    return itens.map((i) => ({
      id: i.id,
      nome: i.nome,
      posterUrl: pratos.get(i.pratoId)?.posterUrl ?? null,
      mesa: i.rodada.sessao.mesa.numero,
      quantidade: i.quantidade,
      precoUnitarioCentavos: i.precoUnitarioCentavos,
      situacao: i.rodada.status === 'CANCELADA' ? 'CANCELADO' : i.status,
      confirmadaEm: ts(i.rodada.confirmadaEm!),
    }));
  }

  // ---------- Partes ----------

  private async numeros(r: string, i: Intervalo): Promise<NumerosNegocio> {
    const [contas, pedidos] = await Promise.all([
      this.prisma.sessaoMesa.aggregate({
        where: { restauranteId: r, ...fechadasEm(i) },
        _sum: { totalCentavos: true },
        _count: { _all: true },
      }),
      this.prisma.rodada.count({
        where: { restauranteId: r, ...confirmadasEm(i) },
      }),
    ]);
    const faturamentoCentavos = contas._sum.totalCentavos ?? 0;
    const mesasAtendidas = contas._count._all;
    return {
      faturamentoCentavos,
      mesasAtendidas,
      pedidos,
      ticketMedioCentavos:
        mesasAtendidas > 0
          ? Math.round(faturamentoCentavos / mesasAtendidas)
          : null,
    };
  }

  private async mesasAgora(r: string) {
    const [abertas, total] = await Promise.all([
      this.prisma.sessaoMesa.findMany({
        where: { restauranteId: r, status: 'ABERTA' },
        select: { mesaId: true },
        distinct: ['mesaId'],
      }),
      this.prisma.mesa.count({ where: { restauranteId: r } }),
    ]);
    return { ocupadas: abertas.length, total };
  }

  /** Faturamento por balde (agregado no banco), com os baldes vazios em zero. */
  private async serie(r: string, i: Intervalo, g: Granularidade) {
    const origem =
      g === 'SEMANA' ? inicioDaSemanaDeServico(i.inicio) : i.inicio;
    const linhas = await this.prisma.$queryRaw<
      { balde: Date; total: bigint | null }[]
    >`
      SELECT date_bin(${PASSO_SQL[g]}::interval, "fechadaEm",
               ${ts(origem)}::timestamptz AT TIME ZONE 'UTC') AS balde,
             SUM("totalCentavos")::bigint AS total
      FROM "SessaoMesa"
      WHERE "restauranteId" = ${r}
        AND status = 'FECHADA'
        AND "fechadaEm" >= ${ts(i.inicio)}::timestamptz AT TIME ZONE 'UTC'
        AND "fechadaEm" <  ${ts(i.fim)}::timestamptz AT TIME ZONE 'UTC'
      GROUP BY balde`;
    const porBalde = new Map(
      linhas.map((l) => [l.balde.getTime(), Number(l.total ?? 0)]),
    );
    const serie: PainelNegocio['serie'] = [];
    for (let t = origem.getTime(); t < i.fim.getTime(); t += PASSO_MS[g]) {
      serie.push({
        inicio: new Date(t).toISOString(),
        faturamentoCentavos: porBalde.get(t) ?? 0,
      });
    }
    return serie;
  }

  /** Mais pedidos e vendas por categoria: itens de rodadas confirmadas. */
  private async vendas(r: string, i: Intervalo) {
    const linhas = await this.prisma.$queryRaw<
      {
        pratoId: string;
        nome: string;
        quantidade: bigint;
        vendas: bigint;
      }[]
    >`
      SELECT i."pratoId",
             MIN(i.nome) AS nome,
             SUM(i.quantidade)::bigint AS quantidade,
             SUM(i.quantidade * i."precoUnitarioCentavos")::bigint AS vendas
      FROM "ItemRodada" i
      JOIN "Rodada" ro ON ro.id = i."rodadaId"
      WHERE ro."restauranteId" = ${r}
        AND ro.status = 'CONFIRMADA'
        AND ro."confirmadaEm" >= ${ts(i.inicio)}::timestamptz AT TIME ZONE 'UTC'
        AND ro."confirmadaEm" <  ${ts(i.fim)}::timestamptz AT TIME ZONE 'UTC'
      GROUP BY i."pratoId"`;
    const pratos = await this.pratos(linhas.map((l) => l.pratoId));
    const itens = linhas.map((l) => {
      const prato = pratos.get(l.pratoId);
      return {
        pratoId: l.pratoId,
        nome: prato?.nome ?? l.nome,
        posterUrl: prato?.posterUrl ?? null,
        categoria: prato?.categoria ?? SEM_CATEGORIA,
        quantidade: Number(l.quantidade),
        vendasCentavos: Number(l.vendas),
      };
    });
    const maisPedidos = [...itens]
      .sort(
        (a, b) =>
          b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'),
      )
      .slice(0, MAIS_PEDIDOS);
    const categorias = new Map<string, { vendas: number; itens: number }>();
    for (const it of itens) {
      const c = categorias.get(it.categoria) ?? { vendas: 0, itens: 0 };
      c.vendas += it.vendasCentavos;
      c.itens += it.quantidade;
      categorias.set(it.categoria, c);
    }
    const porCategoria = [...categorias.entries()]
      .map(([categoria, c]) => ({
        categoria,
        vendasCentavos: c.vendas,
        itens: c.itens,
      }))
      .sort((a, b) => b.vendasCentavos - a.vendasCentavos);
    return { maisPedidos, porCategoria };
  }

  private async porPagamento(r: string, i: Intervalo) {
    const linhas = await this.prisma.sessaoMesa.groupBy({
      by: ['formaPagamento'],
      where: { restauranteId: r, ...fechadasEm(i) },
      _sum: { totalCentavos: true },
      _count: { _all: true },
    });
    return linhas
      .filter((l) => l.formaPagamento !== null)
      .map((l) => ({
        forma: l.formaPagamento!,
        faturamentoCentavos: l._sum.totalCentavos ?? 0,
        contas: l._count._all,
      }))
      .sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos);
  }

  /** Rodadas por hora do relógio em SP (só horas com movimento). */
  private async porHora(r: string, i: Intervalo) {
    const rodadas = await this.prisma.rodada.findMany({
      where: { restauranteId: r, ...confirmadasEm(i) },
      select: { confirmadaEm: true },
    });
    const conta = new Map<number, number>();
    for (const { confirmadaEm } of rodadas) {
      if (!confirmadaEm) continue;
      const h = Number(horaSP.format(confirmadaEm));
      conta.set(h, (conta.get(h) ?? 0) + 1);
    }
    return [...conta.entries()]
      .sort(([a], [b]) => a - b)
      .map(([hora, n]) => ({ hora, rodadas: n }));
  }

  /** Média de rodadas por dia da semana nos 28 dias de serviço anteriores. */
  private async porDiaSemana(r: string, agora: Date) {
    const hoje = inicioDoDiaDeServico(agora);
    const desde = new Date(hoje.getTime() - DIAS_MEDIA_SEMANA * DIA_MS);
    const rodadas = await this.prisma.rodada.findMany({
      where: {
        restauranteId: r,
        ...confirmadasEm({ inicio: desde, fim: hoje }),
      },
      select: { confirmadaEm: true },
    });
    const conta = [0, 0, 0, 0, 0, 0, 0];
    for (const { confirmadaEm } of rodadas) {
      if (!confirmadaEm) continue;
      // 05:00 em SP = 08:00Z do mesmo dia: getUTCDay é o dia da semana em SP.
      conta[inicioDoDiaDeServico(confirmadaEm).getUTCDay()] += 1;
    }
    const semanas = DIAS_MEDIA_SEMANA / 7;
    return conta.map((n, dia) => ({
      dia,
      mediaRodadas: Math.round((10 * n) / semanas) / 10,
    }));
  }

  /** Prato atual (nome, foto, categoria) por id; prato apagado fica de fora. */
  private async pratos(ids: string[]) {
    const unicos = [...new Set(ids)];
    const pratos = unicos.length
      ? await this.prisma.prato.findMany({
          where: { id: { in: unicos } },
          select: {
            id: true,
            nome: true,
            posterUrl: true,
            categoria: { select: { nome: true } },
          },
        })
      : [];
    return new Map(
      pratos.map((p) => [
        p.id,
        { nome: p.nome, posterUrl: p.posterUrl, categoria: p.categoria.nome },
      ]),
    );
  }
}
