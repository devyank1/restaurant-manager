import { describe, expect, it } from 'vitest'
import { linkSuporte } from './suporte'

describe('linkSuporte', () => {
  it('monta o link do WhatsApp com só dígitos e mensagem pronta', () => {
    const link = linkSuporte('+55 98 98711-7793', 'Cantina Demo', 'Carla')
    expect(link).not.toBeNull()
    const url = new URL(link!)
    expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/5598987117793')
    expect(url.searchParams.get('text')).toBe('Olá! Preciso de ajuda com o Cardápio (Cantina Demo, usuário Carla).')
  })

  it('sem número não tem link', () => {
    expect(linkSuporte(undefined, 'Cantina Demo', 'Carla')).toBeNull()
    expect(linkSuporte('', 'Cantina Demo', 'Carla')).toBeNull()
    expect(linkSuporte('  ', 'Cantina Demo', 'Carla')).toBeNull()
  })
})
