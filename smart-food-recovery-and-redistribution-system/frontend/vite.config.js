// Forward API and photo requests to the backend during development
export default {
  esbuild: { jsx: "automatic" },
  server: { proxy: { "/api": "http://localhost:5000", "/uploads": "http://localhost:5000" } },
};
