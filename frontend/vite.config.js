import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Vite configuration for DecodeLabs NFT Studio.
 * Serves the React frontend on http://localhost:5173 by default.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
});
