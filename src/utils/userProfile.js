import AsyncStorage from "@react-native-async-storage/async-storage";

const USER_NAME_KEY = "lyricavault_user_name_v1";
const MAX_NAME_LENGTH = 40;

export async function getUserName() {
  try {
    const raw = await AsyncStorage.getItem(USER_NAME_KEY);
    return raw ? raw.trim() : "";
  } catch {
    return "";
  }
}

export async function setUserName(name) {
  const trimmed = (name || "").trim().slice(0, MAX_NAME_LENGTH);
  try {
    if (trimmed) {
      await AsyncStorage.setItem(USER_NAME_KEY, trimmed);
    } else {
      // Empty name clears it entirely rather than storing "" — keeps
      // getUserName()'s "no name set" case a genuinely missing key.
      await AsyncStorage.removeItem(USER_NAME_KEY);
    }
  } catch {
    // Non-fatal — worst case the greeting just stays unpersonalized.
  }
}
