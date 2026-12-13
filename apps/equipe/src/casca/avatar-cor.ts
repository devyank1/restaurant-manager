/** Iniciais do nome (até 2 letras). */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  const letras = partes.length > 1 ? [partes[0], partes[partes.length - 1]] : partes
  return letras.map((p) => p[0]?.toUpperCase() ?? '').join('').slice(0, 2)
}

/** Cor da paleta categórica (1 a 6) escolhida pelo texto: a mesma pessoa tem sempre a mesma cor. */
export function corDe(texto: string): number {
  let h = 0
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (h % 6) + 1
}
