import dotenv from "dotenv";

dotenv.config();

const env = {
  port: process.env.PORT || 3000,
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
};

export default env;