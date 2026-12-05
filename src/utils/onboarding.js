import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_KEY = "lyricavault_onboarding_completed_v1";

export async function isOnboardingCompleted() {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_KEY);
    return raw === "true";
  } catch {
    // If we can't read the flag, err on the side of NOT re-showing
    // onboarding to a returning user — a first-time user seeing a blank
    // read failure would just see onboarding once more, which is a much
    // smaller papercut than an existing user seeing it unexpectedly.
    return true;
  }
}

export async function setOnboardingCompleted(completed = true) {
  try {
    await AsyncStorage.setItem(ONBOARDING_KEY, completed ? "true" : "false");
  } catch {
    // Non-fatal — worst case onboarding shows again next launch.
  }
}

// Not wired into any UI yet, but ready for a future Settings action like
// "Replay Welcome Tour".
export async function resetOnboarding() {
  return setOnboardingCompleted(false);
}
