import { formatarReais } from '@cardapio/opcoes'
import type { PainelNegocio } from '../../api/tipos'
import FotoPrato from './FotoPrato'

export const NOTA_ITENS = 'Vendas em itens (sem 10% e couvert)'

/** Top 5 do período, com o quadro do vídeo de cada prato. */
export default function MaisPedidos({ itens }: { itens: PainelNegocio['maisPedidos'] }) {
  return (
    <section className="bloco-negocio" aria-labelledby="t-mais-pedidos">
      <h2 id="t-mais-pedidos">Mais pedidos</h2>
      {itens.length === 0 ? (
        <p className="vazio">Sem dados no período.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela-negocio">
            <caption className="so-leitor">Mais pedidos</caption>
            <thead>
              <tr>
                <th scope="col">Prato</th>
                <th scope="col" className="num">
                  Pedidos
                </th>
                <th scope="col" className="num">
                  Vendas
                </th>
              </tr>
            </thead>
            <tbody>
              {itens.map((p) => (
                <tr key={p.pratoId}>
                  <th scope="row">
                    <span className="celula-prato">
                      <FotoPrato nome={p.nome} posterUrl={p.posterUrl} grupo={p.categoria} />
                      <span>{p.nome}</span>
                    </span>
                  </th>
                  <td className="num">{p.quantidade}</td>
                  <td className="num">{formatarReais(p.vendasCentavos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="nota">{NOTA_ITENS}</p>
    </section>
  )
}
