import { describe, expect, it } from 'vitest'
import { recorteQuadrado } from './recorte'

describe('recorte quadrado no centro', () => {
  it('foto deitada corta as laterais', () => {
    expect(recorteQuadrado(400, 300)).toEqual({ sx: 50, sy: 0, lado: 300 })
  })

  it('foto em pé corta em cima e embaixo', () => {
    expect(recorteQuadrado(300, 400)).toEqual({ sx: 0, sy: 50, lado: 300 })
  })

  it('quadrada fica inteira', () => {
    expect(recorteQuadrado(256, 256)).toEqual({ sx: 0, sy: 0, lado: 256 })
  })
})
