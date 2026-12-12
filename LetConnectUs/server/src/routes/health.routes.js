import express from "express";
const router = express.Router();

router.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "Connect-Us backend is running!",
  });
});

// this is temporary route to test error handling
router.get("/error-test", (req, res, next) => {
  const error = new Error("This is a test error");
  error.statusCode = 500;

  next(error);
});

export default router;