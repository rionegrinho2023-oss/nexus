import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import {
  AnalyticsSpotlight,
  AutopilotSpotlight,
  CtaBanner,
  Faq,
  Features,
  Hero,
  HowItWorks,
  Pricing,
  Products,
  StudioSpotlight,
} from "@/components/landing";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Features />
        <Products />
        <StudioSpotlight />
        <AutopilotSpotlight />
        <AnalyticsSpotlight />
        <HowItWorks />
        <Pricing />
        <Faq />
        <CtaBanner />
      </main>
      <Footer />
    </>
  );
}
