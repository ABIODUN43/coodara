import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { RouteLoadingFallback } from "@/components/common/RouteLoadingFallback";

export function AppLayout() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Outlet />
    </Suspense>
  );
}
