import { useEffect, useState } from 'react'
import { ativarNotificacoes, estadoNotificacoes, type EstadoPush } from '../push/ativarNotificacoes'

/**
 * Botão e avisos das notificações deste aparelho. `mostrarAtivado`: diz quando
 * já estão ligadas (na tela de Configurações; no Início não precisa).
 */
export default function AtivarPush({ mostrarAtivado = false }: { mostrarAtivado?: boolean }) {
  const [push, setPush] = useState<EstadoPush>(estadoNotificacoes)
  const [avisoPush, setAvisoPush] = useState('')

  // Permissão já dada: reenvia a inscrição (celular trocado, cookie novo, chave nova).
  useEffect(() => {
    if (estadoNotificacoes() === 'ativado') ativarNotificacoes().catch(() => undefined)
  }, [])

  const ligarPush = async () => {
    setAvisoPush('')
    try {
      const resultado = await ativarNotificacoes()
      if (resultado === 'sem-chave') setAvisoPush('Notificações desligadas no servidor (falta configurar VAPID).')
      setPush(estadoNotificacoes())
    } catch {
      setAvisoPush('Não consegui ativar as notificações. Tente de novo.')
    }
  }

  return (
    <>
      {push === 'pendente' && (
        <button type="button" className="botao botao--primario faixa-push" onClick={ligarPush}>
          Ativar notificações
        </button>
      )}
      {push === 'negado' && <p className="faixa-aviso faixa-aviso--perigo">Notificações bloqueadas no navegador</p>}
      {push === 'sem-suporte' && (
        <p className="faixa-aviso faixa-aviso--info">
          Notificações indisponíveis neste navegador: abra pelo endereço HTTPS e, no iPhone, adicione à Tela de Início.
        </p>
      )}
      {avisoPush && <p className="faixa-aviso faixa-aviso--perigo">{avisoPush}</p>}
      {mostrarAtivado && push === 'ativado' && (
        <p className="faixa-aviso faixa-aviso--info">Notificações ativadas neste aparelho.</p>
      )}
    </>
  )
}
