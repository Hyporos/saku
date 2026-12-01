import { useRef, useState, useEffect } from "react";
import { Link, useLocation } from "react-router";
import { cn } from "../lib/utils";
import { useAuth } from "../context/auth";
import DialogPanel from "./DialogPanel";
import { Button } from "./Button";
import { buttonClasses } from "./buttonClasses";
import { usePresence } from "../hooks/usePresence";
import { useMenuKeys } from "../hooks/useMenuKeys";
import logo from "../assets/logo.webp";
import { LOGOUT_URL, clearSessionCache } from "../lib/logout";
import { FaSignOutAlt, FaShieldAlt, FaUserAlt, FaChartBar, FaTimes } from "react-icons/fa";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Header = () => {
  const { user } = useAuth();
  const location = useLocation();
  const isAdminPanel = location.pathname.startsWith("/admin");

  // Desktop dropdown
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdown = usePresence(dropdownOpen, "popover");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Mobile profile sidebar
  const [profileOpen, setProfileOpen] = useState(false);
  const profile = usePresence(profileOpen, "panel");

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

  const openProfile = () => setProfileOpen(true);
  const closeProfile = () => setProfileOpen(false);

  // Bees switch between the admin and their own dashboard; members only have the dashboard
  const switchTo = user?.isBee
    ? isAdminPanel
      ? { to: "/dashboard", label: "My dashboard", Icon: FaChartBar }
      : { to: "/admin", label: "Admin panel", Icon: FaShieldAlt }
    : null;

  const roleLabel =
    user?.isOwner ? "Owner" : user?.isBee ? "Bee (Staff)" : "Member";
  const RoleIcon = user?.isBee ? FaShieldAlt : FaUserAlt;
  // The logo goes to the person's own home: the admin for bees, the dashboard for members
  const home = user?.isBee ? "/admin" : "/dashboard";

  return (
    <section className="flex justify-center bg-panel h-[80px] flex-shrink-0">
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
              {/* Mobile: bare avatar → opens right sidebar */}
              <button
                onClick={openProfile}
                aria-label="Account menu"
                aria-haspopup="dialog"
                aria-expanded={profileOpen}
                className="hit-area relative md:hidden p-0.5 rounded-full border-2 border-accent/60 hover:border-accent transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
              >
                <img
                  className="rounded-full object-cover block"
                  src={user.avatar}
                  width={30}
                  height={30}
                  alt=""
                />
              </button>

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
                      "absolute right-0 top-[calc(100%+8px)] bg-panel border border-tertiary/[8%] rounded-panel shadow-popover p-1 min-w-[190px] z-popover transition-all duration-popover origin-top-right",
                      dropdown.shown ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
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
                        <switchTo.Icon size={12} className="mb-px shrink-0" />
                        {switchTo.label}
                      </Link>
                    )}
                    <a
                      href={LOGOUT_URL}
                      onClick={clearSessionCache}
                      className="flex w-full items-center gap-2 text-left text-sm text-danger-text hover:bg-danger/10 rounded-control px-4 py-2.5 transition-colors mt-1 focus:outline-none focus-visible:ring-1 focus-visible:ring-danger/50"
                    >
                      <FaSignOutAlt size={12} className="mb-px shrink-0" />
                      Log out
                    </a>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile profile sidebar */}
      {profile.mounted && (
        <>
          {/* Backdrop */}
          <div
            className={cn(
              "fixed inset-0 bg-black/60 z-panel-scrim md:hidden transition-opacity duration-panel",
              profile.shown ? "opacity-100" : "opacity-0"
            )}
            onClick={closeProfile}
          />

          {/* Panel */}
          <DialogPanel
            open={profileOpen}
            onClose={closeProfile}
            aria-label="Account"
            className={cn(
              "fixed right-0 top-0 h-full w-[260px] bg-panel border-l border-tertiary/[8%] z-panel flex flex-col md:hidden transition-transform duration-panel",
              profile.shown ? "translate-x-0" : "translate-x-full"
            )}
          >
            {/* Header row: who is signed in, and the close button the drawers have */}
            {user && (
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
                  <FaTimes size={16} />
                </Button>
              </div>
            )}

            {switchTo && (
              <div className="p-4">
                <Link
                  to={switchTo.to}
                  onClick={closeProfile}
                  className={buttonClasses({ variant: "secondary", size: "full" })}
                >
                  <switchTo.Icon size={12} className="mb-0.5 shrink-0" />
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
                <FaSignOutAlt size={12} className="mb-0.5 shrink-0" />
                Log out
              </a>
            </div>
          </DialogPanel>
        </>
      )}
    </section>
  );
};

export default Header;
