import { createContext, useContext } from 'react'
import { Node, type NodeViewProps } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react'
import Image from '@tiptap/extension-image'
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react'
import type { PanelProps } from '../panel'
import { kinds } from '../domain/types'
import { resolveRef, resourceType } from './data'
import { navigate } from './shared'

export const LinkedWorld = createContext<PanelProps | null>(null)
function Chip({ node, editor, getPos, updateAttributes }: NodeViewProps) {
  const p = useContext(LinkedWorld)!
  const { target, slot, label, expanded } = node.attrs
  const item = resolveRef(p.world, target, slot)
  const title = item ? [item.name, item.role || kinds[item.kind], item.description].filter(Boolean).join(' · ') : 'Нет цели'
  const image = item && (resourceType(item) === 'image' ? item.id : item.image)
  return <NodeViewWrapper as="span" contentEditable={false}
    className={'ex-chip' + (expanded ? ' ex-detail' : '')} title={title}
    onContextMenu={(e: React.MouseEvent) => {
      const pos = getPos()
      if (editor.isEditable && pos != null) {
        e.preventDefault()
        editor.commands.setNodeSelection(pos)
      }
    }}>
    {image && expanded && <img src={p.media(image)} alt=""/>}
    <button disabled={!item} onClick={() => { if (item) { p.select(item.id); p.open('inspector', item.id) } }}>
      <ArrowUpRight size={13}/>{label || item?.name || (slot ? 'Пусто · ' + slot : 'Цель недоступна')}
      {item?.archived ? ' · архив' : ''}
    </button>
    {editor.isEditable && <button title={expanded ? 'Свернуть' : 'Развернуть объект'}
      onClick={() => updateAttributes({ expanded: !expanded })}>{expanded ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}</button>}
    {item && expanded && <span className="ex-summary">
      {item.role || kinds[item.kind]} {item.kind === 'person' && ' · ' + item.hp + ' / ' + item.maxHp}
      {item.description && <span>{item.description.slice(0, 240)}</span>}
      <button onClick={() => navigate(p, item)}>Открыть</button>
      <button onClick={() => p.open('sheet', item.id)}>Лист</button>
    </span>}
  </NodeViewWrapper>
}
function Illustration({ node, selected }: NodeViewProps) {
  const p = useContext(LinkedWorld)!
  const item = resolveRef(p.world, node.attrs.assetId)
  return <NodeViewWrapper className={'ex-picture' + (selected ? ' ex-selected' : '')} data-drag-handle="">
    {item && resourceType(item) === 'image'
      ? <img src={p.media(item.id)} alt={item.name} loading="lazy" onDoubleClick={() => navigate(p, item)}/>
      : <span>Изображение недоступно</span>}
  </NodeViewWrapper>
}

export const EntityRef = Node.create({
  name: 'entityRef', group: 'inline', inline: true, atom: true,
  addAttributes() {
    return { target: { default: '' }, expanded: { default: false }, label: { default: '' }, slot: { default: '' } }
  },
  parseHTML: () => [{ tag: 'span[data-gms-ref]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', { ...HTMLAttributes, 'data-gms-ref': '' }, '↗ ' + (HTMLAttributes.label || 'объект')],
  addNodeView: () => ReactNodeViewRenderer(Chip)
})
export const AssetImage = Image.extend({
  addAttributes: () => ({ assetId: { default: '' } }),
  addInputRules: () => [],
  parseHTML: () => [{ tag: 'figure[data-gms-image]' }],
  renderHTML: ({ HTMLAttributes }) => ['figure', { ...HTMLAttributes, 'data-gms-image': '' }],
  addNodeView: () => ReactNodeViewRenderer(Illustration)
})
export const PrivateBlock = Node.create({
  name: 'privateBlock', group: 'block', content: 'block+', defining: true,
  parseHTML: () => [{ tag: 'aside[data-gms-private]' }],
  renderHTML: () => ['aside', { 'data-gms-private': '' }, 0]
})
