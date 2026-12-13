import type { UsuarioEquipe } from '../api/tipos'
import type { Rota } from '../rotas'
import { IconeSuporte } from './icones'
import { MENU } from './itens'
import LinkMenu from './LinkMenu'
import MenuUsuario from './MenuUsuario'

/** Menu do PC (e só ícones no tablet). */
export default function MenuLateral({
  usuario,
  rota,
  atencao,
  suporte,
  onSair,
}: {
  usuario: UsuarioEquipe
  rota: Rota
  atencao: number
  suporte: string | null
  onSair: () => void
}) {
  return (
    <aside className="menu-lateral">
      <p className="casca-marca">{usuario.restauranteNome}</p>
      <nav aria-label="Menu principal" className="menu-lista">
        {MENU.map((item) => (
          <LinkMenu key={item.caminho} item={item} rota={rota} atencao={atencao} />
        ))}
      </nav>
      <div className="menu-rodape">
        {suporte && (
          <a className="menu-link" href={suporte} target="_blank" rel="noopener noreferrer" aria-label="Falar com suporte" title="Falar com suporte">
            <IconeSuporte />
            <span className="menu-rotulo">Falar com suporte</span>
          </a>
        )}
        <MenuUsuario usuario={usuario} onSair={onSair} />
      </div>
    </aside>
  )
}
