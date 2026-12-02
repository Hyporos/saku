import { IconChartBar, IconClose, IconLogOut, IconMenu, IconShield, IconUser } from "./icons";
import { useRef, useState, useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { cn } from "../lib/utils";
import { slide } from "../lib/motion";
import { useAuth } from "../context/auth";
import DialogPanel from "./DialogPanel";
import { Button } from "./Button";
import { buttonClasses } from "./buttonClasses";
import { usePresence } from "../hooks/usePresence";
import { useMenuKeys } from "../hooks/useMenuKeys";
import logo from "../assets/logo.webp";
import { LOGOUT_URL, clearSessionCache } from "../lib/logout";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Who is signed in, in the words the account menus use, and where their switch and logo lead
const useAccount = () => {
  const { user } = useAuth();
  const isAdminPanel = useLocation().pathname.startsWith("/admin");
  // Bees switch between the admin and their own dashboard; members only have the dashboard
  const switchTo = user?.isBee
    ? isAdminPanel
      ? { to: "/dashboard", label: "My dashboard", Icon: IconChartBar }
      : { to: "/admin", label: "Admin panel", Icon: IconShield }
    : null;
  const roleLabel = user?.isOwner ? "Owner" : user?.isBee ? "Bee (Staff)" : "Member";
  const RoleIcon = user?.isBee ? IconShield : IconUser;
  // The logo goes to the person's own home: the admin for bees, the dashboard for members
  const home = user?.isBee ? "/admin" : "/dashboard";
  return { user, switchTo, roleLabel, RoleIcon, home };
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The phone's picture button and the account panel it opens from the right
export const AccountButton = ({ small = false, className }: { small?: boolean; className?: string }) => {
  const { user, switchTo, roleLabel, RoleIcon } = useAccount();
  const [profileOpen, setProfileOpen] = useState(false);
  const profile = usePresence(profileOpen, "panel");
  const closeProfile = () => setProfileOpen(false);
  if (!user) return null;

  return (
    <>
      <button
        onClick={() => setProfileOpen(true)}
        aria-label="Account menu"
        aria-haspopup="dialog"
        aria-expanded={profileOpen}
        className={cn(
          "hit-area relative flex-shrink-0 p-0.5 rounded-full border-2 border-accent/60 hover:border-accent transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50",
          className
        )}
      >
        <img
          className="rounded-full object-cover block"
          src={user.avatar}
          width={small ? 26 : 30}
          height={small ? 26 : 30}
          alt=""
        />
      </button>

      {profile.mounted && (
        <>
          <div
            className={cn(
              "fixed inset-0 bg-black/60 z-panel-scrim md:hidden transition-opacity duration-panel",
              profile.shown ? "opacity-100" : "opacity-0"
            )}
            onClick={closeProfile}
          />

          <DialogPanel
            open={profileOpen}
            onClose={closeProfile}
            aria-label="Account"
            className={cn(
              "fixed right-0 top-0 h-full w-[260px] bg-panel border-l border-tertiary/[8%] z-panel flex flex-col md:hidden",
              slide(profile.shown, "right")
            )}
          >
            {/* Header row: who is signed in, and the close button the drawers have */}
            <div className="flex items-center gap-3 px-5 py-5 border-b border-tertiary/[8%] flex-shrink-0">
              <img
                src={user.avatar}
                alt={user.username}
                className="w-10 h-10 rounded-full object-cover border-2 border-accent/50 flex-shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{user.username}</p>
                <p className="text-xs text-tertiary-heading mt-0.5 flex items-center gap-1">
                  <RoleIcon size={12} className="flex-shrink-0" />
                  {roleLabel}
                </p>
              </div>
              <Button variant="tertiary" size="mobile" onClick={closeProfile} aria-label="Close" className="ml-auto">
                <IconClose size="nav" />
              </Button>
            </div>

            {switchTo && (
              <div className="p-4">
                <Link
                  to={switchTo.to}
                  onClick={closeProfile}
                  className={buttonClasses({ variant: "secondary", size: "full" })}
                >
                  <switchTo.Icon size={12} className="shrink-0" />
                  {switchTo.label}
                </Link>
              </div>
            )}

            {/* Log out pinned at bottom */}
            <div className="mt-auto border-t border-tertiary/[8%] p-4">
              <a
                href={LOGOUT_URL}
                onClick={clearSessionCache}
                className={buttonClasses({ variant: "danger", size: "full" })}
              >
                <IconLogOut size="button" className="shrink-0" />
                Log out
              </a>
            </div>
          </DialogPanel>
        </>
      )}
    </>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface AdminPhoneBarProps {
  /** The section's name, or a grey bar while the session check answers. */
  label: ReactNode;
  /** Opens the admin menu; left out while there is no menu to open yet. */
  onMenu?: () => void;
  menuOpen?: boolean;
  menuId?: string;
}

// An admin screen's top on a phone (decision 48): one 56px bar with the menu, the logo, the section's
// name and the account picture, in place of the header and the admin bar under it
export const AdminPhoneBar = ({ label, onMenu, menuOpen, menuId }: AdminPhoneBarProps) => {
  const { home } = useAccount();
  return (
    <div className="md:hidden flex items-center gap-3 px-4 h-14 bg-panel border-b border-tertiary/[8%] flex-shrink-0">
      {onMenu ? (
        <Button
          variant="tertiary"
          size="mobile"
          onClick={onMenu}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          className="-ml-1.5 -mr-0.5 text-white"
        >
          <IconMenu size="nav" />
        </Button>
      ) : (
        <span aria-hidden className="w-7 h-7 -ml-1.5 -mr-0.5 flex items-center justify-center flex-shrink-0">
          <IconMenu size="nav" />
        </span>
      )}
      <Link
        to={home}
        aria-label="Saku"
        className="relative hit-area flex-shrink-0 rounded-control focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
      >
        <img src={logo} className="w-7 h-7" alt="" />
      </Link>
      <span className="flex-1 min-w-0 font-medium truncate">{label}</span>
      <AccountButton small />
    </div>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Header = () => {
  const { user } = useAuth();
  const location = useLocation();
  const isAdminPanel = location.pathname.startsWith("/admin");

  // Desktop dropdown
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdown = usePresence(dropdownOpen, "popover");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const closeDropdown = () => setDropdownOpen(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useMenuKeys({ open: dropdownOpen, menuRef, onClose: closeDropdown, triggerRef: dropdownRef });
  const toggleDropdown = () => setDropdownOpen((o) => !o);

  const { switchTo, roleLabel, RoleIcon, home } = useAccount();

  return (
    // On a phone the admin screens have one bar instead (AdminPhoneBar, decision 48)
    <section className={cn("flex justify-center bg-panel h-[80px] flex-shrink-0", isAdminPanel && "max-md:hidden")}>
      <div className="flex justify-between items-center w-full px-4 md:px-8">
        <div className="flex items-center gap-24">
          {/* Each page keeps its own h1, so the name here is plain text */}
          <Link
            to={home}
            className="flex items-center gap-4 md:gap-8 rounded-control focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
          >
            <img src={logo} className="w-9 h-9 md:w-12 md:h-12" alt="" />
            <span className="text-2xl md:text-4xl">Saku</span>
          </Link>
        </div>

        <div className="flex items-center gap-8">
          {user && (
            <>
              <AccountButton className="md:hidden" />

              {/* Desktop: pill button with dropdown */}
              <div className="relative hidden md:block" ref={dropdownRef}>
                <button
                  onClick={toggleDropdown}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  className={cn(
                    "flex items-center gap-2.5 rounded-panel pl-2 pr-3 py-1.5 border transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/50",
                    dropdownOpen
                      ? "bg-background/80 border-tertiary/20"
                      : "bg-background/40 border-tertiary/[10%] hover:bg-background/60 hover:border-tertiary/20"
                  )}
                >
                  <img
                    className="border-2 border-accent/60 rounded-full object-cover flex-shrink-0"
                    src={user.avatar}
                    width={30}
                    height={30}
                    alt=""
                  />
                  <span className="text-sm text-white/90 font-medium">{user.username}</span>
                </button>

                {/* Animated dropdown */}
                {dropdown.mounted && (
                  <div
                    ref={menuRef}
                    className={cn(
                      "absolute right-0 top-[calc(100%+8px)] bg-panel border border-tertiary/[8%] rounded-panel shadow-popover p-1 min-w-[190px] z-popover transition-opacity duration-popover",
                      dropdown.shown ? "opacity-100" : "opacity-0 pointer-events-none"
                    )}
                  >
                    <div className="px-4 py-3 border-b border-tertiary/[8%]">
                      <p className="text-sm font-medium">{user.username}</p>
                      <p className="text-xs text-tertiary-heading mt-0.5 flex items-center gap-1">
                        <RoleIcon size={12} className="flex-shrink-0" />
                        {roleLabel}
                      </p>
                    </div>
                    {switchTo && (
                      <Link
                        to={switchTo.to}
                        onClick={closeDropdown}
                        className="flex w-full items-center gap-2 text-left text-sm text-tertiary hover:text-white hover:bg-background/60 rounded-control px-4 py-2.5 transition-colors mt-1 focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/50"
                      >
                        <switchTo.Icon size={12} className="shrink-0" />
                        {switchTo.label}
                      </Link>
                    )}
                    <a
                      href={LOGOUT_URL}
                      onClick={clearSessionCache}
                      className="flex w-full items-center gap-2 text-left text-sm text-danger-text hover:bg-danger/10 rounded-control px-4 py-2.5 transition-colors mt-1 focus:outline-none focus-visible:ring-1 focus-visible:ring-danger/50"
                    >
                      <IconLogOut size="button" className="shrink-0" />
                      Log out
                    </a>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

    </section>
  );
};

export default Header;
