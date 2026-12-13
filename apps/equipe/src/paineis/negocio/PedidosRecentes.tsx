import { formatarReais } from '@cardapio/opcoes'
import type { ItemRecente, SituacaoItem } from '../../api/tipos'
import FotoPrato from './FotoPrato'

const SITUACAO: Record<SituacaoItem, { texto: string; classe: string }> = {
  NA_FILA: { texto: 'Na fila', classe: 'info' },
  EM_PREPARO: { texto: 'Preparando', classe: 'alerta' },
  PRONTO: { texto: 'Pronto', classe: 'sucesso' },
  ENTREGUE: { texto: 'Entregue', classe: 'apagado' },
  CANCELADO: { texto: 'Cancelado', classe: 'perigo' },
}

/** Últimos itens confirmados, ao vivo, com a situação na produção. */
export default function PedidosRecentes({ itens }: { itens: ItemRecente[] }) {
  return (
    <section className="bloco-negocio" aria-labelledby="t-recentes">
      <h2 id="t-recentes">Pedidos recentes</h2>
      {itens.length === 0 ? (
        <p className="vazio">Nenhum pedido ainda.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela-negocio">
            <caption className="so-leitor">Pedidos recentes</caption>
            <thead>
              <tr>
                <th scope="col">Prato</th>
                <th scope="col">Mesa</th>
                <th scope="col" className="num">
                  Qtd
                </th>
                <th scope="col" className="num">
                  Preço
                </th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const s = SITUACAO[i.situacao]
                return (
                  <tr key={i.id}>
                    <th scope="row">
                      <span className="celula-prato">
                        <FotoPrato nome={i.nome} posterUrl={i.posterUrl} grupo={i.nome} />
                        <span>{i.nome}</span>
                      </span>
                    </th>
                    <td>{`Mesa ${i.mesa}`}</td>
                    <td className="num">{`${i.quantidade}×`}</td>
                    <td className="num">{formatarReais(i.precoUnitarioCentavos)}</td>
                    <td>
                      <span className={`selo-situacao selo-situacao--${s.classe}`}>{s.texto}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
