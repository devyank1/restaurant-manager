import type { FormaPagamento, StatusItem, StatusRodada } from '@prisma/client';
import request from 'supertest';
import { inicioDoDiaDeServico } from '../src/comum/dia-servico';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

type Numeros = {
  faturamentoCentavos: number;
  mesasAtendidas: number;
  pedidos: number;
  ticketMedioCentavos: number | null;
};
type Negocio = {
  intervalo: { inicio: string; fim: string };
  anterior: { inicio: string; fim: string };
  granularidade: 'HORA' | 'DIA' | 'SEMANA';
  numeros: Numeros;
  numerosAnterior: Numeros;
  mesasAgora: { ocupadas: number; total: number };
  serie: { inicio: string; faturamentoCentavos: number }[];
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
    forma: string;
    faturamentoCentavos: number;
    contas: number;
  }[];
  porHora: { hora: number; rodadas: number }[];
  porDiaSemana: { dia: number; mediaRodadas: number }[];
};
type Recente = {
  id: string;
  nome: string;
  posterUrl: string | null;
  mesa: number;
  quantidade: number;
  precoUnitarioCentavos: number;
  situacao: string;
  confirmadaEm: string;
};

const DIA_MS = 24 * 60 * 60 * 1000;
const minAtras = (min: number) => new Date(Date.now() - min * 60_000);
/** Data do dia de serviço (AAAA-MM-DD) que começa em `inicio` (08:00Z). */
const dataDe = (inicio: Date) => inicio.toISOString().slice(0, 10);

