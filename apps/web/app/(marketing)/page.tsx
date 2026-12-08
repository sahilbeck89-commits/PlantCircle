import Link from "next/link";
import {
  QrCode,
  BellRing,
  History,
  ArrowRight,
  Sparkles,
  Users,
  Building2,
  GraduationCap,
  Sprout,
  CheckCircle2,
} from "lucide-react";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const FEATURES = [
  {
    icon: QrCode,
    title: "QR Plant Care Cards",
    description:
      "Every plant gets a dedicated public care card. Anyone passing by can scan the tag to check soil needs and log a watering—no app download or account required.",
  },
  {
    icon: BellRing,
    title: "Smart Group Reminders",
    description:
      "Coordinate watering across roommates, classmates, or office teams. Prevent accidental double-watering with real-time recently-watered safeguards.",
  },
  {
    icon: History,
    title: "Shared Care History",
    description:
      "Keep a calm, transparent log of who watered each plant and when, so shared greenery thrives even across semester breaks and busy weeks.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Add your shared plants",
    description:
      "Create a circle for your hostel wing, classroom, or studio and add each plant with its watering and sunlight rhythm.",
  },
  {
    step: "02",
    title: "Place the QR care tag",
    description:
      "Print or attach the unique QR code to the pot. Each tag links directly to that plant's mobile-friendly care card.",
  },
  {
    step: "03",
    title: "Scan, water, and stay in sync",
    description:
      "Anyone can scan, tap “I watered it,” and leave their name. If it was already watered today, PlantCircle gently tells them to skip.",
  },
];

