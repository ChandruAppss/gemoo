import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";
import { AuthForm } from "../ui/auth-form";
import shell from "../ui/auth-shell.module.css";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // already signed in → nothing to do here
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (await wire().getCurrentCustomer(token)) redirect("/dashboard");
  return (
    <div className={shell.screen}>
      <Link href="/" className={shell.back}>← Back to site</Link>
      <div className={shell.panel}>
        <section className={shell.side}>
          <div>
            <h2 className={shell.tagline}>Every gem buyer, one search away.</h2>
            <p className={shell.sideSub}>Numbers you can message — never a message sent for you.</p>
          </div>
        </section>
        <section className={shell.formSide}>
          <div className={shell.formInner}>
            <div className={shell.mark}>💎 Gem<span>ooo</span></div>
            <AuthForm mode="login" />
          </div>
        </section>
      </div>
    </div>
  );
}
