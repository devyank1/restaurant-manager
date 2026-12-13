import { ErroPeriodo, intervaloNegocio } from './intervalo-negocio';

// 26/11/2026 21:30 em São Paulo (quinta-feira).
const agora = new Date('2026-11-27T00:30:00Z');
const d = (iso: string) => new Date(iso);

describe('intervaloNegocio', () => {
  it('DIA: hoje até agora, contra ontem até a mesma hora', () => {
    expect(intervaloNegocio({ periodo: 'DIA' }, agora)).toEqual({
      atual: { inicio: d('2026-11-26T08:00:00Z'), fim: agora },
      anterior: {
        inicio: d('2026-11-25T08:00:00Z'),
        fim: d('2026-11-26T00:30:00Z'),
      },
      granularidade: 'HORA',
    });
  });

  it('SEMANA: desde segunda, contra a semana passada até o mesmo ponto', () => {
    expect(intervaloNegocio({ periodo: 'SEMANA' }, agora)).toEqual({
      atual: { inicio: d('2026-11-23T08:00:00Z'), fim: agora },
      anterior: {
        inicio: d('2026-11-16T08:00:00Z'),
        fim: d('2026-11-20T00:30:00Z'),
      },
      granularidade: 'DIA',
    });
  });

  it('MES: desde o dia 1, contra o mês passado até o mesmo dia e hora', () => {
    expect(intervaloNegocio({ periodo: 'MES' }, agora)).toEqual({
      atual: { inicio: d('2026-11-01T08:00:00Z'), fim: agora },
      anterior: {
        inicio: d('2026-10-01T08:00:00Z'),
        fim: d('2026-10-27T00:30:00Z'),
      },
      granularidade: 'DIA',
    });
  });

  it('MES em 31/03: o mês passado é fevereiro inteiro, sem cair em março', () => {
    const r = intervaloNegocio({ periodo: 'MES' }, d('2026-03-31T15:00:00Z'));
    expect(r.anterior).toEqual({
      inicio: d('2026-02-01T08:00:00Z'),
      fim: d('2026-03-01T08:00:00Z'),
    });
  });

  it('MES às 03:00 do dia 1 ainda é o mês anterior (dia de serviço)', () => {
    const r = intervaloNegocio({ periodo: 'MES' }, d('2026-12-01T06:00:00Z'));
    expect(r.atual.inicio).toEqual(d('2026-11-01T08:00:00Z'));
  });

  it('TRIMESTRE: os últimos 90 dias de serviço, contra os 90 antes', () => {
    expect(intervaloNegocio({ periodo: 'TRIMESTRE' }, agora)).toEqual({
      atual: { inicio: d('2026-08-29T08:00:00Z'), fim: agora },
      anterior: {
        inicio: d('2026-05-31T08:00:00Z'),
        fim: d('2026-08-29T00:30:00Z'),
      },
      granularidade: 'DIA',
    });
  });

  it('personalizado de 2 dias: por hora, contra os 2 dias antes', () => {
    expect(
      intervaloNegocio({ de: '2026-11-01', ate: '2026-11-02' }, agora),
    ).toEqual({
      atual: {
        inicio: d('2026-11-01T08:00:00Z'),
        fim: d('2026-11-03T08:00:00Z'),
      },
      anterior: {
        inicio: d('2026-10-30T08:00:00Z'),
        fim: d('2026-11-01T08:00:00Z'),
      },
      granularidade: 'HORA',
    });
  });

  it('personalizado até hoje termina agora', () => {
    const r = intervaloNegocio({ de: '2026-11-20', ate: '2026-11-26' }, agora);
    expect(r.atual).toEqual({ inicio: d('2026-11-20T08:00:00Z'), fim: agora });
    expect(r.anterior.inicio).toEqual(d('2026-11-13T08:00:00Z'));
  });

  it('personalizado de meio ano: por semana', () => {
    expect(
      intervaloNegocio({ de: '2026-01-01', ate: '2026-06-30' }, agora)
        .granularidade,
    ).toBe('SEMANA');
  });

  it.each([
    [{ de: '2026-02-30', ate: '2026-03-01' }, 'Data inválida'],
    [{ de: '01/11/2026', ate: '2026-11-02' }, 'Data inválida'],
    [
      { de: '2026-11-10', ate: '2026-11-09' },
      'A data inicial vem depois da final',
    ],
    [{ de: '2026-11-20', ate: '2026-11-27' }, 'Escolha datas até hoje'],
    [{ de: '2025-01-01', ate: '2026-01-05' }, 'Escolha no máximo 366 dias'],
  ])('%o → %s', (sel, mensagem) => {
    expect(() => intervaloNegocio(sel, agora)).toThrow(ErroPeriodo);
    expect(() => intervaloNegocio(sel, agora)).toThrow(mensagem);
  });

  describe('de madrugada (01:00 de 28/11, ainda o dia de serviço 27/11)', () => {
    const madrugada = new Date('2026-11-28T04:00:00Z');

    it('aceita a data de hoje no calendário como "até"', () => {
      const r = intervaloNegocio(
        { de: '2026-11-20', ate: '2026-11-28' },
        madrugada,
      );
      expect(r.atual).toEqual({
        inicio: d('2026-11-20T08:00:00Z'),
        fim: madrugada,
      });
    });

    it('só a data de hoje vira o dia de serviço em andamento', () => {
      const r = intervaloNegocio(
        { de: '2026-11-28', ate: '2026-11-28' },
        madrugada,
      );
      expect(r.atual).toEqual({
        inicio: d('2026-11-27T08:00:00Z'),
        fim: madrugada,
      });
      expect(r.anterior).toEqual({
        inicio: d('2026-11-26T08:00:00Z'),
        fim: d('2026-11-27T04:00:00Z'),
      });
    });

    it('amanhã continua recusado', () => {
      expect(() =>
        intervaloNegocio({ de: '2026-11-20', ate: '2026-11-29' }, madrugada),
      ).toThrow('Escolha datas até hoje');
    });
  });
});
