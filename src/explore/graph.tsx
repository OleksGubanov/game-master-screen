import { useLayoutEffect, useRef, useState } from 'react'
import cytoscape, { type Core, type StylesheetJson } from 'cytoscape'
import { Focus, Link2, Minus, Plus, RotateCcw, Unlink, X } from 'lucide-react'
import { id } from '../domain/types'
import { drag, dropped, type PanelProps } from '../panel'
import { componentsOf, place, subgraph, topology } from './islands'
import { resolveRef } from './data'
import { Inspect, KindOptions, SearchInput, useResults } from './shared'

const styles: StylesheetJson = [
  { selector: 'node', style: {
    width: 26, height: 26, shape: 'ellipse', label: 'data(title)', color: '#e4ebf3',
    'font-family': 'Golos Text Variable, sans-serif', 'font-size': 14, 'font-weight': 600,
    'background-color': 'data(shade)', 'background-opacity': .32,
    'border-color': 'data(shade)', 'border-width': 2.5,
    'text-valign': 'bottom', 'text-margin-y': 6, 'text-outline-color': '#151c25',
    'text-outline-width': 3, 'text-wrap': 'ellipsis', 'text-max-width': '138px'
  } },
  { selector: 'node[kind = "person"]', style: { shape: 'round-rectangle' } },
  { selector: 'node[kind = "clue"]', style: { shape: 'diamond' } },
  { selector: 'edge', style: {
    label: 'data(title)', 'line-color': '#78899e', width: 1.6, color: '#abbccc',
    'font-size': 11, 'text-rotation': 'autorotate', 'text-background-color': '#161b22',
    'text-background-opacity': .97, 'text-background-padding': '3px', 'text-background-shape': 'roundrectangle',
    'curve-style': 'bezier', 'text-events': 'yes', 'min-zoomed-font-size': 7,
    'text-wrap': 'ellipsis', 'text-max-width': '118px'
  } },
  { selector: 'edge.directed', style: { 'target-arrow-shape': 'triangle', 'target-arrow-color': '#94aac1' } },
  { selector: 'node.chosen', style: { 'background-opacity': 1, 'border-color': '#fff', 'border-width': 3 } },
  { selector: 'edge.chosen', style: { 'line-color': '#ffba62', 'target-arrow-color': '#ffba62', color: '#ffce90', width: 3.5 } },
  { selector: '.omit', style: { display: 'none' } }
]
function fit(cy: Core) {
  const shown = cy.elements().not('.omit')
  if (!shown.length || cy.width() < 4 || cy.height() < 4) return
  cy.fit(shown, 32)
  if (cy.zoom() > 1.55) { cy.zoom(1.55); cy.center(shown) }
}

