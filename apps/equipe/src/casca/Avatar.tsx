import { corDe, iniciais } from './avatar-cor'

/**
 * Foto da pessoa ou, sem foto, as iniciais sobre uma cor. Decorativo: quem
 * usa mostra o nome ao lado (ou no rótulo do botão).
 */
export default function Avatar({
  id,
  nome,
  fotoVersao = null,
  tamanho = 36,
}: {
  id: string
  nome: string
  fotoVersao?: number | null
  tamanho?: number
}) {
  const estilo = { width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.4) }
  if (fotoVersao) {
    return (
      <img
        className="avatar"
        style={estilo}
        src={`/api/equipe/usuarios/${encodeURIComponent(id)}/foto?v=${fotoVersao}`}
        alt=""
        aria-hidden="true"
      />
    )
  }
  return (
    <span className="avatar avatar--iniciais" style={{ ...estilo, background: `var(--cat-${corDe(nome)})` }} aria-hidden="true">
      {iniciais(nome)}
    </span>
  )
}
