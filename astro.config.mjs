// @ts-check
import { defineConfig, envField, logHandlers } from 'astro/config';
import { networkInterfaces } from 'node:os';

import node from "@astrojs/node";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site:"https://quiz.ugoarzur.fr",

  security: {
    allowedDomains: [
      { hostname: 'quiz.ugoarzur.fr' },
      { hostname: 'localhost' },
      { hostname: '127.0.0.1' },
      ...Object.values(networkInterfaces()).flatMap((addresses) => addresses ?? [])
        .filter((address) => address.family === 'IPv4' && !address.internal)
        .map((address) => ({ hostname: address.address })),
      ...(process.env.KIKAMI_NETWORK_HOST ? [{ hostname: process.env.KIKAMI_NETWORK_HOST }] : []),
    ],
  },

  server: { host: true },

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