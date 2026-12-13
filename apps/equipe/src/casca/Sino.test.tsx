import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Notificacao } from '../api/tipos'
import { criarApiFalsa, type ApiFalsa } from '../test/api-falsa'
import { carla } from '../test/estoque-fixtures'
import { socketsFalsos } from '../test/socket-falso'
import Sino from './Sino'

const aviso = (n: Partial<Notificacao> = {}): Notificacao => ({
  id: 'n1',
  tipo: 'ESTOQUE_ACABANDO',
  titulo: 'Acabando: Tomate',
  detalhe: 'Está no mínimo',
  url: '/estoque/itens/i-tomate',
  criadoEm: '2026-11-26T22:00:00.000Z',
  nova: true,
  ...n,
})

describe('Sino de notificações', () => {
  let api: ApiFalsa

  beforeEach(() => {
    api = criarApiFalsa()
    api.estado.usuario = { ...carla }
    api.estado.notificacoes = [
      aviso(),
      aviso({ id: 'n2', tipo: 'META_BATIDA', titulo: 'Meta batida!', detalhe: 'Valor vendido no dia', url: '/metas' }),
      aviso({ id: 'n3', titulo: 'Acabou: Ovos', nova: false }),
    ]
    vi.stubGlobal('fetch', api.fetch)
    window.history.pushState({}, '', '/')
  })

  it('selo com o número de novas', async () => {
    render(<Sino />)
    expect(await screen.findByRole('button', { name: 'Notificações, 2 novas' })).toBeInTheDocument()
  })

  it('abrir marca como vistas', async () => {
    render(<Sino />)
    await userEvent.click(await screen.findByRole('button', { name: 'Notificações, 2 novas' }))
    const painel = screen.getByRole('dialog', { name: 'Notificações' })
    expect(within(painel).getAllByRole('listitem')).toHaveLength(3)
    expect(within(painel).getByRole('button', { name: /Acabando: Tomate/ })).toHaveClass('aviso--novo')
    expect(within(painel).getByRole('button', { name: /Acabou: Ovos/ })).not.toHaveClass('aviso--novo')
    await waitFor(() => expect(api.chamadas('POST', /\/api\/equipe\/notificacoes\/vistas$/)).toHaveLength(1))
    expect(screen.getByRole('button', { name: 'Notificações', expanded: true })).toBeInTheDocument()
  })

  it('clicar no aviso navega', async () => {
    render(<Sino />)
    await userEvent.click(await screen.findByRole('button', { name: /^Notificações/ }))
    await userEvent.click(screen.getByRole('button', { name: /Acabando: Tomate/ }))
    expect(window.location.pathname).toBe('/estoque/itens/i-tomate')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Esc fecha e devolve o foco', async () => {
    render(<Sino />)
    const botao = await screen.findByRole('button', { name: /^Notificações/ })
    await userEvent.click(botao)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(botao).toHaveFocus()
  })

  it('sem avisos', async () => {
    api.estado.notificacoes = []
    render(<Sino />)
    await userEvent.click(await screen.findByRole('button', { name: 'Notificações' }))
    expect(screen.getByText('Nenhum aviso nos últimos 7 dias.')).toBeInTheDocument()
  })

  it('estoque-mudou recarrega', async () => {
    render(<Sino />)
    await screen.findByRole('button', { name: 'Notificações, 2 novas' })
    api.estado.notificacoes.unshift(aviso({ id: 'n4', titulo: 'Acabando: Queijo' }))
    act(() => {
      for (const s of socketsFalsos) s.servidor('estoque-mudou', {})
    })
    expect(await screen.findByRole('button', { name: 'Notificações, 3 novas' })).toBeInTheDocument()
  })
})
