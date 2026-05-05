import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://qudhwnhthcldenbvtmlq.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF1ZGh3bmh0aGNsZGVuYnZ0bWxxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5ODI0MjUsImV4cCI6MjA5MzU1ODQyNX0.d7VcXG7xLtArtrC0da3i2y0ML837JXcPs7vrUA-Rci8';

export const ADMIN_EMAIL = 'admin@admin.com';

export const TOSS_CLIENT_KEY = 'test_ck_docs_Ovk5rk1EwkEbP0W43n07xlzm';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
