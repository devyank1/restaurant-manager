import { act, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import GraficoBarras from './GraficoBarras'
import GraficoLinha from './GraficoLinha'
import GraficoRosca from './GraficoRosca'

const fmt = (n: number) => `R$ ${n}`
const tres = [
  { rotulo: 'Seg', valor: 10 },
  { rotulo: 'Ter', valor: 20 },
  { rotulo: 'Qua', valor: 30 },
]

describe('gráficos', () => {
  it('linha: um alvo por ponto e tabela para leitor de tela', () => {
    render(<GraficoLinha titulo="Faturamento" dados={tres} formatar={fmt} />)
    expect(screen.getByRole('img', { name: 'Faturamento' })).toBeInTheDocument()
    for (const nome of ['Seg: R$ 10', 'Ter: R$ 20', 'Qua: R$ 30']) {
      expect(screen.getByLabelText(nome)).toHaveAttribute('tabindex', '0')
    }
    const tabela = screen.getByRole('table', { name: 'Faturamento' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(4) // cabeçalho + 3
    expect(within(tabela).getByText('R$ 20')).toBeInTheDocument()
  })

  it('foco num ponto mostra a dica', () => {
    render(<GraficoLinha titulo="Faturamento" dados={tres} formatar={fmt} />)
    act(() => (screen.getByLabelText('Ter: R$ 20') as unknown as HTMLElement).focus())
    const dica = screen.getByRole('status')
    expect(dica).toHaveTextContent('Ter')
    expect(dica).toHaveTextContent('R$ 20')
  })

  it('rosca: legenda com porcentagem e centro', () => {
    render(
      <GraficoRosca
        titulo="Vendas por categoria"
        dados={[
          { rotulo: 'Pizzas', valor: 75 },
          { rotulo: 'Bebidas', valor: 25 },
        ]}
        formatar={fmt}
        centro={{ valor: 'R$ 100', legenda: '12 itens' }}
      />,
    )
    const legenda = screen.getByRole('list', { name: 'Legenda: Vendas por categoria' })
    const pizzas = within(legenda).getByText('Pizzas').closest('li')!
    expect(pizzas).toHaveTextContent('R$ 75')
    expect(pizzas).toHaveTextContent('75%')
    expect(screen.getByText('R$ 100')).toBeInTheDocument()
    expect(screen.getByText('12 itens')).toBeInTheDocument()
    expect(screen.getByLabelText('Bebidas: R$ 25')).toBeInTheDocument()
  })

  it('barras: uma barra por dado', () => {
    render(<GraficoBarras titulo="Por hora" dados={tres} formatar={String} />)
    expect(screen.getByRole('img', { name: 'Por hora' })).toBeInTheDocument()
    expect(screen.getByLabelText('Seg: 10')).toBeInTheDocument()
    expect(screen.getByLabelText('Qua: 30')).toBeInTheDocument()
  })

  it('sem dados mostra aviso', () => {
    const { unmount } = render(<GraficoLinha titulo="L" dados={[]} formatar={fmt} />)
    expect(screen.getByText('Sem dados no período.')).toBeInTheDocument()
    unmount()
    render(<GraficoBarras titulo="B" dados={[{ rotulo: 'x', valor: 0 }]} formatar={fmt} />)
    render(
      <GraficoRosca titulo="R" dados={[{ rotulo: 'x', valor: 0 }]} formatar={fmt} centro={{ valor: '', legenda: '' }} />,
    )
    expect(screen.getAllByText('Sem dados no período.')).toHaveLength(2)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