describe('painel do negócio', () => {
  let t: AppTeste;
  let dono: string;
  let ana: string;
  let cozinha: string;
  let mesas: { id: string; numero: number }[];
  let mix: { id: string; posterUrl: string | null; categoria: string };

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
    ana = await loginComo(t.app, 'ana@demo.com');
    cozinha = await loginComo(t.app, 'cozinha@demo.com');
    mesas = await t.prisma.mesa.findMany({
      where: { restauranteId: t.restauranteId },
      orderBy: { numero: 'asc' },
    });
    const p = await t.prisma.prato.findFirstOrThrow({
      where: { nome: 'Mix da Casa' },
      include: { categoria: true },
    });
    mix = { id: p.id, posterUrl: p.posterUrl, categoria: p.categoria.nome };
  });

  beforeEach(async () => {
    await t.prisma.sessaoMesa.deleteMany();
    await t.prisma.evento.deleteMany();
  });

  afterAll(() => t.fechar());

  const http = () => request(t.app.getHttpServer());
  const negocio = async (busca = '') =>
    (
      await http()
        .get(`/equipe/painel/negocio${busca}`)
        .set('Cookie', dono)
        .expect(200)
    ).body as Negocio;

  let proxima = 0;
  const mesa = () => mesas[proxima++ % mesas.length];

  const contaFechada = (
    fechadaEm: Date,
    total: number,
    forma: FormaPagamento = 'PIX',
  ) =>
    t.prisma.sessaoMesa.create({
      data: {
        restauranteId: t.restauranteId,
        mesaId: mesa().id,
        status: 'FECHADA',
        fechadaEm,
        totalCentavos: total,
        subtotalCentavos: total,
        formaPagamento: forma,
      },
    });

  /** Sessão aberta com uma rodada. */
  const rodada = async (o: {
    confirmadaEm?: Date;
    status?: StatusRodada;
    pratoId?: string;
    nome?: string;
    quantidade?: number;
    preco?: number;
    itemStatus?: StatusItem;
    mesaId?: string;
  }) => {
    const sessao = await t.prisma.sessaoMesa.create({
      data: { restauranteId: t.restauranteId, mesaId: o.mesaId ?? mesa().id },
    });
    return t.prisma.rodada.create({
      data: {
        restauranteId: t.restauranteId,
        sessaoId: sessao.id,
        dispositivoId: 'teste',
        status: o.status ?? 'CONFIRMADA',
        totalCentavos: 1000,
        confirmadaEm: o.confirmadaEm ?? minAtras(1),
        itens: {
          create: {
            restauranteId: t.restauranteId,
            pratoId: o.pratoId ?? mix.id,
            nome: o.nome ?? 'Mix da Casa',
            resumoOpcoes: '',
            selecao: {},
            observacao: '',
            quantidade: o.quantidade ?? 1,
            precoUnitarioCentavos: o.preco ?? 1000,
            status: o.itemStatus ?? 'NA_FILA',
          },
        },
      },
      include: { itens: true },
    });
  };

  it('números do dia e comparação com ontem', async () => {
    await contaFechada(minAtras(1), 10000, 'PIX');
    await contaFechada(minAtras(2), 5000, 'CARTAO');
    await contaFechada(new Date(minAtras(1).getTime() - DIA_MS), 3000);
    await rodada({});
    await rodada({});
    await rodada({});
    const n = await negocio();
    expect(n.granularidade).toBe('HORA');
    expect(n.numeros).toEqual({
      faturamentoCentavos: 15000,
      mesasAtendidas: 2,
      pedidos: 3,
      ticketMedioCentavos: 7500,
    });
    expect(n.numerosAnterior).toMatchObject({
      faturamentoCentavos: 3000,
      mesasAtendidas: 1,
    });
    expect(n.porPagamento).toEqual(
      expect.arrayContaining([
        { forma: 'PIX', faturamentoCentavos: 10000, contas: 1 },
        { forma: 'CARTAO', faturamentoCentavos: 5000, contas: 1 },
      ]),
    );
    expect(n.porPagamento).toHaveLength(2);
    expect(n.porHora.reduce((s, h) => s + h.rodadas, 0)).toBe(3);
    expect(n.porDiaSemana).toHaveLength(7);
  });

  it('sem contas: ticket médio nulo e série zerada', async () => {
    const n = await negocio();
    expect(n.numeros).toEqual({
      faturamentoCentavos: 0,
      mesasAtendidas: 0,
      pedidos: 0,
      ticketMedioCentavos: null,
    });
    expect(n.serie.length).toBeGreaterThan(0);
    expect(n.serie.every((b) => b.faturamentoCentavos === 0)).toBe(true);
  });

  it('conta fechada às 02:00 conta no dia de serviço anterior', async () => {
    const hoje = inicioDoDiaDeServico(new Date());
    const d = new Date(hoje.getTime() - 5 * DIA_MS);
    // 02:00 em SP do dia D = 05:00Z, ainda é a noite do dia D-1.
    await contaFechada(new Date(d.getTime() - 3 * 60 * 60 * 1000), 4200);
    const de = dataDe(new Date(d.getTime() - 2 * DIA_MS));
    const n = await negocio(`?de=${de}&ate=${dataDe(d)}`);
    expect(n.granularidade).toBe('DIA');
    expect(n.serie.map((b) => b.faturamentoCentavos)).toEqual([0, 4200, 0]);
    expect(n.serie[1].inicio).toBe(
      new Date(d.getTime() - DIA_MS).toISOString(),
    );
  });

  it('série da semana cobre do início da semana até hoje', async () => {
    const n = await negocio('?periodo=SEMANA');
    const inicio = new Date(n.intervalo.inicio).getTime();
    const hoje = inicioDoDiaDeServico(new Date()).getTime();
    expect(n.granularidade).toBe('DIA');
    expect(n.serie).toHaveLength((hoje - inicio) / DIA_MS + 1);
    expect(n.serie[0].inicio).toBe(n.intervalo.inicio);
  });

  it('mais pedidos com foto, categoria e prato apagado', async () => {
    await rodada({ quantidade: 3, preco: 2000 });
    await rodada({
      pratoId: '00000000-0000-0000-0000-000000000000',
      nome: 'Prato antigo',
      quantidade: 1,
      preco: 500,
    });
    const n = await negocio();
    expect(n.maisPedidos[0]).toEqual({
      pratoId: mix.id,
      nome: 'Mix da Casa',
      posterUrl: mix.posterUrl,
      categoria: mix.categoria,
      quantidade: 3,
      vendasCentavos: 6000,
    });
    expect(n.maisPedidos[1]).toMatchObject({
      nome: 'Prato antigo',
      posterUrl: null,
      categoria: 'Outros',
    });
    expect(n.porCategoria).toEqual([
      { categoria: mix.categoria, vendasCentavos: 6000, itens: 3 },
      { categoria: 'Outros', vendasCentavos: 500, itens: 1 },
    ]);
  });

  it('rodada cancelada não conta em pedidos nem em vendas', async () => {
    await rodada({ quantidade: 1 });
    await rodada({ status: 'CANCELADA', quantidade: 5 });
    const n = await negocio();
    expect(n.numeros.pedidos).toBe(1);
    expect(n.maisPedidos).toHaveLength(1);
    expect(n.maisPedidos[0].quantidade).toBe(1);
  });

  it('recentes: 8 mais novos, cancelado aparece como CANCELADO, com o número da mesa', async () => {
    for (let i = 10; i >= 1; i--) {
      await rodada({ confirmadaEm: minAtras(i), itemStatus: 'EM_PREPARO' });
    }
    const m = mesas[0];
    const cancelada = await rodada({
      confirmadaEm: minAtras(0.5),
      status: 'CANCELADA',
      mesaId: m.id,
      quantidade: 2,
    });
    const r = (
      await http()
        .get('/equipe/painel/recentes')
        .set('Cookie', dono)
        .expect(200)
    ).body as Recente[];
    expect(r).toHaveLength(8);
    expect(r[0]).toMatchObject({
      id: cancelada.itens[0].id,
      nome: 'Mix da Casa',
      posterUrl: mix.posterUrl,
      mesa: m.numero,
      quantidade: 2,
      precoUnitarioCentavos: 1000,
      situacao: 'CANCELADO',
    });
    expect(r[1].situacao).toBe('EM_PREPARO');
    const datas = r.map((x) => x.confirmadaEm);
    expect([...datas].sort().reverse()).toEqual(datas);
  });

  it('mesas agora', async () => {
    await rodada({});
    const n = await negocio();
    expect(n.mesasAgora).toEqual({ ocupadas: 1, total: mesas.length });
  });

  it('período inválido dá 422 com mensagem', async () => {
    const r = await http()
      .get('/equipe/painel/negocio?de=2026-02-30&ate=2026-03-01')
      .set('Cookie', dono)
      .expect(422);
    expect((r.body as { mensagem: string }).mensagem).toBe('Data inválida');
    await http()
      .get('/equipe/painel/negocio?de=2026-02-01')
      .set('Cookie', dono)
      .expect(422);
    await http()
      .get('/equipe/painel/negocio?periodo=ANO')
      .set('Cookie', dono)
      .expect(422);
  });

  it('garçom e cozinha recebem 403', async () => {
    for (const quem of [ana, cozinha]) {
      await http()
        .get('/equipe/painel/negocio')
        .set('Cookie', quem)
        .expect(403);
      await http()
        .get('/equipe/painel/recentes')
        .set('Cookie', quem)
        .expect(403);
    }
  });
});
