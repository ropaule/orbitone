import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/controls.css'
import './styles/knob.css'
import './styles/panel.css'
import './styles/soft.css'
import './styles/glass.css'
import './styles/metal.css'
import './styles/acid.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