export function GraphEditor(p: PanelProps) {
  const { view, setView, world } = p
  const box = useRef<HTMLDivElement>(null)
  const graph = useRef<Core | null>(null)
  const latest = useRef(p)
  latest.current = p
  const [info, setInfo] = useState({ all: 0, sizes: [] as number[] })
  const [zoom, setZoom] = useState(1)
  const [to, setTo] = useState('')
  const [connect, setConnect] = useState('')
  const [label, setLabel] = useState('связан с')
  const [directed, setDirected] = useState(true)
  const [layout, setLayout] = useState(0)
  const edge = world.edges.find(x => x.id === view.edgeId)
  const nodes = Object.values(world.nodes).filter(n => !n.archived)
  const connected = new Set(world.edges.flatMap(e => [e.from, e.to]))
  const at = resolveRef(world, view.target || p.selected)
  const neighbors = at ? world.edges.filter(e => e.from === at.id || e.to === at.id) : []
  const scope = view.scope ?? (connected.size ? 'linked' : 'all')
  const candidates = useResults(p, { kind: view.graphKind, query: view.graphQuery })
  const visible = candidates.filter(n => scope === 'all' || (scope === 'linked' ? connected.has(n.id) : !connected.has(n.id)))
  // A document/health edit does not change this projection.
  const model = JSON.stringify(topology(nodes, world.edges))
  const selection = JSON.stringify(visible.map(n => n.id))
  const linking = useRef('')
  linking.current = connect
  const auto = useRef(!view.camera)
  const needsFit = useRef(false)
  const pick = (key: string) => {
    if (linking.current && key !== linking.current) { setTo(key); return }
    latest.current.select(key)
    latest.current.setView({ target: key, edgeId: '' })
  }
  useLayoutEffect(() => {
    const cy = cytoscape({ container: box.current!, style: styles, elements: [], layout: { name: 'preset' },
      minZoom: .05, maxZoom: 4, pixelRatio: 'auto', boxSelectionEnabled: false, autounselectify: true })
    graph.current = cy
    let frame = 0
    cy.on('tap', 'node', e => pick(e.target.id()))
    cy.on('dbltap', 'node', e => latest.current.open('inspector', e.target.id()))
    cy.on('tap', 'edge', e => latest.current.setView({ edgeId: e.target.id() }))
    cy.on('tap', e => { if (e.target === cy) latest.current.setView({ edgeId: '' }) })
    cy.on('dragfree', 'node', e => {
      const ctx = latest.current
      ctx.setView({ positions: { ...ctx.view.positions, [e.target.id()]: { ...e.target.position() } } })
    })
    cy.on('dragpan scrollzoom pinchzoom', () => { auto.current = false })
    cy.on('pan zoom', () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        setZoom(cy.zoom())
        if (!auto.current) latest.current.setView({ camera: { pan: { ...cy.pan() }, zoom: cy.zoom() } })
      })
    })
    if (view.camera?.zoom && view.camera.pan) cy.viewport(view.camera)
    const resize = new ResizeObserver(() => {
      cy.resize()
      if (auto.current || needsFit.current) { fit(cy); needsFit.current = !cy.width() || !cy.height() }
    })
    resize.observe(box.current!)
    return () => { resize.disconnect(); cancelAnimationFrame(frame); cy.destroy(); graph.current = null }
  }, [])
  useLayoutEffect(() => {
    const cy = graph.current!
    const ids = new Set<string>(JSON.parse(selection))
    cy.batch(() => {
      cy.elements().remove()
      cy.add(JSON.parse(model))
      const all = componentsOf(cy.elements()).length
      const shown = subgraph(cy, ids)
      const groups = componentsOf(shown)
      cy.elements().not(shown).addClass('omit')
      cy.nodes().data('shade', '#90a3ba')
      place(groups, latest.current.view.positions)
      setInfo({ all, sizes: groups.map(c => c.nodes().size()) })
    })
    if (auto.current) { fit(cy); needsFit.current = !cy.width() || !cy.height() }
  }, [model, selection, layout])
  useLayoutEffect(() => {
    const cy = graph.current!
    cy.batch(() => {
      cy.elements('.chosen').removeClass('chosen')
      if (at) cy.getElementById(at.id).addClass('chosen')
      if (edge) cy.getElementById(edge.id).addClass('chosen')
    })
  }, [at?.id, edge?.id, model, selection, layout])
  function reset() {
    auto.current = true
    setView({ camera: null })
    fit(graph.current!)
  }
  function scale(factor: number) {
    auto.current = false
    const cy = graph.current!
    cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: cy.width()/2, y: cy.height()/2 } })
  }
  function center(key: string) {
    const cy = graph.current!
    pick(key)
    if (cy.getElementById(key).hasClass('omit')) {
      auto.current = true
      setView({ graphKind: '', graphQuery: '', scope: 'all', camera: null })
    } else { auto.current = false; cy.center(cy.getElementById(key)) }
  }
  function begin(from: string) {
    setConnect(from); setTo('')
  }
  return <section className="ex ex-graph" tabIndex={0} onKeyDown={e => {
    if (e.key === 'Escape') { begin(''); setView({ edgeId: '' }) }
  }}>
    <div className="ex-bar">
      <SearchInput query={view.graphQuery} title="Поиск в Паутине" change={graphQuery => { auto.current = true; setView({ graphQuery, camera: null }) }}/>
      <select title="Тип узлов" value={view.graphKind ?? ''} onChange={e => { auto.current = true; setView({ graphKind: e.target.value, camera: null }) }}>
        <option value="">Все типы</option><KindOptions/>
      </select>
      <select title="Острова" value={scope} onChange={e => { auto.current = true; setView({ scope: e.target.value, camera: null }) }}>
        <option value="all">Весь мир</option><option value="linked">Со связями</option><option value="single">Одиночные</option>
      </select>
      <button title="Новая связь" onClick={() => begin(at?.id ?? nodes[0]?.id ?? '')} disabled={nodes.length < 2}><Link2/> Связать</button>
    </div>
    {connect && <form className="ex-bar" onSubmit={e => {
      e.preventDefault()
      if (label.trim() && to && to !== connect && p.dispatch({
        type: 'edge', edge: { id: id(), from: connect, to, label: label.trim(), directed }
      }, 'Связать объекты')) { begin(''); setView({ edgeId: '', scope: 'linked', graphKind: '', graphQuery: '' }) }
    }}>
      <select title="Источник связи" value={connect} onChange={e => begin(e.target.value)}>
        {nodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
      </select>
      <input required className="ex-grow" aria-label="Роль связи" maxLength={500} value={label} onChange={e => setLabel(e.target.value)}/>
      <button type="button" title="Направленность" onClick={() => setDirected(!directed)}>{directed ? '→' : '↔'}</button>
      <select title="Цель связи" required value={to} onChange={e => setTo(e.target.value)}>
        <option value="">Выберите узел</option>{nodes.filter(n => n.id !== connect).map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
      </select>
      <button disabled={!to}>Создать</button><button type="button" title="Отмена" onClick={() => begin('')}><X/></button>
    </form>}
    <div className="ex-surface" onDragOver={e => e.preventDefault()} onDrop={e => {
      e.preventDefault()
      const n = resolveRef(world, dropped(e))
      if (n && !n.archived) center(n.id)
    }}>
      <div ref={box} className="ex-cy" aria-label="Граф мира"/>
      {!visible.length && <div className="ex-empty">Нет объектов по этим условиям</div>}
      <div className="ex-camera">
        <button title="Отдалить" onClick={() => scale(.8)}><Minus/></button>
        <button title="Вписать в окно" onClick={reset}><Focus/>{Math.round(zoom * 100)}%</button>
        <button title="Приблизить" onClick={() => scale(1.25)}><Plus/></button>
        <button title="Перестроить острова" onClick={() => {
          auto.current = true; setView({ positions: {}, camera: null }); setLayout(n => n + 1)
        }}><RotateCcw/></button>
      </div>
    </div>
    {edge ? <div className="ex-bar">
      <button onClick={() => center(edge.from)}>{world.nodes[edge.from]?.name}</button>
      <input className="ex-grow" aria-label="Название связи" key={edge.id+edge.label} defaultValue={edge.label} maxLength={500}
        onBlur={ev=>{const label=ev.target.value.trim()
          if(label&&label!==edge.label)p.dispatch({type:'batch',commands:[{type:'unlink',id:edge.id},{type:'edge',edge:{...edge,label}}]},'Изменить связь')
          if(!label)ev.target.value=edge.label
        }}/>
      <button title="Направленность" onClick={()=>p.dispatch({type:'batch',commands:[{type:'unlink',id:edge.id},{type:'edge',edge:{...edge,directed:!edge.directed}}]},'Направленность связи')}>{edge.directed?'→':'↔'}</button>
      <button onClick={() => center(edge.to)}>{world.nodes[edge.to]?.name}</button>
      <button onClick={() => { if (p.dispatch({ type: 'unlink', id: edge.id })) setView({ edgeId: '' }) }}><Unlink/>Убрать связь</button>
    </div> : at && <div className="ex-bar">
      <button className="ex-crop" draggable onDragStart={e => drag(e, at.id)} onClick={() => center(at.id)}>{at.name}</button>
      {neighbors.length > 0 && <select title="Перейти к соседнему узлу" value="" onChange={e => center(e.target.value)}>
        <option disabled value="">Соседи · {neighbors.length}</option>
        {neighbors.map(e => {
          const key = e.from === at.id ? e.to : e.from
          return <option key={e.id} value={key}>{e.directed ? (key === e.to ? '→ ' : '← ') : '↔ '}{e.label} · {world.nodes[key]?.name}</option>
        })}
      </select>}
      <Inspect p={p} node={at}/>
    </div>}
    <div className="ex-status">
      <span title="Число компонент без учёта направления">Острова · {info.sizes.length} в выборке / {info.all} в мире</span>
      <span title={info.sizes.join(', ')}>{visible.length} узлов · {info.sizes.slice(0,6).join(' + ')}{info.sizes.length > 6 ? '…' : ''}</span>
    </div>
  </section>
}
