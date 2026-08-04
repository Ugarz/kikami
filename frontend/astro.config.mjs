// @ts-check
import { defineConfig, envField } from 'astro/config';

// https://astro.build/config
export default defineConfig({
    site:"https://quiz.ugoarzur.fr",
    trailingSlash: "always",
    env: {
        schema: {
            DB_FILE_NAME: envField.string({ context: "server", access: "secret", default: "./kikami.db" }),
        },
        validateSecrets: true,
    }
});
