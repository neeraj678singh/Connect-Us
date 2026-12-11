import dotenv from "dotenv";

dotenv.config();

const env = {
  // Server configuration
  port: Number(process.env.PORT) || 3000,
  frontendOrigin:
    process.env.FRONTEND_ORIGIN || "http://localhost:5173",

  // Email configuration
  resendApiKey: process.env.RESEND_API_KEY,
  emailFrom: process.env.EMAIL_FROM,

  // Database configuration (Render provides DATABASE_URL)
  databaseUrl: process.env.DATABASE_URL,
  database: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
  nodeEnv: process.env.NODE_ENV || "development",
  cookieSameSite: (process.env.COOKIE_SAMESITE || "lax").toLowerCase(),

  // CSRF configuration
  csrfSecret: process.env.CSRF_SECRET,
};

export default env;