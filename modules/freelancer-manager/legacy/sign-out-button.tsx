"use client";

import { signOut } from "next-auth/react";

export default function SignOutButton() {
  return (
    <button className="auth-signout" type="button" onClick={() => signOut({ callbackUrl: "/login" })}>
      تسجيل الخروج
    </button>
  );
}
