"use client";

import dynamic from "next/dynamic";

// Navbar uses Supabase browser client — rendered only on the client
// to avoid attempting env var access during static build
const Navbar = dynamic(() => import("./Navbar"), { ssr: false });

export default function ClientNavbar() {
  return <Navbar />;
}
