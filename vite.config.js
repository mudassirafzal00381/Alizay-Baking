import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { chooseProject } from './src/firebase/environments.js'

// Which database this copy of the admin panel uses. DATABASE can be set by hand;
// otherwise only a real build uses the real bakery, and Vercel's preview pages use staging.
export const pickDatabase = (command, env = process.env) => {
  if (env.DATABASE) return env.DATABASE
  if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') return 'staging'
  return command === 'build' ? 'production' : 'local'
}

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => {
  const database = pickDatabase(command)
  if (!isPreview) {
    chooseProject(database) // stops here when it is not set up
    console.log(`Database: ${database}`)
  }
  return {
    plugins: [react()],
    optimizeDeps: { entries: ['index.html'] }, // not the pages of the tests
    define: { 'import.meta.env.VITE_DATABASE': JSON.stringify(database) },
  }
})
