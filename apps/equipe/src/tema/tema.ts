import type { Papel } from '../api/tipos'

/**
 * Tema claro/escuro: só o gerente escolhe [spec §5.6]. Cozinha e garçom
 * ficam sempre no escuro. A escolha fica no aparelho; o papel do último
 * login também, para aplicar o tema antes do /eu responder (sem piscar).
 */
export type PreferenciaTema = 'claro' | 'escuro' | 'auto'
export type Tema = 'claro' | 'escuro'

const CHAVE_TEMA = 'equipe:tema'
const CHAVE_PAPEL = 'equipe:ultimo-papel'
const PREFERENCIAS: readonly PreferenciaTema[] = ['claro', 'escuro', 'auto']
const PAPEIS: readonly Papel[] = ['DONO', 'GARCOM', 'COZINHA']

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

function gravar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    // Aba privada ou armazenamento bloqueado: vale só nesta visita.
  }
}

export function lerPreferencia(): PreferenciaTema {
  const valor = ler(CHAVE_TEMA)
  return PREFERENCIAS.find((p) => p === valor) ?? 'auto'
}

export function salvarPreferencia(p: PreferenciaTema): void {
  gravar(CHAVE_TEMA, p)
}

export function lembrarPapel(papel: Papel): void {
  gravar(CHAVE_PAPEL, papel)
}

export function lerUltimoPapel(): Papel | null {
  const valor = ler(CHAVE_PAPEL)
  return PAPEIS.find((p) => p === valor) ?? null
}

function sistemaClaro(): boolean {
  try {
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false
  } catch {
    return false
  }
}

/** Aplica no <html> o tema de quem está (ou estava por último) logado. */
export function aplicarTema(papel: Papel | null): Tema {
  const p = lerPreferencia()
  const tema: Tema = papel !== 'DONO' ? 'escuro' : p === 'auto' ? (sistemaClaro() ? 'claro' : 'escuro') : p
  document.documentElement.dataset.tema = tema
  return tema
}
