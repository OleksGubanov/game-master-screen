import {useState} from 'react'
import {configure,preferences,defaults} from './adapter'

export function DockSettings(){
 const [v,set]=useState(preferences)
 const change=(patch:Partial<typeof defaults>)=>{configure(patch);set(preferences)}
 return <fieldset className="sd-preferences">
  <legend>SpatialDock · все пространства</legend>
  <label className="field">Тема доков<select value={v.theme} onChange={e=>change({theme:e.target.value as typeof v.theme})}>
   <option value="dark">Тёмная</option><option value="light">Светлая</option></select></label>
  <label className="field">Изменение размеров<select value={v.algorithm} onChange={e=>change({algorithm:e.target.value as typeof v.algorithm})}>
   <option value="proportional">Пропорционально</option><option value="sequential">Последовательно</option></select></label>
  <label className="field">Зазор · {v.gutter} px<input type="range" min="0" max="16" value={v.gutter} onChange={e=>change({gutter:+e.target.value})}/></label>
  <label className="field">Скругление · {v.radius} px<input type="range" min="0" max="30" value={v.radius} onChange={e=>change({radius:+e.target.value})}/></label>
  <label><input type="checkbox" checked={v.external} onChange={e=>change({external:e.target.checked})}/>Внешние уголки</label>
  <label><input type="checkbox" checked={v.collapse} onChange={e=>change({collapse:e.target.checked})}/>Кнопка сворачивания</label>
  <label><input type="checkbox" checked={v.hint} onChange={e=>change({hint:e.target.checked})}/>Подсказки при изменении размера</label>
  <button onClick={()=>change(defaults)}>Вернуть оформление по умолчанию</button>
 </fieldset>
}
