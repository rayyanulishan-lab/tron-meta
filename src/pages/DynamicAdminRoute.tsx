import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { checkAdminSlug } from "@/lib/adminApi";
import ControlPanel from "./ControlPanel";
import NotFound from "./NotFound";
import { Loader2 } from "lucide-react";

/**
 * Catch-all route: asks the backend whether the current path matches the
 * admin slug stored in the database. The slug itself is never exposed.
 */
export default function DynamicAdminRoute() {
  const location = useLocation();
  const path = location.pathname.replace(/^\/+|\/+$/g, "");
  const [state, setState] = useState<"checking" | "admin" | "notfound">("checking");

  useEffect(() => {
    let alive = true;
    if (!path || path.includes("/")) {
      setState("notfound");
      return;
    }
    setState("checking");
    checkAdminSlug(path)
      .then((ok) => alive && setState(ok ? "admin" : "notfound"))
      .catch(() => alive && setState("notfound"));
    return () => {
      alive = false;
    };
  }, [path]);

  if (state === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (state === "admin") return <ControlPanel />;
  return <NotFound />;
}
