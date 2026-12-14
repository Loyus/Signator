const ONBOARDING_COMPLETED_KEY = 'loyus_onboarding_v3_completed';
const ONBOARDING_COOKIE_NAME = 'loyus_onboarding_v3_seen';

function hasSeenCookie(): boolean {
  try {
    return (
      typeof document !== 'undefined' &&
      document.cookie.split(';').some((c) => c.trim().startsWith(`${ONBOARDING_COOKIE_NAME}=1`))
    );
  } catch {
    return false;
  }
}

function writeSeenCookie(): void {
  try {
    if (typeof document !== 'undefined') {
      document.cookie = `${ONBOARDING_COOKIE_NAME}=1; path=/; max-age=31536000; SameSite=Lax`;
    }
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

/**
 * Guaranteed first-launch onboarding check:
 * Does NOT rely on app data keys (since FormPanel auto-seeds presets on mount),
 * and checks only whether the user has already experienced or dismissed this guided tour.
 */
export function detectIsFirstTimeUser(): boolean {
  try {
    if (typeof window === 'undefined') {
      return false;
    }

    if (hasSeenCookie()) {
      return false;
    }

    if (window.localStorage && window.localStorage.getItem(ONBOARDING_COMPLETED_KEY) === 'true') {
      return false;
    }

    return true;
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
    }
  } catch {
    // Ignore storage errors
  }
  writeSeenCookie();
}
