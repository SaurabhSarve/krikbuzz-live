import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "../components/ui/Primitives";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center kb-card p-8">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-emerald-400">
        <Compass className="h-6 w-6" />
      </div>
      <h1 className="text-2xl font-extrabold text-white">404 — Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-400">
        That delivery drifted way down the leg side. Let&apos;s get you back to the live crease.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Link to="/">
          <Button>Back Home</Button>
        </Link>
        <Link to="/matches/demo">
          <Button variant="secondary">Live Match</Button>
        </Link>
      </div>
    </div>
  );
}
