import { Component, type ErrorInfo, type ReactNode } from "react";
import logo from "../assets/logo.webp";
import Divider from "./Divider";
import { buttonClasses } from "./buttonClasses";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// A page that cannot show what was asked for, in the login card's style, with one way home
export const StatusCard = ({ message }: { message: string }) => (
  <div className="flex flex-col justify-center items-center bg-background h-dvh py-12 px-6">
    <div className="flex flex-col items-center bg-panel rounded-panel shadow-dialog gap-6 px-12 py-10 w-full max-w-sm">
      <div className="flex flex-col items-center gap-3">
        <img src={logo} width={56} height={56} alt="Saku" />
        <h1 className="text-3xl">Saku</h1>
      </div>

      <Divider />

      <p role="alert" className="text-tertiary text-sm leading-relaxed text-center">{message}</p>

      {/* A full page load, so it also works when the page that broke was the router's */}
      <a href="/" className={buttonClasses({ variant: "primary", size: "full" })}>
        Go home
      </a>
    </div>
  </div>
);

export const NotFound = () => <StatusCard message="This page doesn't exist." />;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Catches a page that throws while drawing, so the person sees a way out instead of a blank page
export class CrashBoundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (this.state.crashed) return <StatusCard message="Something broke on this page." />;
    return this.props.children;
  }
}
