import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { InbodyDesk } from './InbodyDesk'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <InbodyDesk />
  </StrictMode>,
)
