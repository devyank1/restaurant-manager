import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

/** Menor cabeçalho de JPEG que o servidor aceita (começa com FF D8 FF). */
const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff,
  0xd9,
]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

type Eu = { id: string; fotoVersao: number | null };

describe('foto de perfil', () => {
  let t: AppTeste;
  let dono: string;
  let ana: string;
  let donoId: string;

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
    ana = await loginComo(t.app, 'ana@demo.com');
    donoId = (
      await t.prisma.usuario.findUniqueOrThrow({
        where: { email: 'dono@demo.com' },
      })
    ).id;
  });

  afterAll(async () => {
    await t.prisma.restaurante.deleteMany({ where: { slug: 'outro-foto' } });
    await t.fechar();
  });

  const http = () => request(t.app.getHttpServer());
  const enviar = (cookie: string, corpo: Buffer) =>
    http()
      .put('/equipe/eu/foto')
      .set('Cookie', cookie)
      .set('Content-Type', 'image/jpeg')
      .send(corpo);

  it('envia, lê e remove a foto', async () => {
    const r = await enviar(dono, JPEG).expect(200);
    expect((r.body as Eu).fotoVersao).toBe(1);
    expect(
      ((await http().get('/equipe/eu').set('Cookie', dono)).body as Eu)
        .fotoVersao,
    ).toBe(1);

    const foto = await http()
      .get(`/equipe/usuarios/${donoId}/foto`)
      .set('Cookie', ana)
      .buffer(true)
      .parse((res, pronto) => {
        const partes: Buffer[] = [];
        res.on('data', (p: Buffer) => partes.push(p));
        res.on('end', () => pronto(null, Buffer.concat(partes)));
      })
      .expect(200);
    expect(foto.headers['content-type']).toBe('image/jpeg');
    expect(foto.headers['cache-control']).toBe(
      'private, max-age=31536000, immutable',
    );
    expect(Buffer.compare(foto.body as Buffer, JPEG)).toBe(0);

    const segunda = await enviar(dono, JPEG).expect(200);
    expect((segunda.body as Eu).fotoVersao).toBe(2);

    const sem = await http()
      .delete('/equipe/eu/foto')
      .set('Cookie', dono)
      .expect(200);
    expect((sem.body as Eu).fotoVersao).toBeNull();
    await http()
      .get(`/equipe/usuarios/${donoId}/foto`)
      .set('Cookie', ana)
      .expect(404);

    // Nova foto depois de remover: versão nova, o cache não mostra a antiga.
    expect(((await enviar(dono, JPEG).expect(200)).body as Eu).fotoVersao).toBe(
      3,
    );
    const painel = await http().get('/equipe/painel').set('Cookie', dono);
    expect(painel.status).toBe(200);
  });

  it('PNG dá 422', async () => {
    const r = await enviar(ana, PNG).expect(422);
    expect((r.body as { mensagem: string }).mensagem).toBe(
      'Envie uma imagem JPEG',
    );
  });

  it('mais de 200 KB dá 413', async () => {
    const grande = Buffer.concat([JPEG, Buffer.alloc(201 * 1024)]);
    await enviar(ana, grande).expect(413);
  });

  it('foto de outro restaurante dá 404', async () => {
    const outro = await t.prisma.restaurante.create({
      data: { nome: 'Outro', slug: 'outro-foto' },
    });
    const alheio = await t.prisma.usuario.create({
      data: {
        restauranteId: outro.id,
        nome: 'Zé',
        email: 'ze@outro-foto.com',
        senhaHash: 'x',
        papel: 'GARCOM',
        foto: JPEG,
        fotoVersao: 1,
      },
    });
    await http()
      .get(`/equipe/usuarios/${alheio.id}/foto`)
      .set('Cookie', dono)
      .expect(404);
  });

  it('sem login dá 401', async () => {
    await http()
      .put('/equipe/eu/foto')
      .set('Content-Type', 'image/jpeg')
      .send(JPEG)
      .expect(401);
    await http().get(`/equipe/usuarios/${donoId}/foto`).expect(401);
    await http().delete('/equipe/eu/foto').expect(401);
  });
});
