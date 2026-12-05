
function errorHandler(err, req, res, next) {
  // Log the actual error on the server.
  console.error("Request error:", {
    message: err.message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
  });

  // Use an explicitly provided application status code.
  const statusCode =
    Number.isInteger(err.statusCode) &&
      err.statusCode >= 400 &&
      err.statusCode <= 599
      ? err.statusCode
      : 500;

  // Never expose internal error details for unexpected failures.
  const isExpectedError = statusCode < 500;

  return res.status(statusCode).json({
    success: false,

    code: isExpectedError
      ? err.code || "REQUEST_ERROR"
      : "INTERNAL_SERVER_ERROR",

    message: isExpectedError
      ? err.message
      : "An unexpected server error occurred",
  });
}

export default errorHandler;

// function errorHandler(err, req, res, next) {
//   console.error(err.stack);

//   const statusCode = err.statusCode || 500;

//   res.status(statusCode).json({
//     status: "error",
//     message:
//       statusCode >= 500
//         ? "Internal server error"
//         : err.message,
//   });
// }

// export default errorHandler;