
import { useState, useEffect, useRef } from "react";
    import { useAuth } from "../context/AuthContext.jsx";

    export default function AuthPage() {
        const { authLoading, authError, checkSession, login, register, verifyEmail } = useAuth();

        const [mode, setMode] = useState("login");
        const [identifier, setIdentifier] = useState("");
        const [password, setPassword] = useState("");
        const [submitting, setSubmitting] = useState(false);
        const [formError, setFormError] = useState("");

        const [username, setUsername] = useState("");
        const [displayName, setDisplayName] = useState("");
        const [email, setEmail] = useState("");
        const [registerPassword, setRegisterPassword] = useState("");
        const [confirmPassword, setConfirmPassword] = useState("");
        const [registerError, setRegisterError] = useState("");
        const [registerSuccess, setRegisterSuccess] = useState("");
        const [registering, setRegistering] = useState(false);
        const [registeredEmail, setRegisteredEmail] = useState("");
        const [verificationStatus, setVerificationStatus] = useState("loading");
        const [verificationMessage, setVerificationMessage] = useState("");
        
        const verificationPromise = useRef(null);
        // const verificationStarted = useRef(false);

        async function handleRegister(event) {
            event.preventDefault();

            setRegisterError("");
            setRegisterSuccess("");

            if (registerPassword !== confirmPassword) {
                setRegisterError("Passwords do not match.");
                return;
            }

            if (registerPassword.length < 12) {
                setRegisterError("Password must be at least 12 characters.");
                return;
            }

            setRegistering(true);

            try {
                const response = await register({
                    username,
                    displayName,
                    email,
                    password: registerPassword,
                });

                setRegisterSuccess(
                    response.message ||
                    "Registration submitted. Please check your email for verification instructions."
                );
                setRegisteredEmail(email);

                setUsername("");
                setDisplayName("");
                setEmail("");
                setRegisterPassword("");
                setConfirmPassword("");
            } catch (error) {
                setRegisterError(error.message || "Registration failed.");
            } finally {
                setRegistering(false);
            }
        }

        async function handleLogin(event) {
            event.preventDefault();
            setFormError("");
            setSubmitting(true);

            try {
                await login({ identifier, password });
            } catch (error) {
                setFormError(error.message || "Unable to log in.");
            } finally {
                setSubmitting(false);
            }
        }


        useEffect(() => {
            const currentUrl = new URL(window.location.href);

            if (currentUrl.pathname !== "/verify-email") {
                return;
            }

            const token = currentUrl.searchParams.get("token");

            if (!token) {
                setVerificationStatus("error");
                setVerificationMessage("Verification token is missing.");
                return;
            }

            if (!verificationPromise.current) {
                verificationPromise.current = verifyEmail(token);
            }

            let active = true;

            verificationPromise.current
                .then((response) => {
                    if (!active) return;

                    setVerificationStatus("success");
                    setVerificationMessage(
                        response.message ||
                        "Your email has been verified successfully."
                    );
                })
                .catch((error) => {
                    if (!active) return;

                    setVerificationStatus("error");
                    setVerificationMessage(
                        error.message || "Email verification failed."
                    );
                });

            return () => {
                active = false;
            };
        }, [verifyEmail]);

        // useEffect(() => {
        //     const currentUrl = new URL(window.location.href);

        //     if (currentUrl.pathname !== "/verify-email") {
        //         return;
        //     }

        //     if (verificationStarted.current) {
        //         return;
        //     }

        //     verificationStarted.current = true;

        //     const token = currentUrl.searchParams.get("token");

        //     if (!token) {
        //         setVerificationStatus("error");
        //         setVerificationMessage("Verification token is missing.");
        //         return;
        //     }

        //     let cancelled = false;

        //     async function verifyAccount() {
        //         try {
        //             const response = await verifyEmail(token);

        //             if (cancelled) return;

        //             setVerificationStatus("success");
        //             setVerificationMessage(
        //                 response.message || "Your email has been verified successfully."
        //             );
        //         } catch (error) {
        //             if (cancelled) return;

        //             setVerificationStatus("error");
        //             setVerificationMessage(
        //                 error.message || "Email verification failed."
        //             );
        //         }
        //     }

        //     verifyAccount();

        //     return () => {
        //         cancelled = true;
        //     };
        // }, [verifyEmail]);

        if (window.location.pathname === "/verify-email") {
            return (
                <main className="auth-page">
                    <section className="auth-card">
                        <div className="auth-brand">
                            <h1>Connect-Us</h1>
                        </div>

                        {verificationStatus === "loading" && (
                            <p>Verifying your email address...</p>
                        )}

                        {verificationStatus === "success" && (
                            <>
                                <h2>Email verified!</h2>
                                <p>{verificationMessage}</p>

                                <button onClick={() => {
                                    window.history.replaceState({}, "", "/");
                                    window.location.reload();
                                }}>
                                    Continue to login
                                </button>
                            </>
                        )}

                        {verificationStatus === "error" && (
                            <>
                                <h2>Verification failed</h2>
                                <p className="auth-error">
                                    {verificationMessage}
                                </p>

                                <button onClick={() => {
                                    window.history.replaceState({}, "", "/");
                                    window.location.reload();
                                }}>
                                    Back to login
                                </button>
                            </>
                        )}
                    </section>
                </main>
            );
        }

        if (authLoading) {
            return <p>Checking your session...</p>;
        }

        if (authError) {
            return (
                <div>
                    <h2>Unable to connect</h2>
                    <p>We couldn't verify your session. Please try again.</p>
                    <button onClick={checkSession}>Retry</button>
                </div>
            );
        }

        

        return (
            <main className="auth-page">
                <section className="auth-card">
                    <div className="auth-brand">
                        <h1>Connect-Us</h1>
                        <p>Stay connected. Keep conversations flowing.</p>
                    </div>

                    <div className="auth-tabs">
                        <button
                            className={mode === "login" ? "active" : ""}
                            onClick={() => setMode("login")}
                        >
                            Log in
                        </button>

                        <button
                            className={mode === "register" ? "active" : ""}
                            onClick={() => setMode("register")}
                        >
                            Create account
                        </button>
                    </div>

                    {mode === "login" ? (
                        <div className="auth-form">
                            <h2>Welcome back</h2>
                            <p>Log in to continue to your conversations.</p>

                            <form onSubmit={handleLogin}>
                                <label htmlFor="login-identifier">
                                    Username or email
                                </label>
                                <input
                                    id="login-identifier"
                                    type="text"
                                    value={identifier}
                                    onChange={(event) =>
                                        setIdentifier(event.target.value)
                                    }
                                    autoComplete="username"
                                    required
                                />

                                <label htmlFor="login-password">
                                    Password
                                </label>
                                <input
                                    id="login-password"
                                    type="password"
                                    value={password}
                                    onChange={(event) =>
                                        setPassword(event.target.value)
                                    }
                                    autoComplete="current-password"
                                    required
                                />

                                {formError && (
                                    <p className="auth-error" role="alert">
                                        {formError}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    disabled={submitting}
                                >
                                    {submitting ? "Logging in..." : "Log in"}
                                </button>
                            </form>
                        </div>
                    ) : registerSuccess ? (
                        <div className="auth-form">
                            <h2>Check your email</h2>

                            <p>
                                Your account has been created successfully.
                                We've sent a verification link to:
                            </p>

                            <p className="auth-success">
                                <strong>{registeredEmail}</strong>
                            </p>

                            <p>
                                Open your inbox and click the verification link
                                to activate your account.
                            </p>

                            <button
                                type="button"
                                onClick={() => {
                                    setMode("login");
                                    setRegisterSuccess("");
                                    setRegisteredEmail("");
                                }}
                            >
                                Back to login
                            </button>
                        </div>
                    ) : (

                            <div className="auth-form">
                                <h2>Create your account</h2>
                                <p>Join Connect-Us and start connecting.</p>

                                <form onSubmit={handleRegister}>
                                    <label htmlFor="register-username">Username</label>
                                    <input
                                        id="register-username"
                                        type="text"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        minLength={3}
                                        maxLength={24}
                                        pattern="[A-Za-z0-9_]+"
                                        autoComplete="username"
                                        required
                                    />

                                    <label htmlFor="register-display-name">Display name</label>
                                    <input
                                        id="register-display-name"
                                        type="text"
                                        value={displayName}
                                        onChange={(e) => setDisplayName(e.target.value)}
                                        maxLength={50}
                                        autoComplete="name"
                                        required
                                    />

                                    <label htmlFor="register-email">Email address</label>
                                    <input
                                        id="register-email"
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        maxLength={254}
                                        autoComplete="email"
                                        required
                                    />

                                    <label htmlFor="register-password">Password</label>
                                    <input
                                        id="register-password"
                                        type="password"
                                        value={registerPassword}
                                        onChange={(e) => setRegisterPassword(e.target.value)}
                                        minLength={12}
                                        maxLength={128}
                                        autoComplete="new-password"
                                        required
                                    />

                                    <label htmlFor="confirm-password">Confirm password</label>
                                    <input
                                        id="confirm-password"
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        minLength={12}
                                        maxLength={128}
                                        autoComplete="new-password"
                                        required
                                    />

                                    {registerError && (
                                        <p className="auth-error" role="alert">
                                            {registerError}
                                        </p>
                                    )}

                                    {registerSuccess && (
                                        <p className="auth-success" role="status">
                                            {registerSuccess}
                                        </p>
                                    )}

                                    <button type="submit" disabled={registering}>
                                        {registering ? "Creating account..." : "Create account"}
                                    </button>
                                </form>
                            </div>

                    )}
                </section>
            </main>
        );
    }
