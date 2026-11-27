/** Maior quadrado no centro da imagem (origem e lado, em pixels da original). */
export function recorteQuadrado(largura: number, altura: number): { sx: number; sy: number; lado: number } {
  const lado = Math.min(largura, altura)
  return { sx: Math.round((largura - lado) / 2), sy: Math.round((altura - lado) / 2), lado }
}
