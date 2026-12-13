import type { ComponentType } from 'react'
import type { Rota } from '../rotas'
import { IconeConfig, IconeEstoque, IconeMetas, IconePainel, IconeSino, IconeTempo } from './icones'

export type ItemMenu = {
  caminho: string
  rotulo: string
  Icone: ComponentType
  ativo: (rota: Rota) => boolean
}

export const PAINEL: ItemMenu = { caminho: '/', rotulo: 'Painel', Icone: IconePainel, ativo: (r) => r.nome === 'inicio' || r.nome === 'dia' }
export const CENTRAL: ItemMenu = {
  caminho: '/central',
  rotulo: 'Central',
  Icone: IconeSino,
  ativo: (r) => r.nome === 'central' || r.nome === 'central-garcom' || r.nome === 'limites',
}
export const ESTOQUE: ItemMenu = {
  caminho: '/estoque',
  rotulo: 'Estoque',
  Icone: IconeEstoque,
  ativo: (r) => r.nome.startsWith('estoque'),
}
export const METAS: ItemMenu = {
  caminho: '/metas',
  rotulo: 'Metas',
  Icone: IconeMetas,
  ativo: (r) => r.nome === 'metas' || r.nome === 'meta-pessoa',
}
export const TEMPOS: ItemMenu = { caminho: '/tempos', rotulo: 'Tempo de preparo', Icone: IconeTempo, ativo: (r) => r.nome === 'tempos' }
export const CONFIGURACOES: ItemMenu = {
  caminho: '/configuracoes',
  rotulo: 'Configurações',
  Icone: IconeConfig,
  ativo: (r) => r.nome === 'configuracoes',
}

export const MENU: ItemMenu[] = [PAINEL, CENTRAL, ESTOQUE, METAS, TEMPOS, CONFIGURACOES]

/** Rótulo do item (Estoque mostra quantos itens pedem atenção). */
export const rotuloDe = (item: ItemMenu, atencao: number): string =>
  item === ESTOQUE && atencao > 0 ? `Estoque · ${atencao} acabando` : item.rotulo

/** Título do topo: saudação no painel, nome da tela no resto. */
export function tituloDe(rota: Rota, nome: string): string {
  if (PAINEL.ativo(rota)) return `Olá, ${nome.trim().split(/\s+/)[0]}`
  return MENU.find((i) => i.ativo(rota))?.rotulo ?? ''
}
