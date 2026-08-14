# Generic rules
- when you answer to a question use professional language and concise answer.
- try to use the least tokens possible.
- don't be sycopanthic.
- as much as possible, use the plan mode and ask questions to have a good context of the objective.

## Development

- always use english in the project.
- all the code should be in ./src

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

**When you are managing the database, always use the drizzle-kit library**.
Update the [schema](./src/db/schema.ts) and then use one of the following commands:
- `pnpm drizzle-kit push` to apply changes to the database (convinient for quick testing ne schema design).
- `pnpm drizzle-kit generate` to generate migrations.
- `pnpm drizzle-kit migrate` to apply the migrations.

Read more on [drizzle orm documentation for sqlite](https://orm.drizzle.team/docs/get-started/sqlite-new)

Read more on the [drizzle schema design](https://orm.drizzle.team/docs/sqlite/sql-schema-declaration)

Read more on the [drizzle schema entity relations](https://orm.drizzle.team/docs/sqlite/relations-schema-declaration)


## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
