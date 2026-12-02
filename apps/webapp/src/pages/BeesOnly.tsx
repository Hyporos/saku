import { IconChartBar, IconLogOut } from "../components/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../context/auth";
import logo from "../assets/logo.webp";
import { Button } from "../components/Button";
import { LOGOUT_URL, clearSessionCache } from "../lib/logout";
import Divider from "../components/Divider";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const logOut = () => {
  clearSessionCache();
  window.location.assign(LOGOUT_URL);
};

const BeesOnly = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex flex-col justify-center items-center bg-background h-dvh py-12 px-6">
      <div className="flex flex-col items-center bg-panel rounded-panel shadow-dialog gap-6 px-12 py-10 w-full max-w-sm">
        <div className="flex flex-col items-center gap-3">
          {/* The picture at its full size (decision 56) */}
          <img src={logo} width={96} height={96} alt="Saku" />
          <h1 className="text-3xl">Saku</h1>
        </div>

        <Divider />

        <p className="text-tertiary text-sm leading-relaxed text-center">
          Hi <span className="text-accent">{user?.username}</span>, the admin panel is for bees only.
        </p>

        <div className="flex flex-col gap-3 w-full">
          <Button variant="primary" size="full" icon={<IconChartBar size="button" />} onClick={() => navigate("/dashboard")}>
            Go to my dashboard
          </Button>
          <Button variant="danger" size="full" icon={<IconLogOut size="button" />} onClick={logOut}>
            Log out
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BeesOnly;
