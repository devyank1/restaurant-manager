import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PainelNegocio as Negocio } from '../../api/tipos'
import { criarApiFalsa, type ApiFalsa } from '../../test/api-falsa'
import { carla } from '../../test/estoque-fixtures'
import { negocioVazio } from '../../test/paineis-falso'
import { reais } from '../../test/reais'
import { socketsFalsos } from '../../test/socket-falso'
import PainelNegocio from './PainelNegocio'

describe('Painel do negócio', () => {
  let api: ApiFalsa
  let n: Negocio

  beforeEach(() => {
    api = criarApiFalsa()
    api.estado.usuario = { ...carla }
    n = negocioVazio()
    api.estado.paineis.negocio = n
    vi.stubGlobal('fetch', api.fetch)
    window.history.pushState({}, '', '/')
  })

  const pedidos = (busca: RegExp) => api.chamadas('GET', busca).length

  it('cartões com valores e comparação', async () => {
    n.numeros = { faturamentoCentavos: 15000, mesasAtendidas: 3, pedidos: 9, ticketMedioCentavos: 5000 }
    n.numerosAnterior = { faturamentoCentavos: 10000, mesasAtendidas: 3, pedidos: 10, ticketMedioCentavos: 3333 }
    render(<PainelNegocio />)
    const fat = await screen.findByRole('region', { name: 'Faturamento' })
    expect(within(fat).getByText(reais(15000))).toBeInTheDocument()
    expect(within(fat).getByText('↑ +50% vs. ontem')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Mesas atendidas' })).getByText('0% vs. ontem')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Pedidos' })).getByText('↓ −10% vs. ontem')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Ticket médio' })).getByText(reais(5000))).toBeInTheDocument()
  })

  it('mesas agora', async () => {
    n.mesasAgora = { ocupadas: 7, total: 12 }
    render(<PainelNegocio />)
    expect(await screen.findByText('7/12 mesas ocupadas')).toBeInTheDocument()
  })

  it('Mês pede periodo=MES e muda a URL', async () => {
    render(<PainelNegocio />)
    await screen.findByRole('region', { name: 'Faturamento' })
    await userEvent.click(screen.getByRole('button', { name: 'Mês' }))
    expect(window.location.search).toBe('?periodo=MES')
    await waitFor(() => expect(pedidos(/\/painel\/negocio\?periodo=MES$/)).toBe(1))
    expect(screen.getByRole('button', { name: 'Mês' })).toHaveAttribute('aria-pressed', 'true')
    expect((await screen.findAllByText(/vs\. mês passado/)).length).toBeGreaterThan(0)
  })

  it('personalizado manda de e até', async () => {
    render(<PainelNegocio />)
    await screen.findByRole('region', { name: 'Faturamento' })
    await userEvent.click(screen.getByRole('button', { name: 'Personalizado' }))
    await userEvent.type(screen.getByLabelText('De'), '2026-11-10')
    await userEvent.type(screen.getByLabelText('Até'), '2026-11-02')
    await userEvent.click(screen.getByRole('button', { name: 'Ver' }))
    expect(screen.getByText('A data inicial vem depois da final')).toBeInTheDocument()
    expect(pedidos(/de=/)).toBe(0)
    await userEvent.clear(screen.getByLabelText('De'))
    await userEvent.type(screen.getByLabelText('De'), '2026-11-01')
    await userEvent.click(screen.getByRole('button', { name: 'Ver' }))
    await waitFor(() => expect(pedidos(/\/painel\/negocio\?de=2026-11-01&ate=2026-11-02$/)).toBe(1))
    expect(window.location.search).toBe('?de=2026-11-01&ate=2026-11-02')
  })

  it('422 da API aparece como alerta', async () => {
    window.history.pushState({}, '', '/?de=2026-11-01&ate=2026-12-31')
    api.uma('GET', /\/painel\/negocio/, () => ({ status: 422, corpo: { mensagem: 'Escolha datas até hoje' } }))
    render(<PainelNegocio />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha datas até hoje')
  })

  it('período recusado não deixa os números do anterior na tela', async () => {
    n.numeros = { ...n.numeros, faturamentoCentavos: 15000 }
    render(<PainelNegocio />)
    await screen.findByText(reais(15000))
    api.uma('GET', /\/painel\/negocio\?de=/, () => ({ status: 422, corpo: { mensagem: 'Escolha datas até hoje' } }))
    await userEvent.click(screen.getByRole('button', { name: 'Personalizado' }))
    await userEvent.type(screen.getByLabelText('De'), '2026-11-01')
    await userEvent.type(screen.getByLabelText('Até'), '2026-11-02')
    await userEvent.click(screen.getByRole('button', { name: 'Ver' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha datas até hoje')
    expect(screen.queryByText(reais(15000))).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Faturamento' })).not.toBeInTheDocument()
  })

  it('mais pedidos com foto e sem foto', async () => {
    n.maisPedidos = [
      {
        pratoId: 'p1',
        nome: 'Mix da Casa',
        posterUrl: '/demo/videos/mix.jpg',
        categoria: 'Petiscos',
        quantidade: 12,
        vendasCentavos: 90000,
      },
      { pratoId: 'p2', nome: 'Suco', posterUrl: null, categoria: 'Bebidas', quantidade: 5, vendasCentavos: 4000 },
    ]
    render(<PainelNegocio />)
    const tabela = await screen.findByRole('table', { name: 'Mais pedidos' })
    const [, mix, suco] = within(tabela).getAllByRole('row')
    expect(mix.querySelector('img')).toHaveAttribute('src', '/demo/videos/mix.jpg')
    expect(mix).toHaveTextContent('12')
    expect(mix).toHaveTextContent(reais(90000))
    expect(suco.querySelector('img')).toBeNull()
    expect(within(suco).getByText('S')).toBeInTheDocument()
    expect(screen.getAllByText('Vendas em itens (sem 10% e couvert)').length).toBeGreaterThan(0)
  })

  it('rosca alterna para pagamento', async () => {
    n.porCategoria = [{ categoria: 'Pizzas', vendasCentavos: 9000, itens: 6 }]
    n.porPagamento = [
      { forma: 'PIX', faturamentoCentavos: 7000, contas: 2 },
      { forma: 'CARTAO', faturamentoCentavos: 3000, contas: 1 },
    ]
    render(<PainelNegocio />)
    const bloco = await screen.findByRole('region', { name: 'Vendas' })
    expect(within(bloco).getByText('6 itens')).toBeInTheDocument()
    await userEvent.click(within(bloco).getByRole('button', { name: 'Por pagamento' }))
    const legenda = within(bloco).getByRole('list', { name: /Legenda/ })
    expect(within(legenda).getByText('Pix')).toBeInTheDocument()
    expect(within(legenda).getByText('Cartão')).toBeInTheDocument()
    expect(within(bloco).getByText('3 contas')).toBeInTheDocument()
  })

  it('recentes mostram situação em texto', async () => {
    api.estado.paineis.recentes = [
      {
        id: 'i1',
        nome: 'Pizza',
        posterUrl: null,
        mesa: 5,
        quantidade: 2,
        precoUnitarioCentavos: 4500,
        situacao: 'CANCELADO',
        confirmadaEm: '2026-11-26T23:00:00.000Z',
      },
      {
        id: 'i2',
        nome: 'Suco',
        posterUrl: null,
        mesa: 3,
        quantidade: 1,
        precoUnitarioCentavos: 900,
        situacao: 'EM_PREPARO',
        confirmadaEm: '2026-11-26T22:59:00.000Z',
      },
    ]
    render(<PainelNegocio />)
    const tabela = await screen.findByRole('table', { name: 'Pedidos recentes' })
    const [, pizza, suco] = within(tabela).getAllByRole('row')
    expect(pizza).toHaveTextContent('Mesa 5')
    expect(pizza).toHaveTextContent('2×')
    expect(within(pizza).getByText('Cancelado')).toBeInTheDocument()
    expect(within(suco).getByText('Preparando')).toBeInTheDocument()
  })

  it('período sem vendas', async () => {
    render(<PainelNegocio />)
    const fat = await screen.findByRole('region', { name: 'Faturamento' })
    expect(within(fat).getByText('— vs. ontem')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Ticket médio' })).getByText('—')).toBeInTheDocument()
    expect(screen.getAllByText('Sem dados no período.').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('socket painel-mudou recarrega', async () => {
    render(<PainelNegocio />)
    await screen.findByRole('region', { name: 'Faturamento' })
    const antes = pedidos(/\/painel\/negocio/)
    act(() => {
      for (const s of socketsFalsos) s.servidor('painel-mudou', {})
    })
    await waitFor(() => expect(pedidos(/\/painel\/negocio/)).toBeGreaterThan(antes))
  })
})
