import { useEffect, useState, type ReactNode } from 'react'
import { buscarResumo } from '../api/estoque'
import type { UsuarioEquipe } from '../api/tipos'
import AvisarPerda from '../estoque/AvisarPerda'
import { navegar, voltaDe, type Rota } from '../rotas'
import { useEquipeAoVivo } from '../tempo-real/useEquipeAoVivo'
import { useMaisRecente } from '../tempo-real/useMaisRecente'
import { aplicarTema, salvarPreferencia } from '../tema/tema'
import '../estilo/casca.css'
import Avatar from './Avatar'
import Sino from './Sino'
import BarraInferior from './BarraInferior'
import { IconeLua, IconeSol } from './icones'
import { tituloDe } from './itens'
import MenuLateral from './MenuLateral'
import { linkSuporte, numeroSuporte } from './suporte'

/** Telas do menu não têm Voltar; as internas voltam para a tela de cima. */
const TELAS_DO_MENU: ReadonlySet<Rota['nome']> = new Set(['inicio', 'dia', 'central', 'estoque', 'metas', 'tempos', 'configuracoes'])
const voltaNaCasca = (rota: Rota) => (TELAS_DO_MENU.has(rota.nome) ? null : voltaDe(rota))

/** Casca do app do gerente: menu lateral (PC), barra inferior (celular) e topo [spec §5.1]. */
export default function CascaGerente({
  usuario,
  rota,
  onSair,
  children,
}: {
  usuario: UsuarioEquipe
  rota: Rota
  onSair: () => void
  children: ReactNode
}) {
  const [atencao, setAtencao] = useState(0)
  const [tema, setTema] = useState(() => document.documentElement.dataset.tema ?? 'escuro')
  const [perda, setPerda] = useState(false)

  const recarregarEstoque = useMaisRecente(buscarResumo, (r) => setAtencao(r.acabando.length + r.acabou.length))
  useEffect(() => {
    void recarregarEstoque()
  }, [recarregarEstoque])
  useEquipeAoVivo({ estoque: recarregarEstoque })

  const suporte = linkSuporte(numeroSuporte(), usuario.restauranteNome, usuario.nome)
  const volta = voltaNaCasca(rota)

  const alternarTema = () => {
    const novo = tema === 'claro' ? 'escuro' : 'claro'
    salvarPreferencia(novo)
    setTema(aplicarTema('DONO'))
  }

  return (
    <div className="casca">
      <MenuLateral usuario={usuario} rota={rota} atencao={atencao} suporte={suporte} onSair={onSair} />
      <div className="casca-corpo">
        <header className="casca-topo">
          <p className="casca-marca casca-marca--celular" aria-hidden="true">
            {usuario.restauranteNome}
          </p>
          {volta && (
            <button type="button" className="topo-voltar" onClick={() => navegar(volta)}>
              <span aria-hidden="true">‹ </span>Voltar
            </button>
          )}
          <h1 className="casca-titulo">{tituloDe(rota, usuario.nome)}</h1>
          <div className="casca-acoes">
            <button type="button" className="botao-icone botao-texto" onClick={() => setPerda(true)}>
              Avisar perda
            </button>
            <Sino />
            <button
              type="button"
              className="botao-icone"
              aria-label={tema === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'}
              title={tema === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'}
              onClick={alternarTema}
            >
              {tema === 'claro' ? <IconeLua /> : <IconeSol />}
            </button>
            <span className="casca-avatar">
              <Avatar id={usuario.id} nome={usuario.nome} fotoVersao={usuario.fotoVersao} />
            </span>
          </div>
        </header>
        <div className="casca-conteudo">{children}</div>
      </div>
      <BarraInferior rota={rota} atencao={atencao} suporte={suporte} onSair={onSair} />
      {perda && <AvisarPerda onFechar={() => setPerda(false)} />}
    </div>
  )
}
