// ლოკალური და Firebase (Realtime Database REST API) სინქრონიზაციის მოდული
const StorageManager = {
  STORAGE_KEY: "robotunia_city_save_v1",
  QUESTIONS_KEY: "robotunia_custom_questions_v1",
  LEADERBOARD_KEY: "robotunia_leaderboard_v1",
  FIREBASE_URL_KEY: "robotunia_firebase_url",

  getFirebaseUrl() {
    return localStorage.getItem(this.FIREBASE_URL_KEY) || "";
  },

  setFirebaseUrl(url) {
    const clean = url.trim().replace(/\/$/, "");
    localStorage.setItem(this.FIREBASE_URL_KEY, clean);
    return clean;
  },

  loadPlayerState() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  },

  savePlayerState(state) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
    this.syncLeaderboard(state);
  },

  resetPlayerState() {
    localStorage.removeItem(this.STORAGE_KEY);
  },

  getAllQuestions() {
    let custom = [];
    try {
      const raw = localStorage.getItem(this.QUESTIONS_KEY);
      if (raw) custom = JSON.parse(raw);
    } catch (e) {}
    return [...DEFAULT_QUESTIONS, ...custom];
  },

  addCustomQuestions(newItems) {
    let custom = [];
    try {
      const raw = localStorage.getItem(this.QUESTIONS_KEY);
      if (raw) custom = JSON.parse(raw);
    } catch (e) {}
    const updated = [...custom, ...newItems];
    localStorage.setItem(this.QUESTIONS_KEY, JSON.stringify(updated));

    const fbUrl = this.getFirebaseUrl();
    if (fbUrl) {
      fetch(`${fbUrl}/customQuestions.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated)
      }).catch(() => {});
    }
    return this.getAllQuestions();
  },

  async fetchRemoteQuestions() {
    const fbUrl = this.getFirebaseUrl();
    if (!fbUrl) return this.getAllQuestions();
    try {
      const res = await fetch(`${fbUrl}/customQuestions.json`);
      const data = await res.json();
      if (Array.isArray(data)) {
        localStorage.setItem(this.QUESTIONS_KEY, JSON.stringify(data));
      }
    } catch (e) {}
    return this.getAllQuestions();
  },

  async syncLeaderboard(state) {
    if (!state || !state.playerName) return;
    const record = {
      name: state.playerName,
      grade: state.playerGrade || "7-9",
      score: state.score || 0,
      correctCount: state.correctCount || 0,
      totalAnswered: state.totalAnswered || 0,
      builtCount: state.builtIndices ? state.builtIndices.length : 0,
      updatedAt: new Date().toLocaleString("ka-GE")
    };

    // Save locally
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(this.LEADERBOARD_KEY) || "[]");
    } catch (e) {}
    const idx = list.findIndex(x => x.name === record.name);
    if (idx >= 0) list[idx] = record;
    else list.push(record);
    localStorage.setItem(this.LEADERBOARD_KEY, JSON.stringify(list));

    // Sync to Firebase if configured
    const fbUrl = this.getFirebaseUrl();
    if (fbUrl) {
      const safeKey = record.name.replace(/[.#$\[\]\/]/g, "_");
      fetch(`${fbUrl}/leaderboard/${encodeURIComponent(safeKey)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record)
      }).catch(() => {});
    }
  },

  async getLeaderboard() {
    const fbUrl = this.getFirebaseUrl();
    if (fbUrl) {
      try {
        const res = await fetch(`${fbUrl}/leaderboard.json`);
        const data = await res.json();
        if (data && typeof data === "object") {
          return Object.values(data).sort((a, b) => b.score - a.score);
        }
      } catch (e) {}
    }
    try {
      const local = JSON.parse(localStorage.getItem(this.LEADERBOARD_KEY) || "[]");
      return local.sort((a, b) => b.score - a.score);
    } catch (e) {
      return [];
    }
  }
};
