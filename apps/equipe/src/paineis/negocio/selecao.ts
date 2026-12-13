import type { Granularidade } from '../../api/tipos'

export type PeriodoNegocio = 'DIA' | 'SEMANA' | 'MES' | 'TRIMESTRE'
export type Selecao = { periodo: PeriodoNegocio } | { de: string; ate: string }

const PERIODOS: readonly PeriodoNegocio[] = ['DIA', 'SEMANA', 'MES', 'TRIMESTRE']

/** Período escolhido, lido da busca da URL; qualquer coisa estranha = hoje. */
export function lerSelecao(busca: string): Selecao {
  const q = new URLSearchParams(busca)
  const de = q.get('de')
  const ate = q.get('ate')
  if (de && ate) return { de, ate }
  const periodo = PERIODOS.find((p) => p === q.get('periodo'))
  return { periodo: periodo ?? 'DIA' }
}

/** Busca da URL (sem "?") para o período; hoje = vazio. */
export function buscaDe(sel: Selecao): string {
  if ('de' in sel) return new URLSearchParams({ de: sel.de, ate: sel.ate }).toString()
  return sel.periodo === 'DIA' ? '' : `periodo=${sel.periodo}`
}

/** "vs. ontem", "vs. mês passado"… */
export function contraQue(sel: Selecao): string {
  if ('de' in sel) return 'vs. período anterior'
  return {
    DIA: 'vs. ontem',
    SEMANA: 'vs. semana passada',
    MES: 'vs. mês passado',
    TRIMESTRE: 'vs. 3 meses antes',
  }[sel.periodo]
}

const horaSP = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' })

/** Rótulo de um balde da série: "20h", "26/11" ou "sem. 23/11". */
export function rotuloBalde(inicioIso: string, g: Granularidade): string {
  const d = new Date(inicioIso)
  if (g === 'HORA') return `${Number(horaSP.format(d))}h`
  // Dia de serviço começa 08:00Z: a data UTC é a data em São Paulo.
  const dia = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  return g === 'DIA' ? dia : `sem. ${dia}`
}
