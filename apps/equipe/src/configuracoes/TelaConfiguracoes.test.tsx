import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { criarApiFalsa, type ApiFalsa } from '../test/api-falsa'
import { carla } from '../test/estoque-fixtures'

vi.mock('./reduzirFoto', () => ({
  reduzirFoto: vi.fn(async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' })),
}))

describe('Configurações do gerente', () => {
  let api: ApiFalsa

  beforeEach(() => {
    api = criarApiFalsa()
    api.estado.usuario = { ...carla }
    vi.stubGlobal('fetch', api.fetch)
    window.history.pushState({}, '', '/configuracoes')
  })

  const tela = async () => {
    render(<App />)
    return screen.findByRole('region', { name: 'Perfil' })
  }

  it('trocar foto envia e atualiza o avatar', async () => {
    const perfil = await tela()
    expect(within(perfil).queryByRole('button', { name: 'Remover foto' })).not.toBeInTheDocument()
    const arquivo = new File(['x'], 'eu.png', { type: 'image/png' })
    await userEvent.upload(within(perfil).getByLabelText('Trocar foto'), arquivo)
    await waitFor(() => expect(api.chamadas('PUT', /\/api\/equipe\/eu\/foto$/)).toHaveLength(1))
    const [, init] = api.chamadas('PUT', /\/api\/equipe\/eu\/foto$/)[0]
    expect(new Headers(init?.headers).get('Content-Type')).toBe('image/jpeg')
    await waitFor(() =>
      expect(perfil.querySelector('img.avatar')).toHaveAttribute('src', '/api/equipe/usuarios/u-carla/foto?v=1'),
    )
    // O avatar do topo também troca.
    expect(document.querySelectorAll('img.avatar[src$="?v=1"]').length).toBeGreaterThan(1)

    await userEvent.click(within(perfil).getByRole('button', { name: 'Remover foto' }))
    await waitFor(() => expect(perfil.querySelector('img.avatar')).toBeNull())
    expect(api.chamadas('DELETE', /\/api\/equipe\/eu\/foto$/)).toHaveLength(1)
  })

  it('erro ao enviar a foto aparece como alerta', async () => {
    api.uma('PUT', /\/eu\/foto$/, () => ({ status: 422, corpo: { mensagem: 'Envie uma imagem JPEG' } }))
    const perfil = await tela()
    await userEvent.upload(within(perfil).getByLabelText('Trocar foto'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
    expect(await within(perfil).findByRole('alert')).toHaveTextContent('Envie uma imagem JPEG')
  })

  it('Escuro marca e aplica', async () => {
    await tela()
    const aparencia = screen.getByRole('region', { name: 'Aparência' })
    expect(within(aparencia).getByRole('radio', { name: 'Automático' })).toBeChecked()
    await userEvent.click(within(aparencia).getByRole('radio', { name: 'Escuro' }))
    expect(within(aparencia).getByRole('radio', { name: 'Escuro' })).toBeChecked()
    expect(document.documentElement.dataset.tema).toBe('escuro')
    await userEvent.click(within(aparencia).getByRole('radio', { name: 'Claro' }))
    expect(document.documentElement.dataset.tema).toBe('claro')
  })

  it('horas sem pausa salva', async () => {
    await tela()
    const painel = screen.getByRole('region', { name: 'Painel' })
    const campo = within(painel).getByLabelText('Horas em turno sem pausa para avisar')
    await waitFor(() => expect(campo).toHaveValue(4))
    await userEvent.clear(campo)
    await userEvent.type(campo, '6')
    await userEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(api.chamadas('PATCH', /\/configuracoes\/painel$/)).toHaveLength(1))
    const [, init] = api.chamadas('PATCH', /\/configuracoes\/painel$/)[0]
    expect(JSON.parse(String(init?.body))).toEqual({ horasSemPausa: 6 })
    expect(await within(painel).findByRole('status')).toHaveTextContent('Salvo')
  })

  it('horas fora de 1 a 12 não salvam', async () => {
    await tela()
    const painel = screen.getByRole('region', { name: 'Painel' })
    const campo = within(painel).getByLabelText('Horas em turno sem pausa para avisar')
    await waitFor(() => expect(campo).toHaveValue(4))
    await userEvent.clear(campo)
    await userEvent.type(campo, '20')
    await userEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))
    expect(within(painel).getByText('Use de 1 a 12 horas')).toBeInTheDocument()
    expect(api.chamadas('PATCH', /\/configuracoes\/painel$/)).toHaveLength(0)
  })

  it('Sair volta ao login', async () => {
    await tela()
    expect(screen.getByRole('region', { name: 'Notificações' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
  })
})
