import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { MealTrial } from './MealTrial'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MealTrial />
  </StrictMode>,
)
