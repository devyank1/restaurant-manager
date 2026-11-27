import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import type { ItemEstoque } from '../api/tipos'
import { ana, criarApiFalsa, type ApiFalsa } from '../test/api-falsa'
import { carla } from '../test/estoque-fixtures'
import { linkSuporte } from './suporte'

const item = (id: string): ItemEstoque =>
  ({ id, nome: id, unidade: 'UN', quantidade: 0, minimo: 1, cheio: 5, nivel: 'ACABANDO', fornecedor: null, embalagem: null }) as ItemEstoque

describe('Casca do gerente', () => {
  let api: ApiFalsa

  beforeEach(() => {
    api = criarApiFalsa()
    api.estado.usuario = { ...carla }
    vi.stubGlobal('fetch', api.fetch)
    vi.stubEnv('VITE_SUPORTE_WHATSAPP', '5598987117793')
  })

  const menu = () => screen.findByRole('navigation', { name: 'Menu principal' })

  it('gerente vê menu principal e barra inferior com Painel ativo', async () => {
    render(<App />)
    const nav = await menu()
    for (const nome of ['Painel', 'Estoque', 'Metas', 'Tempo de preparo', 'Configurações']) {
      expect(within(nav).getByRole('link', { name: nome })).toBeInTheDocument()
    }
    expect(within(nav).getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('navigation', { name: 'Menu inferior' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Olá, Carla' })).toBeInTheDocument()
    expect(nav.parentElement).toHaveTextContent('Cantina Demo')
  })

  it('estoque acabando aparece no menu', async () => {
    api.estado.estoque.resumo.acabando = [item('a'), item('b')]
    api.estado.estoque.resumo.acabou = [{ ...item('c'), pratos: [] }]
    render(<App />)
    const nav = await menu()
    expect(await within(nav).findByRole('link', { name: 'Estoque · 3 acabando' })).toBeInTheDocument()
  })

  it('menu navega e marca a tela ativa', async () => {
    render(<App />)
    const nav = await menu()
    await userEvent.click(within(nav).getByRole('link', { name: 'Metas' }))
    expect(window.location.pathname).toBe('/metas')
    expect(within(nav).getByRole('link', { name: 'Metas' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Painel' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('heading', { level: 1, name: 'Metas' })).toBeInTheDocument()
  })

  it('Mais abre Tempo de preparo, Configurações e Sair', async () => {
    render(<App />)
    const inferior = await screen.findByRole('navigation', { name: 'Menu inferior' })
    await userEvent.click(within(inferior).getByRole('button', { name: 'Mais' }))
    const mais = screen.getByRole('dialog', { name: 'Mais opções' })
    expect(within(mais).getByRole('link', { name: 'Tempo de preparo' })).toBeInTheDocument()
    expect(within(mais).getByRole('link', { name: 'Configurações' })).toBeInTheDocument()
    await userEvent.click(within(mais).getByRole('button', { name: 'Sair' }))
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('botão de tema alterna e grava', async () => {
    localStorage.setItem('equipe:tema', 'escuro')
    render(<App />)
    await menu()
    await userEvent.click(screen.getByRole('button', { name: 'Usar tema claro' }))
    expect(document.documentElement.dataset.tema).toBe('claro')
    expect(localStorage.getItem('equipe:tema')).toBe('claro')
    expect(screen.getByRole('button', { name: 'Usar tema escuro' })).toBeInTheDocument()
  })

  it('suporte abre o WhatsApp com a mensagem', async () => {
    render(<App />)
    const lateral = (await menu()).parentElement!
    const link = within(lateral).getByRole('link', { name: 'Falar com suporte' })
    expect(link).toHaveAttribute('href', linkSuporte('5598987117793', 'Cantina Demo', 'Carla'))
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('sem número de suporte não mostra o botão', async () => {
    vi.stubEnv('VITE_SUPORTE_WHATSAPP', '')
    render(<App />)
    await menu()
    expect(screen.queryByRole('link', { name: 'Falar com suporte' })).not.toBeInTheDocument()
  })

  it('cartão do usuário abre Configurações e Sair', async () => {
    render(<App />)
    const lateral = (await menu()).parentElement!
    await userEvent.click(within(lateral).getByRole('button', { name: 'Carla, Gerente' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Configurações' }))
    expect(window.location.pathname).toBe('/configuracoes')
    expect(screen.getByRole('heading', { level: 1, name: 'Configurações' })).toBeInTheDocument()
  })

  it('garçom continua com o topo antigo e tema escuro', async () => {
    localStorage.setItem('equipe:tema', 'claro')
    api.estado.usuario = { ...ana }
    render(<App />)
    expect(await screen.findByText('Ana')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menu principal' })).not.toBeInTheDocument()
    expect(document.documentElement.dataset.tema).toBe('escuro')
  })
})
