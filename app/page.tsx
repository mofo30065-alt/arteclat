import Image from "next/image";

// Page provisoire (phase 0). Remplacée par l'accueil complet en phase 6.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-24 text-center">
      <Image
        src="/brand/svg/logo-horizontal-noir.svg"
        alt="Art Éclat"
        width={283}
        height={110}
        priority
      />
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">
        Galerie d&apos;art contemporain en ligne
      </h1>
      <p className="max-w-prose text-text-muted">Site en construction.</p>
    </main>
  );
}
