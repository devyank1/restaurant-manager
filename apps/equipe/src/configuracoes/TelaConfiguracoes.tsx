import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { enviarFoto, removerFoto } from '../api/equipe'
import { buscarMetas, salvarHorasSemPausa } from '../api/paineis'
import type { UsuarioEquipe } from '../api/tipos'
import Avatar from '../casca/Avatar'
import { mensagemDe } from '../estoque/textos'
import AtivarPush from '../inicio/AtivarPush'
import { lerInteiro } from '../paineis/numeros'
import { aplicarTema, lerPreferencia, salvarPreferencia, type PreferenciaTema } from '../tema/tema'
import '../estilo/configuracoes.css'
import { reduzirFoto } from './reduzirFoto'

const TEMAS: { valor: PreferenciaTema; rotulo: string }[] = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'auto', rotulo: 'Automático' },
]

function Perfil({ usuario, onMudou }: { usuario: UsuarioEquipe; onMudou: (u: UsuarioEquipe) => void }) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  const trocar = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return
    setErro('')
    setEnviando(true)
    try {
      onMudou(await enviarFoto(await reduzirFoto(arquivo)))
    } catch (falha) {
      setErro(mensagemDe(falha))
    } finally {
      setEnviando(false)
    }
  }

  const remover = async () => {
    setErro('')
    try {
      onMudou(await removerFoto())
    } catch (falha) {
      setErro(mensagemDe(falha))
    }
  }

  return (
    <section className="bloco-config" aria-labelledby="t-perfil">
      <h2 id="t-perfil">Perfil</h2>
      <div className="perfil">
        <Avatar id={usuario.id} nome={usuario.nome} fotoVersao={usuario.fotoVersao} tamanho={96} />
        <div className="perfil-acoes">
          <p className="perfil-nome">{usuario.nome}</p>
          <label className="botao botao--secundario botao-arquivo">
            {enviando ? 'Enviando…' : 'Trocar foto'}
            <input type="file" accept="image/*" className="so-leitor" onChange={trocar} disabled={enviando} />
          </label>
          {usuario.fotoVersao !== null && (
            <button type="button" className="botao botao--texto" onClick={remover}>
              Remover foto
            </button>
          )}
        </div>
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  )
}

function Aparencia({ papel }: { papel: UsuarioEquipe['papel'] }) {
  const [tema, setTema] = useState<PreferenciaTema>(lerPreferencia)
  const escolher = (t: PreferenciaTema) => {
    salvarPreferencia(t)
    aplicarTema(papel)
    setTema(t)
  }
  return (
    <section className="bloco-config" aria-labelledby="t-aparencia">
      <h2 id="t-aparencia">Aparência</h2>
      <fieldset className="opcoes-tema">
        <legend className="so-leitor">Tema</legend>
        {TEMAS.map((t) => (
          <label key={t.valor} className="opcao-tema">
            <input type="radio" name="tema" checked={tema === t.valor} onChange={() => escolher(t.valor)} />
            {t.rotulo}
          </label>
        ))}
      </fieldset>
    </section>
  )
}

function Painel() {
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')
  const [salvo, setSalvo] = useState(false)

  useEffect(() => {
    buscarMetas()
      .then((m) => setTexto(String(m.horasSemPausa)))
      .catch((e: unknown) => setAviso(mensagemDe(e)))
  }, [])

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setSalvo(false)
    const horas = lerInteiro(texto, 1, 12)
    if (horas === null) return setAviso('Use de 1 a 12 horas')
    setAviso('')
    try {
      await salvarHorasSemPausa(horas)
      setSalvo(true)
    } catch (falha) {
      setAviso(mensagemDe(falha))
    }
  }

  return (
    <section className="bloco-config" aria-labelledby="t-painel-config">
      <h2 id="t-painel-config">Painel</h2>
      <form className="form-config" onSubmit={salvar} noValidate>
        <label>
          <span>Horas em turno sem pausa para avisar</span>
          <input type="number" min={1} max={12} inputMode="numeric" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <button type="submit" className="botao botao--primario">
          Salvar
        </button>
      </form>
      {aviso && <p className="erro">{aviso}</p>}
      {salvo && <p role="status">Salvo</p>}
    </section>
  )
}

/** Configurações do gerente: perfil, aparência, notificações, painel e sair [spec §5.4]. */
export default function TelaConfiguracoes({
  usuario,
  onMudou,
  onSair,
}: {
  usuario: UsuarioEquipe
  onMudou: (u: UsuarioEquipe) => void
  onSair: () => void
}) {
  return (
    <main className="tela-configuracoes">
      <Perfil usuario={usuario} onMudou={onMudou} />
      <Aparencia papel={usuario.papel} />
      <section className="bloco-config" aria-labelledby="t-notificacoes">
        <h2 id="t-notificacoes">Notificações</h2>
        <AtivarPush mostrarAtivado />
      </section>
      <Painel />
      <button type="button" className="botao botao--secundario botao-sair" onClick={onSair}>
        Sair
      </button>
    </main>
  )
}
