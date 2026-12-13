import { useEffect, useState } from 'react'
import { eu, logout } from './api/equipe'
import type { UsuarioEquipe } from './api/tipos'
import TelaEstoqueRotas from './estoque/TelaEstoqueRotas'
import TelaMetaPessoa from './gestao/TelaMetaPessoa'
import TelaMetas from './gestao/TelaMetas'
import TelaTempos from './gestao/TelaTempos'
import TelaConfiguracoes from './configuracoes/TelaConfiguracoes'
import Central from './central/Central'
import TelaGarcomCentral from './central/TelaGarcomCentral'
import TelaLimites from './central/TelaLimites'
import Inicio from './inicio/Inicio'
import Topo from './inicio/Topo'
import Login from './login/Login'
import Comemoracao from './paineis/Comemoracao'
import PainelEstacao from './paineis/PainelEstacao'
import TelaMesa from './mesa/TelaMesa'
import TodasMesas from './mesas/TodasMesas'
import TelaProducao from './producao/TelaProducao'
import CascaGerente from './casca/CascaGerente'
import { caminhoAtual, navegar, useRota, voltaDe, type Rota } from './rotas'
import { aplicarTema, lembrarPapel } from './tema/tema'
import './estilo/app.css'

export default function App() {
  const rota = useRota()
  // undefined = ainda perguntando à API quem está logado.
  const [usuario, setUsuario] = useState<UsuarioEquipe | null | undefined>(undefined)

  useEffect(() => {
    eu()
      .then(setUsuario)
      .catch(() => setUsuario(null))
  }, [])

  // Tema: só o gerente escolhe; o aparelho lembra o papel para o próximo boot.
  useEffect(() => {
    if (usuario) lembrarPapel(usuario.papel)
    if (usuario !== undefined) aplicarTema(usuario?.papel ?? null)
  }, [usuario])

  if (usuario === undefined) return <p className="carregando">Carregando…</p>

  if (!usuario || rota.nome === 'login') {
    // Sem sessão fora do /login: depois de entrar, fica onde está.
    const volta = rota.nome === 'login' ? rota.volta : caminhoAtual()
    return (
      <Login
        onEntrou={(quem) => {
          setUsuario(quem)
          navegar(volta ?? '/')
        }}
      />
    )
  }

  const sair = async () => {
    await logout().catch(() => undefined)
    setUsuario(null)
    navegar('/login')
  }

  if (usuario.papel === 'DONO') {
    return (
      <>
        <CascaGerente usuario={usuario} rota={rota} onSair={sair}>
          <TelasGerente rota={rota} usuario={usuario} onMudou={setUsuario} onSair={sair} />
        </CascaGerente>
        <Comemoracao />
      </>
    )
  }

  return (
    <div className="app">
      <Topo
        usuario={usuario}
        onMudou={setUsuario}
        onSair={sair}
        volta={usuario.papel !== 'COZINHA' || rota.nome === 'hoje' ? voltaDe(rota) : null}
      />
      <Comemoracao />
      {usuario.papel === 'COZINHA' ? (
        // A cozinha usa a produção e o "Hoje" da estação.
        rota.nome === 'hoje' ? (
          <PainelEstacao key={rota.estacao} estacao={rota.estacao} />
        ) : (
          <TelaProducao />
        )
      ) : (
        <>
          {rota.nome === 'inicio' && <Inicio usuario={usuario} />}
          {rota.nome === 'mesas' && <TodasMesas />}
          {rota.nome === 'mesa' && <TelaMesa key={rota.token} token={rota.token} />}
          {(rota.nome === 'producao' || rota.nome.startsWith('estoque')) && <Inicio usuario={usuario} />}
        </>
      )}
    </div>
  )
}

/** Telas do gerente: ele não cuida do salão nem da produção. */
function TelasGerente({
  rota,
  usuario,
  onMudou,
  onSair,
}: {
  rota: Rota
  usuario: UsuarioEquipe
  onMudou: (u: UsuarioEquipe) => void
  onSair: () => void
}) {
  if (rota.nome.startsWith('estoque')) return <TelaEstoqueRotas rota={rota} />
  switch (rota.nome) {
    case 'central':
      return <Central />
    case 'central-garcom':
      return <TelaGarcomCentral key={rota.id} id={rota.id} />
    case 'limites':
      return <TelaLimites />
    case 'tempos':
      return <TelaTempos />
    case 'metas':
      return <TelaMetas />
    case 'meta-pessoa':
      return <TelaMetaPessoa key={rota.id} id={rota.id} />
    case 'configuracoes':
      return <TelaConfiguracoes usuario={usuario} onMudou={onMudou} onSair={onSair} />
    default:
      return <Inicio usuario={usuario} />
  }
}
