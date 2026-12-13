import { formatarReais } from '@cardapio/opcoes'
import type { NumerosNegocio } from '../../api/tipos'
import { variacao } from '../numeros'

type Cartao = { rotulo: string; chave: keyof NumerosNegocio; dinheiro: boolean }

const CARTOES: Cartao[] = [
  { rotulo: 'Faturamento', chave: 'faturamentoCentavos', dinheiro: true },
  { rotulo: 'Mesas atendidas', chave: 'mesasAtendidas', dinheiro: false },
  { rotulo: 'Pedidos', chave: 'pedidos', dinheiro: false },
  { rotulo: 'Ticket médio', chave: 'ticketMedioCentavos', dinheiro: true },
]

const SETA = { subiu: '↑ ', caiu: '↓ ', igual: '' } as const

/** Faturamento, mesas atendidas, pedidos e ticket médio, com a variação [spec §5.2]. */
export default function CartoesNumeros({
  atual,
  anterior,
  contra,
}: {
  atual: NumerosNegocio
  anterior: NumerosNegocio
  contra: string
}) {
  return (
    <div className="cartoes-numeros">
      {CARTOES.map((c) => {
        const valor = atual[c.chave]
        const v = variacao(valor, anterior[c.chave])
        return (
          <section key={c.chave} className="cartao-numero" aria-label={c.rotulo}>
            <h2 className="numero-rotulo">{c.rotulo}</h2>
            <p className="numero-valor">{valor === null ? '—' : c.dinheiro ? formatarReais(valor) : valor}</p>
            <p className={`numero-variacao${v ? ` numero-variacao--${v.sentido}` : ''}`}>
              {v ? `${SETA[v.sentido]}${v.texto} ${contra}` : `— ${contra}`}
            </p>
          </section>
        )
      })}
    </div>
  )
}
