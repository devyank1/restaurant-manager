import { useState } from 'react'
import '../estilo/graficos.css'
import Dica from './Dica'
import TabelaOculta from './TabelaOculta'
import { indicesDoEixo, semDados, tetoRedondo, type PropsGrafico } from './tipos'

const L = 600
const A = 220
const ESQ = 64
const DIR = 12
const TOPO = 12
const BAIXO = 28

/** Linha com área, eixo de 4 marcas e dica por ponto (mouse, toque ou teclado). */
export default function GraficoLinha({ titulo, dados, formatar, formatarEixo = formatar }: PropsGrafico) {
  const [ativo, setAtivo] = useState<number | null>(null)
  if (semDados(dados)) return <p className="vazio">Sem dados no período.</p>

  const teto = tetoRedondo(Math.max(...dados.map((d) => d.valor)))
  const largura = L - ESQ - DIR
  const altura = A - TOPO - BAIXO
  const x = (i: number) => ESQ + (dados.length === 1 ? largura / 2 : (i * largura) / (dados.length - 1))
  const y = (v: number) => TOPO + altura - (v / teto) * altura
  const linha = `M${dados.map((d, i) => `${x(i)},${y(d.valor)}`).join('L')}`
  const area = `${linha}L${x(dados.length - 1)},${TOPO + altura}L${x(0)},${TOPO + altura}Z`
  const rotulos = indicesDoEixo(dados.length)
  const passo = dados.length > 1 ? largura / (dados.length - 1) : largura

  return (
    <figure className="grafico" onMouseLeave={() => setAtivo(null)}>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={titulo} className="grafico-svg">
        {[0, 1, 2, 3].map((k) => {
          const v = (teto * k) / 3
          return (
            <g key={k} className="grafico-grade">
              <line x1={ESQ} x2={L - DIR} y1={y(v)} y2={y(v)} />
              <text x={ESQ - 8} y={y(v)} textAnchor="end" dominantBaseline="middle">
                {formatarEixo(v)}
              </text>
            </g>
          )
        })}
        <path d={area} className="grafico-area" />
        <path d={linha} className="grafico-linha" />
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
            <rect x={x(i) - passo / 2} y={TOPO} width={passo} height={altura} className="grafico-faixa" />
            <circle cx={x(i)} cy={y(d.valor)} r={ativo === i ? 5 : 3} className="grafico-ponto" />
          </g>
        ))}
        {dados.map((d, i) =>
          rotulos.has(i) ? (
            <text key={`r${i}`} x={x(i)} y={A - 8} textAnchor="middle" className="grafico-eixo-x">
              {d.rotulo}
            </text>
          ) : null,
        )}
      </svg>
      {ativo !== null && (
        <Dica
          x={(x(ativo) / L) * 100}
          y={(y(dados[ativo].valor) / A) * 100}
          rotulo={dados[ativo].rotulo}
          valor={formatar(dados[ativo].valor)}
        />
      )}
      <TabelaOculta titulo={titulo} dados={dados} formatar={formatar} />
    </figure>
  )
}
