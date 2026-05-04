import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().optional(),
  AUTH_SECRET: z.string().min(1),
  AUTH_TRUST_HOST: z.string().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SEED_ADMIN_EMAIL: z.string().email(),
  SEED_ADMIN_PASSWORD: z.string().min(8),
  SPORTS_CAL_FAMILY_NAME: z.string().default(""),
  SPORTS_CAL_FEED_SCHOOL_1ST_XI_URL: z.string().default(""),
  SPORTS_CAL_FEED_SCHOOL_U15A_URL: z.string().default(""),
  SPORTS_CAL_FEED_EALING_CC_URL: z.string().default(""),
  SPORTS_CAL_FEED_LORDS_YOUTH_URL: z.string().default(""),
  SPORTS_CAL_FEED_SPOND_URL: z.string().default(""),
  SPOND_USERNAME: z.string().default(""),
  SPOND_EMAIL: z.string().default(""),
  SPOND_PASSWORD: z.string().default(""),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  DIRECT_URL: process.env.DIRECT_URL,
  AUTH_SECRET: process.env.AUTH_SECRET,
  AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST,
  APP_URL: process.env.APP_URL,
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL,
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD,
  SPORTS_CAL_FAMILY_NAME: process.env.SPORTS_CAL_FAMILY_NAME ?? "",
  SPORTS_CAL_FEED_SCHOOL_1ST_XI_URL:
    process.env.SPORTS_CAL_FEED_SCHOOL_1ST_XI_URL ?? "",
  SPORTS_CAL_FEED_SCHOOL_U15A_URL:
    process.env.SPORTS_CAL_FEED_SCHOOL_U15A_URL ?? "",
  SPORTS_CAL_FEED_EALING_CC_URL: process.env.SPORTS_CAL_FEED_EALING_CC_URL ?? "",
  SPORTS_CAL_FEED_LORDS_YOUTH_URL:
    process.env.SPORTS_CAL_FEED_LORDS_YOUTH_URL ?? "",
  SPORTS_CAL_FEED_SPOND_URL: process.env.SPORTS_CAL_FEED_SPOND_URL ?? "",
  SPOND_USERNAME: process.env.SPOND_USERNAME ?? "",
  SPOND_EMAIL: process.env.SPOND_EMAIL ?? "",
  SPOND_PASSWORD: process.env.SPOND_PASSWORD ?? "",
});
