/** Link do WhatsApp do suporte (o dev), com mensagem pronta; null sem número. */
export function linkSuporte(numero: string | undefined, restaurante: string, usuario: string): string | null {
  const digitos = (numero ?? '').replace(/\D/g, '')
  if (!digitos) return null
  const texto = `Olá! Preciso de ajuda com o Cardápio (${restaurante}, usuário ${usuario}).`
  return `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`
}

/** Número do suporte vindo do build (VITE_SUPORTE_WHATSAPP). */
export const numeroSuporte = (): string | undefined => import.meta.env.VITE_SUPORTE_WHATSAPP as string | undefined
