import {
  inicioDaSemanaDeServico,
  inicioDoDiaDeServico,
} from '../comum/dia-servico';

export type PeriodoNegocio = 'DIA' | 'SEMANA' | 'MES' | 'TRIMESTRE';
export type SelecaoPeriodo =
  { periodo: PeriodoNegocio } | { de: string; ate: string };
export type Granularidade = 'HORA' | 'DIA' | 'SEMANA';
export type Intervalo = { inicio: Date; fim: Date };

/** Período que o gerente não pode ver (a mensagem vai para a tela). */
export class ErroPeriodo extends Error {}

const DIA_MS = 24 * 60 * 60 * 1000;
/** 05:00 em São Paulo = 08:00Z (sem horário de verão desde 2019). */
const VIRADA_UTC = 8;
const MAX_DIAS = 366;
const DIAS_TRIMESTRE = 90;

const menosDias = (data: Date, dias: number) =>
  new Date(data.getTime() - dias * DIA_MS);
const menosIntervalo = (i: Intervalo, dias: number): Intervalo => ({
  inicio: menosDias(i.inicio, dias),
  fim: menosDias(i.fim, dias),
});
const minimo = (a: Date, b: Date) => (a < b ? a : b);

/** Início (05:00 SP) do dia de serviço `AAAA-MM-DD`; erro se a data não existe. */
function inicioDaData(texto: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!m) throw new ErroPeriodo('Data inválida');
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const data = new Date(Date.UTC(ano, mes, dia, VIRADA_UTC));
  if (data.getUTCMonth() !== mes || data.getUTCDate() !== dia) {
    throw new ErroPeriodo('Data inválida');
  }
  return data;
}

/** O mesmo instante um mês antes (dia 31 que não existe transborda; quem chama limita). */
function mesAntes(data: Date): Date {
  return new Date(
    Date.UTC(
      data.getUTCFullYear(),
      data.getUTCMonth() - 1,
      data.getUTCDate(),
      data.getUTCHours(),
      data.getUTCMinutes(),
      data.getUTCSeconds(),
      data.getUTCMilliseconds(),
    ),
  );
}

function granularidadeDe(i: Intervalo): Granularidade {
  const dias = (i.fim.getTime() - i.inicio.getTime()) / DIA_MS;
  if (dias <= 2) return 'HORA';
  if (dias <= 92) return 'DIA';
  return 'SEMANA';
}

/**
 * Período escolhido no painel e o período de comparação [spec §5.2]. Em
 * andamento, o anterior é cortado no mesmo ponto já decorrido. Fim exclusivo.
 */
export function intervaloNegocio(
  sel: SelecaoPeriodo,
  agora: Date,
): { atual: Intervalo; anterior: Intervalo; granularidade: Granularidade } {
  const hoje = inicioDoDiaDeServico(agora);
  let atual: Intervalo;
  let anterior: Intervalo;

  if ('de' in sel) {
    const ate = inicioDaData(sel.ate);
    const deEscolhido = inicioDaData(sel.de);
    if (deEscolhido > ate) {
      throw new ErroPeriodo('A data inicial vem depois da final');
    }
    // De madrugada (00:00–04:59) o dia de serviço ainda é ontem, mas "hoje"
    // no calendário vale: a data de hoje vira o dia de serviço em andamento.
    const hojeCalendario = inicioDoDiaDeServico(
      new Date(agora.getTime() + 5 * 60 * 60 * 1000),
    );
    if (ate > hojeCalendario) throw new ErroPeriodo('Escolha datas até hoje');
    const de = minimo(deEscolhido, hoje);
    const dias =
      Math.round((ate.getTime() - deEscolhido.getTime()) / DIA_MS) + 1;
    if (dias > MAX_DIAS) {
      throw new ErroPeriodo(`Escolha no máximo ${MAX_DIAS} dias`);
    }
    atual = { inicio: de, fim: minimo(menosDias(ate, -1), agora) };
    anterior = menosIntervalo(atual, dias);
  } else if (sel.periodo === 'DIA') {
    atual = { inicio: hoje, fim: agora };
    anterior = menosIntervalo(atual, 1);
  } else if (sel.periodo === 'SEMANA') {
    atual = { inicio: inicioDaSemanaDeServico(agora), fim: agora };
    anterior = menosIntervalo(atual, 7);
  } else if (sel.periodo === 'MES') {
    // `hoje` é 08:00Z do dia de serviço: os campos UTC são o dia em São Paulo.
    const ano = hoje.getUTCFullYear();
    const mes = hoje.getUTCMonth();
    atual = {
      inicio: new Date(Date.UTC(ano, mes, 1, VIRADA_UTC)),
      fim: agora,
    };
    anterior = {
      inicio: new Date(Date.UTC(ano, mes - 1, 1, VIRADA_UTC)),
      fim: minimo(mesAntes(agora), atual.inicio),
    };
  } else {
    atual = { inicio: menosDias(hoje, DIAS_TRIMESTRE - 1), fim: agora };
    anterior = menosIntervalo(atual, DIAS_TRIMESTRE);
  }

  return { atual, anterior, granularidade: granularidadeDe(atual) };
}
