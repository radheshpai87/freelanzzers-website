import { Metadata } from "next";
import { LaunchConsole } from "@/components/launch/launch-console";

export const metadata: Metadata = {
  robots: { index: false },
  title: "Launch Ceremony • FreeLanZZers",
  description: "Official Ceremonial Launch Console for FreeLanZZers Technologies. Supports presentation clicker remotes, tactile ceremonial trigger, and regional activation.",
};

export default function LaunchPage() {
  return <LaunchConsole />;
}
