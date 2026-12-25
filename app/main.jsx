import React from 'react'
import {createRoot} from 'react-dom/client'
import {Check} from 'lucide-react'
import {register, frame, pair, active, App} from './shell.jsx'
import {block} from './widgets.jsx'
import '@fontsource-variable/golos-text'
import './style.css'
import './board.jsx'

if(LAB_PROBE)register('probe','Проба','Тест',Check,()=> <strong>Подключено</strong>)
function demo(){
 const board=frame('board')
 active(board).state.layout.children=['card','hp','action','dice','bar'].map(block)
 return pair('x',frame('tree'),pair('x',pair('y',frame('image'),frame('timer'),.74),board,.7),.21)
}
createRoot(document.getElementById('root')).render(<App demo={demo}/>)
