import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SUPABASE_URL = "https://sdgdrizuqhaylbezczdm.supabase.co";
const SUPABASE_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNkZ2RyaXp1cWhheWxiZXpjemRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIzNzc2MzQsImV4cCI6MjA5Nzk1MzYzNH0.W9DFUmB2BcQbuLfi6ekew9H0IThBfvvVDJ3XJsaUFBQ";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
