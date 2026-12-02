import { IconDiscord, IconLoader } from "../components/icons";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { clearSignedOutNotice, hasSignedOutNotice, useAuth } from "../context/auth";
import { buttonClasses } from "../components/buttonClasses";
import { cn } from "../lib/utils";
import { apiBase } from "../config/apiBase";
import logo from "../assets/logo.webp";
import Divider from "../components/Divider";
import { usePageTitle } from "../hooks/usePageTitle";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const ERROR_MESSAGES: Record<string, string> = {
  friends:
    "Your Discord account has the Friends role and cannot access Saku.",
  not_in_guild: "Your Discord account is not a member of Saku.",
  auth_failed: "Authentication failed. Please try again.",
  no_code: "Authorization was denied. Please try again.",
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Login = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const errorKey = searchParams.get("error");
  // Said once, when a session ended mid-use and sent them here
  const [signedOut] = useState(hasSignedOutNotice);
  usePageTitle(null);
  useEffect(() => clearSignedOutNotice(), []);
  // After the tap the browser is on its way to Discord: the button shows Button's loading look
  const [leaving, setLeaving] = useState(false);
  // Back from Discord can restore this page as it was left: the button comes back
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setLeaving(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // Redirect already-authenticated users directly to the dashboard
  useEffect(() => {
    if (!isLoading && user) navigate("/", { replace: true });
  }, [user, isLoading, navigate]);

  // Nothing to sign in to until the session check answers: the still logo of the first paint
  if (isLoading || user) {
    return (
      <div className="flex justify-center items-center bg-background h-dvh">
        <img src={logo} width={56} height={56} alt="" />
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-center items-center bg-background h-dvh py-12 px-6">
      {/* Login card */}
      <div className="flex flex-col items-center bg-panel rounded-panel shadow-dialog gap-6 px-6 sm:px-12 py-10 w-full max-w-sm">
        <div className="flex flex-col items-center gap-3">
          <img src={logo} width={56} height={56} alt="Saku" />
          <h1 className="text-3xl">Saku</h1>
        </div>

        <Divider />

        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-tertiary text-sm leading-relaxed">
            Sign in with your Discord account to access your dashboard. Your
            account must be a member of Saku.
          </p>
          {signedOut && !errorKey && (
            <p role="status" className="text-xs text-tertiary/50">You were signed out. Sign in again.</p>
          )}
        </div>

        {/* OAuth2 error feedback */}
        {errorKey && ERROR_MESSAGES[errorKey] && (
          <div role="alert" className="bg-danger/10 border border-danger/30 rounded-control px-4 py-3 w-full">
            <p className="text-danger-text text-sm text-center">
              {ERROR_MESSAGES[errorKey]}
            </p>
          </div>
        )}

        {/* Redirect to the Express OAuth2 login handler */}
        <a
          href={`${apiBase}/auth/login`}
          onClick={() => setLeaving(true)}
          aria-busy={leaving || undefined}
          aria-disabled={leaving || undefined}
          className={buttonClasses({ variant: "discord", size: "lg", className: cn("w-full gap-3", leaving && "pointer-events-none") })}
        >
          <span className={cn("inline-flex items-center justify-center gap-3 transition-opacity duration-fast", leaving ? "opacity-0" : "opacity-100")}>
            <IconDiscord size={20} />
            Login with Discord
          </span>
          {leaving && (
            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <IconLoader className="animate-spin" size="row" />
            </span>
          )}
        </a>
      </div>
    </div>
  );
};

export default Login;
