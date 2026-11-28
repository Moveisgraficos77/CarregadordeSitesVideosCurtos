import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Base para o app nativo Android/iOS (Capacitor).
 * Para gerar o projeto Android: npm i @capacitor/android && npx cap add android
 * No app nativo, defina VITE_API_BASE_URL com o domínio publicado na Vercel.
 */
const config: CapacitorConfig = {
  appId: 'app.nexora.videos',
  appName: 'Nexora',
  webDir: 'dist',
  backgroundColor: '#07070d',
  android: { allowMixedContent: false },
}

export default config
