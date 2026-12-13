import { useState } from 'react'
import '../estilo/graficos.css'
import Dica from './Dica'
import TabelaOculta from './TabelaOculta'
import { indicesDoEixo, semDados, tetoRedondo, type PropsGrafico } from './tipos'

const L = 600
const A = 200
const ESQ = 8
const DIR = 8
const TOPO = 8
const BAIXO = 28

/** Barras verticais com dica por barra (mouse, toque ou teclado). */
export default function GraficoBarras({ titulo, dados, formatar }: PropsGrafico) {
  const [ativo, setAtivo] = useState<number | null>(null)
  if (semDados(dados)) return <p className="vazio">Sem dados no período.</p>

  const teto = tetoRedondo(Math.max(...dados.map((d) => d.valor)))
  const altura = A - TOPO - BAIXO
  const coluna = (L - ESQ - DIR) / dados.length
  const barra = Math.max(4, coluna * 0.64)
  const rotulos = indicesDoEixo(dados.length, 12)
  const centro = (i: number) => ESQ + coluna * i + coluna / 2
  const topoDe = (v: number) => TOPO + altura - (v / teto) * altura

  return (
    <figure className="grafico" onMouseLeave={() => setAtivo(null)}>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={titulo} className="grafico-svg">
        <line x1={ESQ} x2={L - DIR} y1={TOPO + altura} y2={TOPO + altura} className="grafico-base" />
        {dados.map((d, i) => (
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
            <rect x={centro(i) - coluna / 2} y={TOPO} width={coluna} height={altura} className="grafico-faixa" />
            <rect
              x={centro(i) - barra / 2}
              y={topoDe(d.valor)}
              width={barra}
              height={TOPO + altura - topoDe(d.valor)}
              rx={4}
              className="grafico-barra"
            />
            {rotulos.has(i) && (
              <text x={centro(i)} y={A - 8} textAnchor="middle" className="grafico-eixo-x">
                {d.rotulo}
              </text>
            )}
          </g>
        ))}
      </svg>
      {ativo !== null && (
        <Dica
          x={(centro(ativo) / L) * 100}
          y={(topoDe(dados[ativo].valor) / A) * 100}
          rotulo={dados[ativo].rotulo}
          valor={formatar(dados[ativo].valor)}
        />
      )}
      <TabelaOculta titulo={titulo} dados={dados} formatar={formatar} />
    </figure>
  )
}
