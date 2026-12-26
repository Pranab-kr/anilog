import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { CtaLink } from "@/components/landing/cta-link";
import { LandingSection } from "@/components/landing/landing-section";
import { Reveal } from "@/components/landing/reveal";

export function LandingOutro() {
  return (
    <>
      <LandingSection className="pb-8 sm:pb-12">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/50 px-6 py-14 text-center shadow-none transition-shadow duration-200 ease-[var(--ease-out-soft)] hover:shadow-minimal focus-within:shadow-minimal sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-full size-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]"
            />
            <h2 className="font-display relative text-2xl font-semibold tracking-tight text-balance sm:text-4xl">
              Your backlog isn&apos;t going anywhere.
              <br className="hidden sm:block" /> Might as well keep track of it.
            </h2>
            <p className="relative mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Make an account, import your list, and pick a theme. It takes about
              a minute.
            </p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <CtaLink href="/signup">
                Create your account
                <ArrowRight className="size-4" />
              </CtaLink>
              <CtaLink href="/login" variant="outline">
                Sign in
              </CtaLink>
            </div>
          </div>
        </Reveal>
      </LandingSection>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row sm:px-8">
          <div className="flex items-center gap-2">
            <BrandMark className="size-6" />
            <span className="font-display text-sm font-semibold">AniLog</span>
          </div>

          <nav className="flex items-center gap-5 text-xs text-muted-foreground">
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="transition-colors hover:text-foreground">
              Create account
            </Link>
            <a
              href="https://anilist.co"
              target="_blank"
              rel="noreferrer noopener"
              className="transition-colors hover:text-foreground"
            >
              AniList
            </a>
          </nav>

          <p className="text-xs text-muted-foreground">
            Catalog data from AniList.
          </p>
        </div>
      </footer>
    </>
  );
}
