import { useState, type FormEvent } from 'react'
import type { PeriodoNegocio, Selecao } from './selecao'

const CHIPS: { periodo: PeriodoNegocio; rotulo: string }[] = [
  { periodo: 'DIA', rotulo: 'Hoje' },
  { periodo: 'SEMANA', rotulo: 'Semana' },
  { periodo: 'MES', rotulo: 'Mês' },
  { periodo: 'TRIMESTRE', rotulo: '3 meses' },
]

/** Hoje · Semana · Mês · 3 meses · Personalizado (de/até) [spec §5.2]. */
export default function BarraPeriodo({ sel, onEscolher }: { sel: Selecao; onEscolher: (s: Selecao) => void }) {
  const personalizado = 'de' in sel
  const [aberto, setAberto] = useState(personalizado)
  const [de, setDe] = useState(personalizado ? sel.de : '')
  const [ate, setAte] = useState(personalizado ? sel.ate : '')
  const [aviso, setAviso] = useState('')

  const ver = (e: FormEvent) => {
    e.preventDefault()
    if (!de || !ate) return setAviso('Escolha as duas datas')
    if (de > ate) return setAviso('A data inicial vem depois da final')
    setAviso('')
    onEscolher({ de, ate })
  }

  return (
    <div className="barra-periodo">
      <div className="chips" role="group" aria-label="Período">
        {CHIPS.map((c) => (
          <button
            key={c.periodo}
            type="button"
            className="chip"
            aria-pressed={!personalizado && !aberto && sel.periodo === c.periodo}
            onClick={() => {
              setAberto(false)
              setAviso('')
              onEscolher({ periodo: c.periodo })
            }}
          >
            {c.rotulo}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          aria-pressed={personalizado || aberto}
          aria-expanded={aberto}
          onClick={() => setAberto(true)}
        >
          Personalizado
        </button>
      </div>
      {aberto && (
        <form className="periodo-datas" onSubmit={ver} noValidate>
          <label>
            <span>De</span>
            <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
          </label>
          <label>
            <span>Até</span>
            <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
          </label>
          <button type="submit" className="botao botao--primario">
            Ver
          </button>
          {aviso && <p className="erro periodo-aviso">{aviso}</p>}
        </form>
      )}
    </div>
  )
}
