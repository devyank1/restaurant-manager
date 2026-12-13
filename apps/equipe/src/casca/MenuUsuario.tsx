import { useState } from 'react'
import type { UsuarioEquipe } from '../api/tipos'
import { navegar } from '../rotas'
import Avatar from './Avatar'

/** Cartão de quem está logado: abre Configurações e Sair. */
export default function MenuUsuario({ usuario, onSair }: { usuario: UsuarioEquipe; onSair: () => void }) {
  const [aberto, setAberto] = useState(false)
  const ir = (caminho: string) => {
    setAberto(false)
    navegar(caminho)
  }
  return (
    <div
      className="menu-usuario"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setAberto(false)
      }}
    >
      <button
        type="button"
        className="menu-usuario-botao"
        aria-label={`${usuario.nome}, Gerente`}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        <Avatar id={usuario.id} nome={usuario.nome} fotoVersao={usuario.fotoVersao} />
        <span className="menu-usuario-quem">
          <strong>{usuario.nome}</strong>
          <span>Gerente</span>
        </span>
      </button>
      {aberto && (
        <div role="menu" aria-label="Conta" className="menu-usuario-lista">
          <button type="button" role="menuitem" onClick={() => ir('/configuracoes')}>
            Configurações
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAberto(false)
              onSair()
            }}
          >
            Sair
          </button>
        </div>
      )}
    </div>
  )
}
