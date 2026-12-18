import { createRoot } from 'react-dom/client'
import './app.css'
import { OrdersPage } from './OrdersPage.tsx'

createRoot(document.getElementById('root')!).render(<OrdersPage />)
