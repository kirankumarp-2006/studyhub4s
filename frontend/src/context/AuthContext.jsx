import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { supabase } from '../services/supabase';
import { fetchMyProfileAPI, updateMyProfileAPI, uploadMyAvatarAPI, removeMyAvatarAPI } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const isRegisteringRef = useRef(false);
  const profileHydratedRef = useRef(false);

  const mapProfileToUserFields = (p) => ({
    name: p.name ?? '',
    phone: p.phone ?? '',
    gender: p.gender ?? 'Other',
    avatar: p.avatar ?? '',
    avatarPath: p.avatar_path ?? '',
    bio: p.bio ?? '',
    collegeName: p.college_name ?? '',
    course: p.course ?? '',
    branch: p.branch ?? '',
    standard: p.standard ?? '',
    semester: p.semester ?? '',
    interests: Array.isArray(p.interests) ? p.interests : [],
    learningGoals: p.learning_goals ?? '',
    studyTime: p.study_time ?? '',
    targetCareer: p.target_career ?? '',
    skillLevel: p.skill_level ?? '',
    githubUsername: p.github_username ?? '',
    githubConnected: Boolean(p.github_connected),
    isProfileDiscoverable: p.is_profile_discoverable !== false,
    onboardingCompleted: Boolean(p.onboarding_completed)
  });

  const getGenderAvatar = (gender, email) => {
    const seed = encodeURIComponent(email || 'student');
    if (gender === 'Female') {
      return `https://api.dicebear.com/9.x/notionists/svg?seed=Female_${seed}&gender=female`;
    } else if (gender === 'Male') {
      return `https://api.dicebear.com/9.x/notionists/svg?seed=Male_${seed}&gender=male`;
    }
    return `https://api.dicebear.com/9.x/notionists/svg?seed=Scholar_${seed}`;
  };

  const buildUser = (supabaseUser) => {
    const meta = supabaseUser.user_metadata || {};
    const gender = meta.gender || 'Other';
    const email = supabaseUser.email || '';

    const localCompleted = localStorage.getItem('onboarding_completed_' + email) === 'true';
    const localRemindTime = Number(localStorage.getItem('onboarding_remind_' + email) || 0);

    const onboardingCompleted = Boolean(meta.onboardingCompleted || localCompleted);
    const onboardingRemindLaterTimestamp = meta.onboardingRemindLaterTimestamp || localRemindTime || 0;

    const identityMeta = supabaseUser.identities?.[0]?.identity_data || {};
    const provider = supabaseUser.app_metadata?.provider || 'email';
    const displayName =
      meta.name ||
      meta.full_name ||
      identityMeta.full_name ||
      identityMeta.name ||
      (email ? email.split('@')[0] : 'Student');
    const displayAvatar =
      meta.avatar ||
      meta.avatar_url ||
      meta.picture ||
      identityMeta.avatar_url ||
      identityMeta.picture ||
      getGenderAvatar(gender, email);

    return {
      id: supabaseUser.id,
      email,
      provider,
      name: displayName,
      gender,
      bio: meta.bio || '',
      phone: meta.phone || '',
      collegeName: meta.collegeName || '',
      course: meta.course || '',
      branch: meta.branch || '',
      standard: meta.standard || '',
      semester: meta.semester || '',
      interests: Array.isArray(meta.interests) ? meta.interests : [],
      learningGoals: meta.learningGoals || '',
      studyTime: meta.studyTime || '',
      targetCareer: meta.targetCareer || '',
      skillLevel: meta.skillLevel || '',
      isProfileDiscoverable: meta.isProfileDiscoverable !== false,
      onboardingCompleted,
      onboardingRemindLaterTimestamp,
      avatar: displayAvatar,
      githubConnected: Boolean(meta.githubConnected),
      githubUsername: meta.githubUsername || '',
      createdAt: supabaseUser.created_at
    };
  };

  const hydrateFromBackendProfile = async (baseUser) => {
    try {
      const res = await fetchMyProfileAPI();
      const p = res?.data;
      if (!p) return null;
      profileHydratedRef.current = true;
      const mapped = mapProfileToUserFields(p);
      setUser((prev) => {
        if (!prev || prev.id !== baseUser.id) return prev;
        return {
          ...prev,
          ...mapped,
          name: mapped.name || prev.name
        };
      });
      return p;
    } catch (err) {
      console.warn('Profile hydration warning:', err.message);
      return null;
    }
  };

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data?.session && !isRegisteringRef.current) {
          const built = buildUser(data.session.user);
          setUser(built);
          setIsAuthenticated(true);
          hydrateFromBackendProfile(built);
        } else if (!isRegisteringRef.current) {
          const hasAuthParams =
            window.location.hash.includes('access_token') ||
            window.location.search.includes('code=');
          if (!hasAuthParams) {
            setUser(null);
            setIsAuthenticated(false);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (isRegisteringRef.current && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        return;
      }
      if (
        session?.user &&
        (event === 'SIGNED_IN' ||
          event === 'INITIAL_SESSION' ||
          event === 'TOKEN_REFRESHED' ||
          event === 'USER_UPDATED')
      ) {
        const built = buildUser(session.user);
        if (event === 'USER_UPDATED' && profileHydratedRef.current) {
          // Do not overwrite DB-hydrated profile fields (e.g. removed avatar / edited name) with auth metadata
          hydrateFromBackendProfile(built);
        } else {
          setUser(built);
          setIsAuthenticated(true);
          hydrateFromBackendProfile(built);
        }
      } else if (event === 'SIGNED_OUT') {
        profileHydratedRef.current = false;
        setUser(null);
        setIsAuthenticated(false);
      }
      setLoading(false);
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    if (!supabase) {
      return { error: 'Supabase client not initialized.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { error: error.message };
    }
    const built = buildUser(data.user);
    setUser(built);
    setIsAuthenticated(true);
    hydrateFromBackendProfile(built);
    return { user: data.user };
  };

  const loginWithGoogle = async () => {
    if (!supabase) {
      return { error: 'Supabase client is not configured. Please check your .env settings.' };
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/dashboard',
        queryParams: { access_type: 'offline', prompt: 'consent' }
      }
    });
    if (error) return { error: error.message };
    return { data };
  };

  const register = async ({ name, email, phone, gender, password }) => {
    if (!supabase) {
      return { error: 'Supabase client not initialized.' };
    }
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const isAlreadyRegisteredError = (err) => {
      const code = String(err?.code || '').toLowerCase();
      const msg = String(err?.message || '').toLowerCase();
      return (
        code === 'user_already_exists' ||
        code === 'email_exists' ||
        msg.includes('already registered') ||
        msg.includes('already exists') ||
        msg.includes('duplicate')
      );
    };

    isRegisteringRef.current = true;
    try {
      const defaultAvatar = getGenderAvatar(gender, normalizedEmail);
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            name: String(name || '').trim(),
            phone: String(phone || '').trim(),
            gender,
            avatar: defaultAvatar,
            onboardingCompleted: false
          }
        }
      });

      if (error) {
        if (isAlreadyRegisteredError(error)) {
          return {
            code: 'EMAIL_EXISTS',
            error: 'An account with this email already exists. Please log in instead.'
          };
        }
        return { error: error.message };
      }

      // When email confirmation is enabled, Supabase returns a fake user with empty identities[]
      // instead of an error for existing accounts.
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          code: 'EMAIL_EXISTS',
          error: 'An account with this email already exists. Please log in instead.'
        };
      }

      await supabase.auth.signOut();
      setUser(null);
      setIsAuthenticated(false);
      return { success: true };
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const completeOnboarding = async (onboardingData) => {
    const email = user?.email || '';
    const updatedData = {
      ...onboardingData,
      onboardingCompleted: true,
      onboardingRemindLaterTimestamp: 0
    };

    try {
      const res = await updateMyProfileAPI(updatedData);
      if (email) {
        localStorage.setItem('onboarding_completed_' + email, 'true');
      }
      if (res?.data) {
        profileHydratedRef.current = true;
        setUser((prev) => (prev ? { ...prev, ...mapProfileToUserFields(res.data) } : prev));
      } else {
        setUser((prev) => (prev ? { ...prev, ...updatedData } : prev));
      }
      supabase.auth.updateUser({ data: updatedData }).catch(() => {});
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Could not save onboarding profile.' };
    }
  };

  const postponeOnboarding = async () => {
    const now = Date.now();
    const email = user?.email || '';
    if (email) {
      localStorage.setItem('onboarding_remind_' + email, String(now));
    }
    setUser((prev) => (prev ? { ...prev, onboardingRemindLaterTimestamp: now } : null));
    try {
      await supabase.auth.updateUser({ data: { onboardingRemindLaterTimestamp: now } });
    } catch (e) {
      console.warn('Supabase remind later error:', e);
    }
  };

  const changePassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    return { success: true };
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setIsAuthenticated(false);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // Persist profile updates to public.profiles FIRST; never report success if DB save fails!
  const updateProfile = async (profileData) => {
    try {
      const res = await updateMyProfileAPI(profileData);
      const savedProfile = res?.data;
      if (!savedProfile) {
        return { authSaved: false, profileSaved: false, error: 'Server returned an empty profile response.' };
      }

      profileHydratedRef.current = true;
      const mapped = mapProfileToUserFields(savedProfile);
      setUser((prev) => {
        if (!prev) return prev;
        if (profileData.githubUsername && prev.email) {
          localStorage.setItem('github_user_' + prev.email, profileData.githubUsername);
        }
        return { ...prev, ...mapped };
      });

      // Keep Supabase Auth metadata synced in the background (non-blocking)
      let authSaved = false;
      try {
        const { error: authErr } = await supabase.auth.updateUser({ data: profileData });
        authSaved = !authErr;
      } catch {
        authSaved = false;
      }

      return { authSaved, profileSaved: true, data: savedProfile, error: null };
    } catch (err) {
      return {
        authSaved: false,
        profileSaved: false,
        error: err?.message || 'Failed to save profile to the database.'
      };
    }
  };

  // Persist avatar upload & sync immediately across app from authoritative DB row
  const uploadAvatar = async (blob, filename) => {
    const res = await uploadMyAvatarAPI(blob, filename);
    const updatedRow = res?.data?.profile;
    const newUrl = updatedRow?.avatar || res?.data?.avatar || '';
    const newPath = updatedRow?.avatar_path || res?.data?.avatar_path || '';
    if (!newUrl) {
      throw new Error('Server did not return the uploaded profile picture URL.');
    }

    profileHydratedRef.current = true;
    setUser((prev) =>
      prev
        ? {
            ...prev,
            ...(updatedRow ? mapProfileToUserFields(updatedRow) : {}),
            avatar: newUrl,
            avatarPath: newPath
          }
        : prev
    );

    supabase.auth.updateUser({ data: { avatar: newUrl } }).catch(() => {});
    return newUrl;
  };

  // Remove uploaded avatar & restore default initials avatar immediately
  const removeAvatar = async () => {
    const res = await removeMyAvatarAPI();
    const updatedRow = res?.data?.profile;
    profileHydratedRef.current = true;
    setUser((prev) =>
      prev
        ? {
            ...prev,
            ...(updatedRow ? mapProfileToUserFields(updatedRow) : {}),
            avatar: '',
            avatarPath: ''
          }
        : prev
    );
    supabase.auth.updateUser({ data: { avatar: '' } }).catch(() => {});
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        loading,
        login,
        loginWithGoogle,
        register,
        logout,
        changePassword,
        completeOnboarding,
        postponeOnboarding,
        updateProfile,
        uploadAvatar,
        removeAvatar
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
