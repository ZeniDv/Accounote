import { createRoot } from 'react-dom/client'
import './install'
import './guard'
import App from './App'
import { Lock } from './lock'
import './index.css'
navigator.storage?.persist?.() // ask the browser not to evict study data
createRoot(document.getElementById('root')!).render(<><div id="app"><App /></div><Lock /></>)
