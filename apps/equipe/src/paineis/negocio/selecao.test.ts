import { describe, expect, it } from 'vitest'
import { variacao } from '../numeros'
import { buscaDe, lerSelecao } from './selecao'

describe('seleção do período', () => {
  it('lê a busca da URL', () => {
    expect(lerSelecao('')).toEqual({ periodo: 'DIA' })
    expect(lerSelecao('?periodo=MES')).toEqual({ periodo: 'MES' })
    expect(lerSelecao('?periodo=TRIMESTRE')).toEqual({ periodo: 'TRIMESTRE' })
    expect(lerSelecao('?periodo=ANO')).toEqual({ periodo: 'DIA' })
    expect(lerSelecao('?de=2026-11-01&ate=2026-11-02')).toEqual({ de: '2026-11-01', ate: '2026-11-02' })
    expect(lerSelecao('?de=2026-11-01')).toEqual({ periodo: 'DIA' })
  })

  it('monta a busca de volta', () => {
    expect(buscaDe({ periodo: 'DIA' })).toBe('')
    expect(buscaDe({ periodo: 'SEMANA' })).toBe('periodo=SEMANA')
    expect(buscaDe({ de: '2026-11-01', ate: '2026-11-02' })).toBe('de=2026-11-01&ate=2026-11-02')
    for (const sel of [{ periodo: 'MES' as const }, { de: '2026-01-01', ate: '2026-01-31' }]) {
      expect(lerSelecao(`?${buscaDe(sel)}`)).toEqual(sel)
    }
  })

  it('variação contra o período anterior', () => {
    expect(variacao(110, 100)).toEqual({ texto: '+10%', sentido: 'subiu' })
    expect(variacao(95, 100)).toEqual({ texto: '−5%', sentido: 'caiu' })
    expect(variacao(100, 100)).toEqual({ texto: '0%', sentido: 'igual' })
    expect(variacao(5, 0)).toBeNull()
    expect(variacao(null, 100)).toBeNull()
    expect(variacao(100, null)).toBeNull()
  })
})
