
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Profile, Role } from './supabase';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  lang: 'ar' | 'fr';
  setLang: (l: 'ar' | 'fr') => void;

  signUp: (
    email: string,
    password: string,
    fullName: string,
    role: Role,
    lang: 'ar' | 'fr'
  ) => Promise<{ error: string | null }>;

  signIn: (
    email: string,
    password: string
  ) => Promise<{ error: string | null }>;

  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<'ar' | 'fr'>('ar');

  // Prevent duplicate profile requests
  const lastLoadedUserId = useRef<string | null>(null);

  // Prevent old requests from overwriting new results
  const requestId = useRef(0);

  const mounted = useRef(true);

  async function loadProfile(
    userId: string,
    showLoading = false
  ) {
    const currentRequest = ++requestId.current;

    if (showLoading && mounted.current) {
      setLoading(true);
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (!mounted.current || currentRequest !== requestId.current) {
        return;
      }

      if (error) {
        console.error('Profile loading error:', error);
        return;
      }

      if (data) {
        const userProfile = data as Profile;

        setProfile(userProfile);

        if (userProfile.language === 'ar' ||
            userProfile.language === 'fr') {
          setLangState(userProfile.language);
        }
      } else {
        console.warn('No profile found for user:', userId);
      }

    } catch (error) {
      console.error('Unexpected profile error:', error);
    } finally {
      if (
        mounted.current &&
        currentRequest === requestId.current
      ) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    mounted.current = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted.current) return;

      setSession(newSession);

      if (!newSession) {
        requestId.current++;
        lastLoadedUserId.current = null;
        setProfile(null);
        setLoading(false);
        return;
      }

      const userId = newSession.user.id;

      // Load profile only when necessary.
      if (
        event === 'INITIAL_SESSION' ||
        event === 'SIGNED_IN' ||
        lastLoadedUserId.current !== userId
      ) {
        if (lastLoadedUserId.current !== userId) {
          setProfile(null);
        }

        lastLoadedUserId.current = userId;

        // Execute after the auth callback has returned.
        setTimeout(() => {
          if (mounted.current) {
            void loadProfile(userId, true);
          }
        }, 0);
      }
    });

    return () => {
      mounted.current = false;
      requestId.current++;
      subscription.unsubscribe();
    };
  }, []);

  async function refreshProfile() {
    const userId = session?.user.id;

    if (!userId) return;

    await loadProfile(userId);
  }

  function setLang(l: 'ar' | 'fr') {
    setLangState(l);

    if (profile) {
      void supabase
        .from('profiles')
        .update({ language: l })
        .eq('id', profile.id)
        .then(({ error }) => {
          if (error) {
            console.error('Language update error:', error);
          }
        });
    }
  }

  async function signUp(
    email: string,
    password: string,
    fullName: string,
    role: Role,
    signUpLang: 'ar' | 'fr'
  ) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role,
          language: signUpLang,
        },
      },
    });

    if (error) {
      return { error: error.message };
    }

    // Profile creation should preferably be handled
    // by a database trigger after user registration.

    return { error: null };
  }

async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    console.error('SUPABASE LOGIN ERROR:', {
      message: error.message,
      status: error.status,
      name: error.name,
    });

    return { error: error.message };
  }

  console.log('LOGIN SUCCESS:', data.user?.id);

  return { error: null };
}

  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('Sign out error:', error);
      throw error;
    }

    requestId.current++;
    lastLoadedUserId.current = null;

    setProfile(null);
    setSession(null);
    setLoading(false);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        lang,
        setLang,
        signUp,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error(
      'useAuth must be used within AuthProvider'
    );
  }

  return ctx;
}
