import { useEffect, useState } from 'react'
import { buscarPainel } from '../api/paineis'
import type { PainelEquipe as Painel, PeriodoMeta } from '../api/tipos'
import { mensagemDe, NOME_MOTIVO } from '../estoque/textos'
import { formatarQuantidade } from '../estoque/unidades'
import { navegar } from '../rotas'
import { useEquipeAoVivo } from '../tempo-real/useEquipeAoVivo'
import { useMaisRecente } from '../tempo-real/useMaisRecente'
import '../estilo/estoque.css'
import '../estilo/paineis.css'
import { Cartao, MetaEquipe } from './pecas'

function Operacao({ o }: { o: Painel['operacao'] }) {
  return (
    <section className="bloco-painel" aria-labelledby="t-operacao">
      <h2 id="t-operacao">Operação</h2>
      <h3>Cozinha e bar</h3>
      {o.estacoes.length === 0 ? (
        <p className="vazio">Nenhum pedido ainda.</p>
      ) : (
        <ul className="lista-simples">
          {o.estacoes.map((e) => (
            <li key={e.estacao}>
              <strong>{e.estacao}</strong>
              {` · ${e.noTempoPct === null ? 'sem medida ainda' : `${e.noTempoPct}% no tempo`}`}
              {e.mediaMin !== null && ` · média ${e.mediaMin} min`}
              {` · ${e.esquecidos.length === 0 ? 'nenhum esquecido' : `${e.esquecidos.length} esquecidos`}`}
            </li>
          ))}
        </ul>
      )}

      <h3>Chamados que demoraram (mais de 3 min)</h3>
      <p>
        {o.chamadosDemorados.quantidade === 0
          ? 'Nenhum chamado demorou.'
          : `${o.chamadosDemorados.quantidade} ${o.chamadosDemorados.quantidade === 1 ? 'chamado demorou' : 'chamados demoraram'}`}
        {o.chamadosDemorados.mediaRespostaSeg !== null &&
          ` · resposta média ${Math.round(o.chamadosDemorados.mediaRespostaSeg / 60)} min`}
      </p>

      <h3>Perdas da semana</h3>
      {o.perdasSemana.length === 0 ? (
        <p className="vazio">Nenhuma perda na semana.</p>
      ) : (
        <ul className="lista-simples">
          {o.perdasSemana.map((p) => (
            <li key={`${p.item}-${p.motivo ?? ''}`}>
              {`${p.item} · ${formatarQuantidade(p.quantidade, p.unidade)}${p.motivo ? ` · ${NOME_MOTIVO[p.motivo]}` : ''}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Início do dono: meta da equipe, atalhos, cartões por pessoa e operação [spec §4.3]. */
export default function PainelEquipe({ atencao }: { atencao: number }) {
  const [periodo, setPeriodo] = useState<PeriodoMeta>('DIA')
  const [painel, setPainel] = useState<Painel | null>(null)
  const [erro, setErro] = useState('')

  const recarregar = useMaisRecente(
    () => buscarPainel(periodo),
    (p) => {
      setPainel(p)
      setErro('')
    },
    (e) => setErro(mensagemDe(e)),
  )
  useEffect(() => {
    void recarregar()
  }, [recarregar, periodo])
  useEquipeAoVivo({ painel: recarregar })

  return (
    <div className="painel">
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {painel === null && !erro && <p className="carregando">Carregando…</p>}
      {painel && <MetaEquipe metas={painel.metaEquipe} dono />}

      <nav className="atalhos" aria-label="Atalhos">
        <button type="button" className="botao botao--primario" onClick={() => navegar('/estoque')}>
          {atencao > 0 ? `Estoque · ${atencao} acabando` : 'Estoque'}
        </button>
        <button type="button" className="botao botao--secundario" onClick={() => navegar('/metas')}>
          Metas
        </button>
        <button type="button" className="botao botao--secundario" onClick={() => navegar('/tempos')}>
          Tempo de preparo
        </button>
      </nav>

      {painel && (
        <>
          <div className="chips" role="group" aria-label="Período">
            {(['DIA', 'SEMANA'] as const).map((p) => (
              <button key={p} type="button" className="chip" aria-pressed={periodo === p} onClick={() => setPeriodo(p)}>
                {p === 'DIA' ? 'Hoje' : 'Semana'}
              </button>
            ))}
          </div>

          <section className="bloco-painel" aria-labelledby="t-equipe">
            <h2 id="t-equipe">Equipe</h2>
            {painel.pessoas.length === 0 ? (
              <p className="vazio">Ninguém trabalhou no período.</p>
            ) : (
              <div className="cartoes-pessoas">
                {painel.pessoas.map((p) => (
                  <Cartao key={p.id} p={p} />
                ))}
              </div>
            )}
          </section>

          <Operacao o={painel.operacao} />
        </>
      )}
    </div>
  )
}
