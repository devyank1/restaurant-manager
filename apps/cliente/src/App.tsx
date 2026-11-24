import { useCallback, useEffect, useState } from 'react'
import { buscarCardapio, ErroMesaNaoEncontrada } from './api/cardapio'
import { entrarNaMesa, souEquipe } from './api/mesa'
import type { CardapioPublico } from './api/tipos'
import ListaCardapio from './lista/ListaCardapio'
import { urlEquipe } from './equipe-url'
import { irPara } from './navegacao'
import { extrairToken } from './rota'

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; cardapio: CardapioPublico }
  | { tipo: 'sem-mesa' }
  | { tipo: 'nao-encontrada' }
  | { tipo: 'erro' }

export default function App() {
  const token = extrairToken(window.location.pathname)
  const [estado, setEstado] = useState<Estado>(
    token ? { tipo: 'carregando' } : { tipo: 'sem-mesa' },
  )

  const buscar = useCallback(() => {
    if (!token) return
    const carregar = async () => {
      // Garçom logado tocando a etiqueta: abre a mesa no app da equipe.
      if (await souEquipe()) {
        irPara(`${urlEquipe(window.location)}/mesa/${encodeURIComponent(token)}`)
        return null
      }
      await entrarNaMesa(token)
      return buscarCardapio(token)
    }
    carregar()
      .then((cardapio) => cardapio && setEstado({ tipo: 'pronto', cardapio }))
      .catch((erro: unknown) =>
        setEstado(erro instanceof ErroMesaNaoEncontrada ? { tipo: 'nao-encontrada' } : { tipo: 'erro' }),
      )
  }, [token])

  useEffect(buscar, [buscar])

  const tentarNovamente = () => {
    setEstado({ tipo: 'carregando' })
    buscar()
  }

  switch (estado.tipo) {
    case 'carregando':
      return <main className="aviso-tela" aria-busy="true">Carregando cardápio…</main>
    case 'sem-mesa':
      return (
        <main className="aviso-tela">
          <h1>Bem-vindo!</h1>
          <p>Aponte a câmera do celular para o QR code da sua mesa para ver o cardápio.</p>
        </main>
      )
    case 'nao-encontrada':
      return (
        <main className="aviso-tela">
          <h1>Mesa não encontrada</h1>
          <p>Peça ajuda ao atendente.</p>
        </main>
      )
    case 'erro':
      return (
        <main className="aviso-tela">
          <h1>Não foi possível carregar o cardápio</h1>
          <button type="button" onClick={tentarNovamente}>
            Tentar novamente
          </button>
        </main>
      )
    case 'pronto':
      return <ListaCardapio cardapio={estado.cardapio} token={token ?? ''} />
  }
}
