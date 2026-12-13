import type { Prisma } from '@prisma/client';
import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

type Notificacao = {
  id: string;
  tipo: string;
  titulo: string;
  detalhe: string;
  url: string;
  criadoEm: string;
  nova: boolean;
};
type Notificacoes = { naoVistas: number; itens: Notificacao[] };

const DIA_MS = 24 * 60 * 60 * 1000;
const minAtras = (min: number) => new Date(Date.now() - min * 60_000);

describe('notificações do gerente', () => {
  let t: AppTeste;
  let dono: string;
  let ana: string;
  let mesa: { id: string; numero: number };

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
    ana = await loginComo(t.app, 'ana@demo.com');
    mesa = await t.prisma.mesa.findFirstOrThrow({
      where: { restauranteId: t.restauranteId },
      orderBy: { numero: 'desc' },
    });
  });

  beforeEach(async () => {
    await t.prisma.evento.deleteMany();
    await t.prisma.usuario.updateMany({ data: { notificacoesVistasEm: null } });
  });

  afterAll(() => t.fechar());

  const http = () => request(t.app.getHttpServer());
  const evento = (
    tipo: string,
    dados: Prisma.InputJsonObject,
    criadoEm = minAtras(1),
  ) =>
    t.prisma.evento.create({
      data: { restauranteId: t.restauranteId, tipo, dados, criadoEm },
    });
  const lista = async () =>
    (await http().get('/equipe/notificacoes').set('Cookie', dono).expect(200))
      .body as Notificacoes;

  it('lista os 4 tipos com textos e urls', async () => {
    await evento(
      'EstoqueAcabando',
      { tipo: 'ACABANDO', itemId: 'i-tomate', nome: 'Tomate' },
      minAtras(6),
    );
    await evento(
      'EstoqueAcabando',
      { tipo: 'ZERADO', itemId: 'i-ovo', nome: 'Ovos' },
      minAtras(5),
    );
    await evento(
      'PerdaRegistrada',
      {
        tipo: 'PERDA',
        itemId: 'i-tomate',
        nome: 'Tomate',
        quantidade: 1500,
        unidade: 'G',
        motivo: 'VALIDADE',
      },
      minAtras(4),
    );
    await evento(
      'MetaBatida',
      {
        metaId: 'm1',
        inicio: minAtras(60).toISOString(),
        tipo: 'VALOR',
        periodo: 'DIA',
        alvo: 100000,
      },
      minAtras(3),
    );
    await evento(
      'PedidoCancelado',
      { rodadaId: 'r1', sessaoId: 's1', mesaId: mesa.id, garcomId: 'g' },
      minAtras(2),
    );
    await evento('ChamadoCriado', { chamadoId: 'c1' }, minAtras(1));

    const n = await lista();
    expect(n.naoVistas).toBe(5);
    expect(
      n.itens.map(({ tipo, titulo, detalhe, url, nova }) => ({
        tipo,
        titulo,
        detalhe,
        url,
        nova,
      })),
    ).toEqual([
      {
        tipo: 'PEDIDO_CANCELADO',
        titulo: 'Pedido cancelado',
        detalhe: `Mesa ${mesa.numero}`,
        url: '/',
        nova: true,
      },
      {
        tipo: 'META_BATIDA',
        titulo: 'Meta batida!',
        detalhe: 'Valor vendido no dia',
        url: '/metas',
        nova: true,
      },
      {
        tipo: 'PERDA',
        titulo: 'Perda: 1,5 kg de Tomate',
        detalhe: 'Validade',
        url: '/estoque/itens/i-tomate',
        nova: true,
      },
      {
        tipo: 'ESTOQUE_ZERADO',
        titulo: 'Acabou: Ovos',
        detalhe: 'Marque os pratos como esgotados se precisar',
        url: '/estoque/itens/i-ovo',
        nova: true,
      },
      {
        tipo: 'ESTOQUE_ACABANDO',
        titulo: 'Acabando: Tomate',
        detalhe: 'Está no mínimo',
        url: '/estoque/itens/i-tomate',
        nova: true,
      },
    ]);
  });

  it('mais de 7 dias não aparece', async () => {
    await evento(
      'EstoqueAcabando',
      { tipo: 'ACABANDO', itemId: 'i1', nome: 'Velho' },
      new Date(Date.now() - 8 * DIA_MS),
    );
    await evento('EstoqueAcabando', {
      tipo: 'ACABANDO',
      itemId: 'i2',
      nome: 'Novo',
    });
    const n = await lista();
    expect(n.itens.map((i) => i.titulo)).toEqual(['Acabando: Novo']);
  });

  it('limite de 30', async () => {
    await t.prisma.evento.createMany({
      data: Array.from({ length: 35 }, (_, i) => ({
        restauranteId: t.restauranteId,
        tipo: 'EstoqueAcabando',
        dados: { tipo: 'ACABANDO', itemId: `i${i}`, nome: `Item ${i}` },
        criadoEm: minAtras(i + 1),
      })),
    });
    const n = await lista();
    expect(n.itens).toHaveLength(30);
    expect(n.itens[0].titulo).toBe('Acabando: Item 0');
    expect(n.naoVistas).toBe(30);
  });

  it('vistas zera naoVistas e marca nova=false', async () => {
    await evento(
      'EstoqueAcabando',
      { tipo: 'ACABANDO', itemId: 'i1', nome: 'Tomate' },
      minAtras(2),
    );
    await http()
      .post('/equipe/notificacoes/vistas')
      .set('Cookie', dono)
      .expect(204);
    let n = await lista();
    expect(n.naoVistas).toBe(0);
    expect(n.itens[0].nova).toBe(false);

    await evento(
      'EstoqueAcabando',
      {
        tipo: 'ZERADO',
        itemId: 'i1',
        nome: 'Tomate',
      },
      new Date(Date.now() + 1000),
    );
    n = await lista();
    expect(n.naoVistas).toBe(1);
    expect(n.itens.map((i) => i.nova)).toEqual([true, false]);
  });

  it('garçom recebe 403', async () => {
    await http().get('/equipe/notificacoes').set('Cookie', ana).expect(403);
    await http()
      .post('/equipe/notificacoes/vistas')
      .set('Cookie', ana)
      .expect(403);
  });
});
