import { useEffect, useRef, useState } from 'react'
import { buscarNotificacoes, marcarNotificacoesVistas } from '../api/equipe'
import type { Notificacoes } from '../api/tipos'
import { navegar } from '../rotas'
import { useEquipeAoVivo } from '../tempo-real/useEquipeAoVivo'
import { useMaisRecente } from '../tempo-real/useMaisRecente'
import { IconeSino } from './icones'

const quando = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

/** Sino do gerente: avisos de estoque, perdas, metas e cancelamentos (7 dias) [spec §5.5]. */
export default function Sino() {
  const [dados, setDados] = useState<Notificacoes>({ naoVistas: 0, itens: [] })
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)

  const recarregar = useMaisRecente(buscarNotificacoes, setDados, () => {})
  useEffect(() => {
    void recarregar()
  }, [recarregar])
  useEquipeAoVivo({ estoque: recarregar, painel: recarregar, metaBatida: () => void recarregar() })

  const fechar = (devolverFoco: boolean) => {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  const abrir = () => {
    setAberto(true)
    if (dados.naoVistas > 0) {
      setDados((d) => ({ ...d, naoVistas: 0 }))
      marcarNotificacoesVistas().catch(() => undefined)
    }
  }

  useEffect(() => {
    if (!aberto) return
    painel.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar(true)
    }
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node
      if (!painel.current?.contains(alvo) && !botao.current?.contains(alvo)) fechar(false)
    }
    document.addEventListener('keydown', tecla)
    document.addEventListener('pointerdown', fora)
    return () => {
      document.removeEventListener('keydown', tecla)
      document.removeEventListener('pointerdown', fora)
    }
  }, [aberto])

  const n = dados.naoVistas
  const rotulo = n > 0 ? `Notificações, ${n} ${n === 1 ? 'nova' : 'novas'}` : 'Notificações'

  return (
    <div className="sino">
      <button
        ref={botao}
        type="button"
        className="botao-icone"
        aria-label={rotulo}
        title={rotulo}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        onClick={() => (aberto ? fechar(false) : abrir())}
      >
        <IconeSino />
        {n > 0 && (
          <span className="sino-selo" aria-hidden="true">
            {n > 9 ? '9+' : n}
          </span>
        )}
      </button>
      {aberto && (
        <div ref={painel} className="sino-painel" role="dialog" aria-label="Notificações" tabIndex={-1}>
          <div className="sino-cabeca">
            <h2>Notificações</h2>
            <button type="button" className="sino-fechar" aria-label="Fechar notificações" onClick={() => fechar(true)}>
              ×
            </button>
          </div>
          {dados.itens.length === 0 ? (
            <p className="vazio">Nenhum aviso nos últimos 7 dias.</p>
          ) : (
            <ul className="sino-lista">
              {dados.itens.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className={`aviso${a.nova ? ' aviso--novo' : ''}`}
                    onClick={() => {
                      fechar(false)
                      navegar(a.url)
                    }}
                  >
                    <span className="aviso-titulo">{a.titulo}</span>
                    <span className="aviso-detalhe">{a.detalhe}</span>
                    <span className="aviso-quando">{quando.format(new Date(a.criadoEm))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
