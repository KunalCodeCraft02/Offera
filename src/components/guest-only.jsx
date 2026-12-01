"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui";
import { useAuth } from "@/lib/client";

function homeForRole(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "MERCHANT") return "/merchant";
  return "/profile";
}

export function GuestOnly({ children }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) router.replace(homeForRole(user.role));
  }, [loading, router, user]);

  if (loading || user) return <div className="flex min-h-dvh items-center justify-center bg-paper"><PageLoader /></div>;
  return children;
}
