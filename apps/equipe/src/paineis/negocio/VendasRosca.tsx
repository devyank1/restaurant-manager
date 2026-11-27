import { formatarReais } from '@cardapio/opcoes'
import { useState } from 'react'
import type { FormaPagamento, PainelNegocio } from '../../api/tipos'
import GraficoRosca from '../../graficos/GraficoRosca'
import { NOTA_ITENS } from './MaisPedidos'

const FORMA: Record<FormaPagamento, string> = { CARTAO: 'Cartão', PIX: 'Pix', DINHEIRO: 'Dinheiro' }

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Rosca: vendas por categoria (itens) ou faturamento por forma de pagamento (contas). */
export default function VendasRosca({
  porCategoria,
  porPagamento,
}: {
  porCategoria: PainelNegocio['porCategoria']
  porPagamento: PainelNegocio['porPagamento']
}) {
  const [modo, setModo] = useState<'categoria' | 'pagamento'>('categoria')
  const categoria = modo === 'categoria'
  const dados = categoria
    ? porCategoria.map((c) => ({ rotulo: c.categoria, valor: c.vendasCentavos }))
    : porPagamento.map((p) => ({ rotulo: FORMA[p.forma], valor: p.faturamentoCentavos }))
  const total = dados.reduce((s, d) => s + d.valor, 0)
  const legenda = categoria
    ? plural(porCategoria.reduce((s, c) => s + c.itens, 0), 'item', 'itens')
    : plural(porPagamento.reduce((s, p) => s + p.contas, 0), 'conta', 'contas')

  return (
    <section className="bloco-negocio" aria-label="Vendas">
      <div className="bloco-cabeca">
        <h2>Vendas</h2>
        <div className="chips chips--pequenos" role="group" aria-label="Agrupar vendas">
          <button type="button" className="chip" aria-pressed={categoria} onClick={() => setModo('categoria')}>
            Por categoria
          </button>
          <button type="button" className="chip" aria-pressed={!categoria} onClick={() => setModo('pagamento')}>
            Por pagamento
          </button>
        </div>
      </div>
      <GraficoRosca
        titulo={categoria ? 'Vendas por categoria' : 'Faturamento por forma de pagamento'}
        dados={dados}
        formatar={formatarReais}
        centro={{ valor: formatarReais(total), legenda }}
      />
      {categoria && <p className="nota">{NOTA_ITENS}</p>}
    </section>
  )
}
