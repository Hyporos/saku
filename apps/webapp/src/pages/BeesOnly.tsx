import { FaSignOutAlt } from "react-icons/fa";
import useAuth from "../hooks/useAuth";
import logo from "../assets/logo.webp";
import { Button } from "../components/Button";
import { LOGOUT_URL, clearSessionCache } from "../lib/logout";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const logOut = () => {
  clearSessionCache();
  window.location.assign(LOGOUT_URL);
};

const BeesOnly = () => {
  const { user } = useAuth();

  return (
    <div className="flex flex-col justify-center items-center bg-background h-dvh py-12 px-4">
      <div className="flex flex-col items-center bg-panel rounded-xl drop-shadow-[0_0_12px_rgba(0,0,0,0.4)] gap-6 px-8 sm:px-12 py-10 w-full max-w-sm">
        <div className="flex flex-col items-center gap-3">
          <img src={logo} width={56} height={56} alt="Saku" />
          <h1 className="text-3xl">Saku</h1>
        </div>

        <div className="bg-tertiary/20 rounded-full w-full h-px" />

        <p className="text-tertiary text-sm leading-relaxed text-center">
          Hi <span className="text-accent">{user?.username}</span>, this dashboard is for bees only.
        </p>

        <Button variant="danger" size="full" icon={<FaSignOutAlt size={12} />} onClick={logOut}>
          Log out
        </Button>
      </div>
    </div>
  );
};

export default BeesOnly;
