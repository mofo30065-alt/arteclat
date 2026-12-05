import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false, follow: false },
};

export default function ConnexionPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <Link href="/" className="mx-auto mb-10 block w-fit">
          <Image
            src="/brand/svg/logo-horizontal-noir.svg"
            alt="Art Éclat"
            width={180}
            height={70}
          />
        </Link>
        <h1 className="mb-6 text-center font-heading text-xl uppercase tracking-[0.06em]">
          Connexion
        </h1>
        <SignInForm />
      </div>
    </main>
  );
}
