import { createRoot } from 'react-dom/client'
import '@fontsource-variable/golos-text'
import './main.css'

document.title = 'GMS Next · ' + __EXPERIMENT__
createRoot(document.getElementById('root')!).render(
  <main>
    <h1>GMS Next</h1>
    <p>Экспериментальная основа · {__EXPERIMENT__}</p>
  </main>,
)
