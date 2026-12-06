import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/tokens.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/graph.css'
import './styles/reader.css'
import './styles/library.css'
import './styles/overlays.css'

createRoot(document.getElementById('root')!).render(<App />)
