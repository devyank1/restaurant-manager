import { formatarReais } from '@cardapio/opcoes'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ErroEquipe } from '../../api/equipe'
import { buscarNegocio, buscarRecentes } from '../../api/paineis'
import type { ItemRecente, PainelNegocio as Negocio } from '../../api/tipos'
import { mensagemDe } from '../../estoque/textos'
import GraficoBarras from '../../graficos/GraficoBarras'
import GraficoLinha from '../../graficos/GraficoLinha'
import { navegar } from '../../rotas'
import { useEquipeAoVivo } from '../../tempo-real/useEquipeAoVivo'
import { useMaisRecente } from '../../tempo-real/useMaisRecente'
import '../../estilo/graficos.css'
import '../../estilo/negocio.css'
import BarraPeriodo from './BarraPeriodo'
import CartoesNumeros from './CartoesNumeros'
import MaisPedidos from './MaisPedidos'
import PedidosRecentes from './PedidosRecentes'
import { buscaDe, contraQue, lerSelecao, rotuloBalde } from './selecao'
import VendasRosca from './VendasRosca'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const SEG_A_DOM = [1, 2, 3, 4, 5, 6, 0]

const assinarBusca = (aoMudar: () => void) => {
  window.addEventListener('popstate', aoMudar)
  return () => window.removeEventListener('popstate', aoMudar)
}
const buscaAtual = () => window.location.search

/** Números do negócio no período escolhido [spec painel-gerente §5.2]. */
export default function PainelNegocio() {
  const busca = buscaDe(lerSelecao(useSyncExternalStore(assinarBusca, buscaAtual)))
  const sel = lerSelecao(busca ? `?${busca}` : '')
  const [negocio, setNegocio] = useState<Negocio | null>(null)
  const [recentes, setRecentes] = useState<ItemRecente[]>([])
  const [erro, setErro] = useState('')

  const recarregar = useMaisRecente(
    () => buscarNegocio(busca),
    (n) => {
      setNegocio(n)
      setErro('')
    },
    (e) => {
      setErro(mensagemDe(e))
      // Período recusado: não deixa os números do anterior sob o chip novo.
      // Queda de rede numa atualização ao vivo mantém o que já estava.
      if (e instanceof ErroEquipe) setNegocio(null)
    },
  )
  const recarregarRecentes = useMaisRecente(buscarRecentes, setRecentes, () => {})
  useEffect(() => {
    void recarregar()
  }, [recarregar, busca])
  useEffect(() => {
    void recarregarRecentes()
  }, [recarregarRecentes])
  useEquipeAoVivo({
    painel: () => {
      void recarregar()
      void recarregarRecentes()
    },
    producao: recarregarRecentes,
  })

  return (
    <div className="painel-negocio">
      <BarraPeriodo
        key={busca}
        sel={sel}
        onEscolher={(s) => {
          const b = buscaDe(s)
          navegar(b ? `/?${b}` : '/')
        }}
      />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {negocio === null && !erro && <p className="carregando">Carregando…</p>}
      {negocio && (
        <div className="grade-negocio">
          <div className="g-cartoes">
            <CartoesNumeros atual={negocio.numeros} anterior={negocio.numerosAnterior} contra={contraQue(sel)} />
            <p className="mesas-agora">{`${negocio.mesasAgora.ocupadas}/${negocio.mesasAgora.total} mesas ocupadas`}</p>
          </div>
          <section className="bloco-negocio g-linha" aria-labelledby="t-fat-periodo">
            <h2 id="t-fat-periodo">Faturamento no período</h2>
            <GraficoLinha
              titulo="Faturamento no período"
              dados={negocio.serie.map((b) => ({
                rotulo: rotuloBalde(b.inicio, negocio.granularidade),
                valor: b.faturamentoCentavos,
              }))}
              formatar={formatarReais}
            />
          </section>
          <div className="g-mais">
            <MaisPedidos itens={negocio.maisPedidos} />
          </div>
          <div className="g-recentes">
            <PedidosRecentes itens={recentes} />
          </div>
          <div className="g-rosca">
            <VendasRosca porCategoria={negocio.porCategoria} porPagamento={negocio.porPagamento} />
          </div>
          <section className="bloco-negocio g-barra" aria-labelledby="t-por-hora">
            <h2 id="t-por-hora">Movimento por hora</h2>
            <GraficoBarras
              titulo="Pedidos por hora"
              dados={negocio.porHora.map((h) => ({ rotulo: `${h.hora}h`, valor: h.rodadas }))}
              formatar={(n) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`}
            />
          </section>
          <section className="bloco-negocio g-barra" aria-labelledby="t-por-dia">
            <h2 id="t-por-dia">Movimento por dia da semana</h2>
            <GraficoBarras
              titulo="Média de pedidos por dia da semana (últimas 4 semanas)"
              dados={SEG_A_DOM.map((d) => ({
                rotulo: DIAS[d],
                valor: negocio.porDiaSemana.find((x) => x.dia === d)?.mediaRodadas ?? 0,
              }))}
              formatar={(n) => `${n.toLocaleString('pt-BR')} em média`}
            />
          </section>
        </div>
      )}
    </div>
  )
}
