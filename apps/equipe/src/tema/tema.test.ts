import { afterEach, describe, expect, it, vi } from 'vitest'
import { aplicarTema, lembrarPapel, lerPreferencia, lerUltimoPapel, salvarPreferencia } from './tema'

const sistemaClaro = (claro: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: claro && q.includes('light'), media: q }))

describe('tema', () => {
  afterEach(() => vi.restoreAllMocks())

  it('garçom vê escuro mesmo com preferência claro', () => {
    salvarPreferencia('claro')
    expect(aplicarTema('GARCOM')).toBe('escuro')
    expect(document.documentElement.dataset.tema).toBe('escuro')
  })

  it('gerente com claro vê claro', () => {
    salvarPreferencia('claro')
    expect(aplicarTema('DONO')).toBe('claro')
    expect(document.documentElement.dataset.tema).toBe('claro')
  })

  it('sem papel conhecido fica escuro', () => {
    salvarPreferencia('claro')
    expect(aplicarTema(null)).toBe('escuro')
  })

  it('auto segue o sistema', () => {
    salvarPreferencia('auto')
    sistemaClaro(true)
    expect(aplicarTema('DONO')).toBe('claro')
    sistemaClaro(false)
    expect(aplicarTema('DONO')).toBe('escuro')
  })

  it('preferência inválida ou storage quebrado vira auto', () => {
    localStorage.setItem('equipe:tema', 'rosa')
    expect(lerPreferencia()).toBe('auto')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(lerPreferencia()).toBe('auto')
    expect(lerUltimoPapel()).toBeNull()
  })

  it('último papel lembrado', () => {
    lembrarPapel('DONO')
    expect(lerUltimoPapel()).toBe('DONO')
  })
})
