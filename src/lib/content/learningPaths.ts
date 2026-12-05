import { Bot, GraduationCap, Route, Wrench, type LucideIcon } from "lucide-react";

// The four ways into the course, shared by the home page and /start.
// `start` is where the path begins: a module slug (its overview page) or a full href.
export interface LearningPath {
  label: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  start: string;
  startLabel: string;
}

export const LEARNING_PATHS: LearningPath[] = [
  { label: "A", icon: Bot, title: "App & Agent Builder", desc: "Build on top of models - Foundation Models, Evaluation and Prompt & Context Engineering, then the agent fundamentals and the Building with LLMs & Agents track.", start: "foundation-models", startLabel: "Foundation Models" },
  { label: "B", icon: GraduationCap, title: "Interview Prep", desc: "Accelerated review through each module's Q&A bank and its graded quiz.", start: "/quiz/all", startLabel: "the quizzes" },
  { label: "C", icon: Wrench, title: "Hands-On", desc: "Code labs from a raw PyTorch training loop to QLoRA fine-tuning, vLLM serving and multi-framework agents.", start: "/learn/pytorch/codelabs-01-raw-pytorch-classifier", startLabel: "the first code lab" },
  { label: "D", icon: Route, title: "Full Sequence", desc: "Every module in order: math and systems foundations, then large language models, AI agents, building products with both, running them in production, and the industry frontier - the recommended path.", start: "python-and-systems", startLabel: "module 01" },
];

/** A path's first page: module slugs resolve to that module's overview */
export function pathHref(path: LearningPath): string {
  return path.start.startsWith("/") ? path.start : `/learn/${path.start}/index`;
}
