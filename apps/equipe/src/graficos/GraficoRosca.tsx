import { useState } from 'react'
import '../estilo/graficos.css'
import TabelaOculta from './TabelaOculta'
import { semDados, type PropsGrafico } from './tipos'

const RAIO = 70
const VOLTA = 2 * Math.PI * RAIO

const cor = (i: number) => `var(--cat-${(i % 6) + 1})`

/** Rosca com total no meio e legenda com valor e %. */
export default function GraficoRosca({
  titulo,
  dados,
  formatar,
  centro,
}: PropsGrafico & { centro: { valor: string; legenda: string } }) {
  const [ativo, setAtivo] = useState<number | null>(null)
  if (semDados(dados)) return <p className="vazio">Sem dados no período.</p>

  const total = dados.reduce((s, d) => s + Math.max(0, d.valor), 0)
  const pct = (v: number) => Math.round((100 * Math.max(0, v)) / total)
  const inicios = dados.reduce<number[]>((acc, _d, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + (Math.max(0, dados[i - 1].valor) / total) * VOLTA)
    return acc
  }, [])

  return (
    <figure className="grafico grafico-rosca" onMouseLeave={() => setAtivo(null)}>
      <div className="rosca-desenho">
        <svg viewBox="0 0 200 200" role="img" aria-label={titulo} className="grafico-svg">
          <g transform="rotate(-90 100 100)">
            {dados.map((d, i) => {
              const tamanho = (Math.max(0, d.valor) / total) * VOLTA
              return (
                <g
                  key={`${d.rotulo}-${i}`}
                  tabIndex={0}
                  aria-label={`${d.rotulo}: ${formatar(d.valor)}`}
                  className="grafico-alvo"
                  data-ativo={ativo === i || undefined}
                  onFocus={() => setAtivo(i)}
                  onBlur={() => setAtivo(null)}
                  onPointerEnter={() => setAtivo(i)}
                >
                  <circle
                    cx="100"
                    cy="100"
                    r={RAIO}
                    fill="none"
                    stroke={cor(i)}
                    strokeWidth={ativo === i ? 30 : 24}
                    strokeDasharray={`${tamanho} ${VOLTA - tamanho}`}
                    strokeDashoffset={-inicios[i]}
                  />
                </g>
              )
            })}
          </g>
        </svg>
        <div className="rosca-centro" role={ativo !== null ? 'status' : undefined}>
          {ativo === null ? (
            <>
              <strong>{centro.valor}</strong>
              <span>{centro.legenda}</span>
            </>
          ) : (
            <>
              <strong>{formatar(dados[ativo].valor)}</strong>
              <span>{`${dados[ativo].rotulo} · ${pct(dados[ativo].valor)}%`}</span>
            </>
          )}
        </div>
      </div>
      <ul className="rosca-legenda" aria-label={`Legenda: ${titulo}`}>
        {dados.map((d, i) => (
          <li key={`${d.rotulo}-${i}`}>
            <span className="rosca-cor" style={{ background: cor(i) }} aria-hidden="true" />
            <span className="rosca-nome">{d.rotulo}</span>
            <span className="rosca-valor">{formatar(d.valor)}</span>
            <span className="rosca-pct">{`${pct(d.valor)}%`}</span>
          </li>
        ))}
      </ul>
      <TabelaOculta titulo={titulo} dados={dados} formatar={formatar} />
    </figure>
  )
}
