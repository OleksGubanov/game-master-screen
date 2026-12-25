import { createRoot } from 'react-dom/client'
import '@fontsource-variable/golos-text'
import '@fontsource-variable/lora'
import './main.css'
import { start } from './app/store'
import { Workspace } from './ui/Workspace'

document.title = 'GMS Next · ' + __EXPERIMENT__
const root = createRoot(document.getElementById('root')!)
void start().then(() => root.render(<Workspace />))
