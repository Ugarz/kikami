// @ts-check
import { defineConfig, envField, logHandlers } from 'astro/config';

import node from "@astrojs/node";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site:"https://quiz.ugoarzur.fr",

  logger: logHandlers.compose(
    logHandlers.console()
  ),

  env: {
      schema: {
          DB_FILE_NAME: envField.string({ context: "server", access: "secret", default: "file:./kikami.sqlite" }),
      },
      validateSecrets: true,
  },

  adapter: node({
    mode: "standalone"
  }),

  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});