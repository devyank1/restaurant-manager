import type { MouseEvent } from 'react'
import { navegar, type Rota } from '../rotas'
import { rotuloDe, type ItemMenu } from './itens'

/** Link do menu: navega sem recarregar e marca a tela atual. */
export default function LinkMenu({
  item,
  rota,
  atencao = 0,
  aoIr,
}: {
  item: ItemMenu
  rota: Rota
  atencao?: number
  aoIr?: () => void
}) {
  const rotulo = rotuloDe(item, atencao)
  const ir = (e: MouseEvent) => {
    e.preventDefault()
    navegar(item.caminho)
    aoIr?.()
  }
  const { Icone } = item
  return (
    <a
      href={item.caminho}
      className="menu-link"
      aria-current={item.ativo(rota) ? 'page' : undefined}
      aria-label={rotulo}
      title={rotulo}
      onClick={ir}
    >
      <Icone />
      <span className="menu-rotulo">{item.rotulo}</span>
      {item.rotulo !== rotulo && (
        <span className="menu-selo" aria-hidden="true">
          {atencao}
        </span>
      )}
    </a>
  )
}
