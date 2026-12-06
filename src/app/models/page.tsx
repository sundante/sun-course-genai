import type { Metadata } from "next";
import { Header } from "@/components/course/Header";
import { SunmintzProducts } from "@/components/course/Sunmintz";
import { ModelTracker } from "@/components/models/ModelTracker";

export const metadata: Metadata = {
  title: "AI Model Hub | Learn GenAI",
  description: "Find a model for your task in plain words, or browse every LLM from the major labs, newest first: paywalled, open-weight and open-source models with context, price, size and side-by-side compare, plus benchmark leaderboards and the latest model news.",
};

export default function ModelsPage() {
  return (
    <div className="min-h-screen bg-sun-bg">
      <Header />
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <ModelTracker />
        <SunmintzProducts />
      </main>
    </div>
  );
}
