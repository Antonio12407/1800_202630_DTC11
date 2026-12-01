import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        login: resolve(__dirname, "login.html"),
        main: resolve(__dirname, "main.html"),
        historyDetail: resolve(__dirname, "history-detail.html"),
        history: resolve(__dirname, "history.html"),
        profile: resolve(__dirname, "profile.html"),
        progress: resolve(__dirname, "progress.html"),
        quiz: resolve(__dirname, "quiz.html"),
        results: resolve(__dirname, "results.html"),
        settings: resolve(__dirname, "settings.html")
      },
    },
  },
});
