// Fronteira dos gráficos: as telas só conhecem estes tipos. Trocar o desenho
// (por exemplo, por Recharts) não muda quem usa.
export type Ponto = { rotulo: string; valor: number }

export type PropsGrafico = {
  titulo: string
  dados: Ponto[]
  formatar: (n: number) => string
  /** Texto curto para o eixo (padrão: formatar). */
  formatarEixo?: (n: number) => string
}

/** Teto "redondo" para o eixo: 1, 2 ou 5 × 10^n. */
export function tetoRedondo(maior: number): number {
  if (maior <= 0) return 1
  const ordem = 10 ** Math.floor(Math.log10(maior))
  for (const m of [1, 2, 5, 10]) if (m * ordem >= maior) return m * ordem
  return 10 * ordem
}

/** Índices que ganham rótulo no eixo X (no máximo `max`, distribuídos). */
export function indicesDoEixo(n: number, max = 7): Set<number> {
  const passo = Math.max(1, Math.ceil(n / max))
  const r = new Set<number>()
  for (let i = 0; i < n; i += passo) r.add(i)
  return r
}

export const semDados = (dados: Ponto[]) => dados.length === 0 || dados.every((d) => d.valor <= 0)
