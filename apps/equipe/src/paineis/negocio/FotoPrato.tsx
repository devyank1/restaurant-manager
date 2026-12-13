import { corDe } from '../../casca/avatar-cor'

/** Quadro do vídeo do prato ou, sem vídeo, a inicial sobre a cor da categoria. */
export default function FotoPrato({ nome, posterUrl, grupo }: { nome: string; posterUrl: string | null; grupo: string }) {
  if (posterUrl) return <img className="foto-prato" src={posterUrl} alt="" loading="lazy" />
  return (
    <span className="foto-prato foto-prato--inicial" style={{ background: `var(--cat-${corDe(grupo)})` }} aria-hidden="true">
      {nome.trim()[0]?.toUpperCase() ?? '?'}
    </span>
  )
}
