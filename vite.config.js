import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:[],manifest:{name:'OLA GOLDEN FOREX Journal',short_name:'OGF Journal',description:'Professional Forex Trading Journal',theme_color:'#0b1220',background_color:'#0b1220',display:'standalone',start_url:'/',icons:[]}})]})