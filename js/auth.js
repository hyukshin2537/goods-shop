import { supabase, ADMIN_EMAIL } from './supabase-client.js';

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export function isAdmin(user) {
  return !!user && user.email === ADMIN_EMAIL;
}

export async function requireAuth(redirectTo = 'login.html') {
  const session = await getSession();
  if (!session) {
    location.href = redirectTo;
    return null;
  }
  return session;
}
