import { createBrowserClient } from '@supabase/ssr'

const SUPABASE_URL = 'https://bfntynawpnbslqahmsnz.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmbnR5bmF3cG5ic2xxYWhtc256Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ2NDEyNzcsImV4cCI6MjA5MDIxNzI3N30.HEUvIuaWZVE3-DY0_OMYYaOjkbK5f8Gto-slg5fGtIA'

export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY)
}
