import type { PropsGrafico } from './tipos'

/** Os mesmos dados do gráfico, em tabela, só para leitor de tela. */
export default function TabelaOculta({ titulo, dados, formatar }: Omit<PropsGrafico, 'formatarEixo'>) {
  return (
    <table className="so-leitor">
      <caption>{titulo}</caption>
      <thead>
        <tr>
          <th scope="col">Item</th>
          <th scope="col">Valor</th>
        </tr>
      </thead>
      <tbody>
        {dados.map((d, i) => (
          <tr key={`${d.rotulo}-${i}`}>
            <th scope="row">{d.rotulo}</th>
            <td>{formatar(d.valor)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
