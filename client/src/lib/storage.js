// localStorage can throw (private mode, disabled storage, quota). Never let that break the app.
export const storage = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* storage unavailable: keep the value in memory only */
    }
  },
  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  },
};

export const STORAGE_KEYS = {
  token: 'fs-token',
  colorMode: 'fs-color-mode',
};