const COMMUNITIES = [
  {
    icon: Building2,
    title: "Hostels & Co-living",
    description: "Keep shared lounges and balconies lush across rotating residents.",
  },
  {
    icon: GraduationCap,
    title: "Colleges & Classrooms",
    description: "Turn botanical care into a shared habit for labs and student halls.",
  },
  {
    icon: Users,
    title: "Offices & Studios",
    description: "Give hybrid teams effortless clarity on which plants need water today.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F2] text-[#26352B]">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E4E7DC] bg-[#F7F8F2]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <PlantCircleLogo href="/" />

          <nav className="hidden items-center gap-8 text-sm text-[#5A6B5F] md:flex">
            <a href="#features" className="hover:text-[#26352B] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#26352B] transition-colors">
              How it works
            </a>
            <Link href="/p/qr_monstera_01" className="hover:text-[#26352B] transition-colors">
              Live QR Demo
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-[12px] px-3.5 py-2 text-sm font-medium text-[#26352B] hover:bg-[#E4E7DC]/50 transition-colors"
            >
              Sign in
            </Link>
            <Link href="/signup">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section — Oura-inspired generous breathing room */}
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-20 sm:px-6 sm:pt-20 sm:pb-28 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="space-y-8 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D2D8C8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#245C43]">
                <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Community plant care, simplified</span>
              </div>

              <div className="space-y-5">
                <h1 className="text-4xl font-medium tracking-tight text-[#26352B] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                  Shared plant care, one scan away.
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[#5A6B5F] sm:text-lg">
                  Bring people together to grow greener spaces. Track plant care,
                  coordinate watering and build thriving plant communities.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/signup">
                  <Button size="lg" className="w-full sm:w-auto">
                    Get Started
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto"
                  >
                    Explore how it works
                  </Button>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[#5A6B5F]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#245C43]" aria-hidden="true" />
                  No account needed to scan QR cards
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#245C43]" aria-hidden="true" />
                  Prevents accidental double-watering
                </span>
              </div>
            </div>

            {/* Hero Botanical Imagery + Floating Preview Card */}
            <div className="relative lg:col-span-6">
              <div className="overflow-hidden rounded-[18px] border border-[#E4E7DC] bg-white elevation-floating">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F1F3EA]">
                  <img
                    src="/images/hero-botanical.jpg"
                    alt="Sunlit communal indoor space filled with healthy potted plants"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              {/* Floating QR Scan Preview */}
              <Link
                href="/p/qr_monstera_01"
                className="mt-4 block sm:mt-0 sm:absolute sm:-bottom-6 sm:-left-6 sm:w-72"
              >
                <Card
                  elevation="floating"
                  className="p-4 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#245C43] text-white">
                      <QrCode className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#245C43]">
                        Oakwood Lounge · Scan preview
                      </p>
                      <p className="truncate text-sm font-medium text-[#26352B]">
                        Monstera Deliciosa
                      </p>
                      <p className="text-xs text-[#5A6B5F]">
                        Due today · Tap to test care card
                      </p>
                    </div>
                  </div>
                </Card>
              </Link>
            </div>
          </div>
        </section>

        {/* Three Feature Cards */}
        <section
          id="features"
          className="border-t border-[#E4E7DC] bg-white/60 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium uppercase tracking-widest text-[#245C43]">
                Designed for shared spaces
              </p>
              <h2 className="text-3xl font-medium tracking-tight text-[#26352B] sm:text-4xl">
                Thoughtful tools that keep every leaf accounted for.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    elevation="resting"
                    className="p-7 space-y-4"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#F7F8F2] text-[#245C43] border border-[#E4E7DC]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-medium text-[#26352B]">
                      {feature.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#5A6B5F]">
                      {feature.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How PlantCircle Works */}
        <section id="how-it-works" className="py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl space-y-3">
                <p className="text-xs font-medium uppercase tracking-widest text-[#245C43]">
                  How PlantCircle works
                </p>
                <h2 className="text-3xl font-medium tracking-tight text-[#26352B] sm:text-4xl">
                  From a quiet corner pot to a shared ritual.
                </h2>
              </div>
              <Link href="/p/qr_monstera_01">
                <Button variant="outline">
                  Try a live QR care card
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-[16px] border border-[#E4E7DC] bg-white p-7 space-y-4"
                >
                  <span className="inline-flex rounded-full bg-[#E8C978]/35 px-3 py-1 text-xs font-medium text-[#26352B]">
                    Step {item.step}
                  </span>
                  <h3 className="text-lg font-medium text-[#26352B]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#5A6B5F]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Community Benefits */}
        <section className="border-t border-[#E4E7DC] bg-[#F1F3EA] py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium uppercase tracking-widest text-[#245C43]">
                Built for communities
              </p>
              <h2 className="text-3xl font-medium tracking-tight text-[#26352B] sm:text-4xl">
                Where shared responsibility grows greener rooms.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {COMMUNITIES.map((community) => {
                const Icon = community.icon;
                return (
                  <Card
                    key={community.title}
                    elevation="flat"
                    className="p-7 space-y-3 bg-white"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#A8BFA3]/25 text-[#245C43]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-medium text-[#26352B]">
                      {community.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#5A6B5F]">
                      {community.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Signup CTA */}
        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <Card
              elevation="floating"
              className="rounded-[18px] bg-[#245C43] p-8 text-white sm:p-12 border-0"
            >
              <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
                <div className="max-w-xl space-y-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-[#E8C978]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ready in minutes</span>
                  </div>
                  <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">
                    Start your first community plant circle today.
                  </h2>
                  <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                    Explore the dashboard or test a public QR care card right away.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row md:flex-col shrink-0">
                  <Link href="/signup">
                    <Button
                      size="lg"
                      variant="accent"
                      className="w-full justify-center"
                    >
                      Get Started
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link href="/dashboard">
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full justify-center border-white/25 bg-white/10 text-white hover:bg-white/20"
                    >
                      View Demo Dashboard
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E4E7DC] bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="space-y-1.5">
            <PlantCircleLogo href="/" size="sm" />
            <p className="text-xs text-[#5A6B5F]">
              Botanical community care for hostels, classrooms, and shared spaces.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5A6B5F]">
            <Link href="/dashboard" className="hover:text-[#26352B]">
              Dashboard
            </Link>
            <Link href="/p/qr_monstera_01" className="hover:text-[#26352B]">
              Sample QR Card
            </Link>
            <Link href="/login" className="hover:text-[#26352B]">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-[#26352B]">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

