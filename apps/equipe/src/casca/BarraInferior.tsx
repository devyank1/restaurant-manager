import { useState } from 'react'
import type { Rota } from '../rotas'
import { IconeMais, IconeSair, IconeSuporte } from './icones'
import { CENTRAL, CONFIGURACOES, ESTOQUE, METAS, PAINEL, TEMPOS } from './itens'
import LinkMenu from './LinkMenu'

/** Menu do celular: 3 telas principais e "Mais". */
export default function BarraInferior({
  rota,
  atencao,
  suporte,
  onSair,
}: {
  rota: Rota
  atencao: number
  suporte: string | null
  onSair: () => void
}) {
  const [mais, setMais] = useState(false)
  const fechar = () => setMais(false)
  const maisAtivo = CENTRAL.ativo(rota) || TEMPOS.ativo(rota) || CONFIGURACOES.ativo(rota)
  return (
    <>
      <nav aria-label="Menu inferior" className="barra-inferior">
        {[PAINEL, ESTOQUE, METAS].map((item) => (
          <LinkMenu key={item.caminho} item={item} rota={rota} atencao={atencao} />
        ))}
        <button
          type="button"
          className="menu-link"
          aria-haspopup="dialog"
          aria-expanded={mais}
          aria-current={maisAtivo ? 'page' : undefined}
          onClick={() => setMais((m) => !m)}
        >
          <IconeMais />
          <span className="menu-rotulo">Mais</span>
        </button>
      </nav>
      {mais && (
        <div className="mais-fundo" onClick={fechar}>
          <div
            role="dialog"
            aria-label="Mais opções"
            className="mais-folha"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') fechar()
            }}
          >
            <LinkMenu item={CENTRAL} rota={rota} aoIr={fechar} />
            <LinkMenu item={TEMPOS} rota={rota} aoIr={fechar} />
            <LinkMenu item={CONFIGURACOES} rota={rota} aoIr={fechar} />
            {suporte && (
              <a className="menu-link" href={suporte} target="_blank" rel="noopener noreferrer" onClick={fechar}>
                <IconeSuporte />
                <span className="menu-rotulo">Falar com suporte</span>
              </a>
            )}
            <button
              type="button"
              className="menu-link"
              onClick={() => {
                fechar()
                onSair()
              }}
            >
              <IconeSair />
              <span className="menu-rotulo">Sair</span>
            </button>
          </div>
        </div>
      )}
    </>
  )
}
