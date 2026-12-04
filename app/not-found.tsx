import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

export const metadata: Metadata = { title: "Page introuvable" };

/** 404 des adresses inconnues (hors des pages du site). */
export default function NotFound() {
  return (
    <>
      <header className="flex justify-center border-b border-border bg-bg-alt py-5">
        <Link
          href="/"
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text"
        >
          <Image
            src="/brand/svg/logo-horizontal-noir.svg"
            alt="Art Éclat, retour à l'accueil"
            width={103}
            height={40}
            className="h-10 w-auto"
          />
        </Link>
      </header>
      <main className="flex flex-1 flex-col">
        <NotFoundContent />
      </main>
    </>
  );
}
