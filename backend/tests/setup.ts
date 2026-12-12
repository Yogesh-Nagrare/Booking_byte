import { config } from 'dotenv';

// Tests always use .env.test so they can never touch the dev database.
config({ path: '.env.test', override: true });