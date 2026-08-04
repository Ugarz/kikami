import { DB_FILE_NAME } from 'astro:env/server';
import { drizzle } from 'drizzle-orm/libsql';

const db = drizzle(DB_FILE_NAME!);
