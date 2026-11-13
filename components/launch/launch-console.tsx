"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Rocket,
  Radio,
  Sparkles,
  Power,
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowRight,
  ShieldCheck,
  Wifi,
  Activity,
  CheckCircle2,
  Tv,
} from "lucide-react";

type LaunchStatus = "idle" | "countdown" | "launched";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  shape: "rect" | "circle";
  alpha: number;
  life: number;
}

export function LaunchConsole() {
  const [status, setStatus] = useState<LaunchStatus>("idle");
  const [countdown, setCountdown] = useState<number>(3);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [lastRemoteKey, setLastRemoteKey] = useState<string | null>(null);
  const [remoteDetected, setRemoteDetected] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  // Sound Synthesizer via Web Audio API (zero external assets needed)
  const playTone = useCallback((freq: number, duration: number, type: OscillatorType = "sine", gainLevel = 0.2) => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Audio autoplay policy fallback
    }
  }, [soundEnabled]);

  const playFanfare = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      // Deep sub-bass drop impact
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(110, ctx.currentTime);
      subOsc.frequency.exponentialRampToValueAtTime(36, ctx.currentTime + 1.2);
      subGain.gain.setValueAtTime(0.4, ctx.currentTime);
      subGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start();
      subOsc.stop(ctx.currentTime + 1.2);

      // Multi-voice chord fanfare (C major / bright harmonic progression)
      const chord = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        const startTime = ctx.currentTime + idx * 0.07;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.12, startTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 2.8);
      });
    } catch {
      // Graceful fallback
    }
  }, [soundEnabled]);

  // Particle Engine for Stage Celebration
  const addParticleBurst = useCallback((count = 160, originX?: number, originY?: number) => {
    if (typeof window === "undefined") return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ox = originX ?? width / 2;
    const oy = originY ?? height / 2;

    const brandColors = [
      "#ffa24c", // Warm Orange
      "#ffbe76", // Light Gold
      "#2bb5d6", // Signal Cyan
      "#70d8f0", // Ice Cyan
      "#ffffff", // Crisp White
      "#176fa6", // Electric Navy
    ];

    const newParticles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 16 + 5;
      newParticles.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 4,
        vy: Math.sin(angle) * speed - Math.random() * 8,
        size: Math.random() * 8 + 4,
        color: brandColors[Math.floor(Math.random() * brandColors.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        shape: Math.random() > 0.4 ? "rect" : "circle",
        alpha: 1,
        life: 1,
      });
    }

    particlesRef.current.push(...newParticles);
  }, []);

  // Continuous animation loop for particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    handleResize();
    window.addEventListener("resize", handleResize);

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28; // Gravity
        p.vx *= 0.985; // Air drag
        p.rotation += p.vRot;
        p.life -= 0.007;
        p.alpha = Math.max(0, p.life);

        if (p.life <= 0 || p.y > canvas.height + 20) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  // Trigger Launch Function
  const triggerLaunch = useCallback(() => {
    if (status !== "idle") return;

    setStatus("countdown");
    setCountdown(3);
    playTone(520, 0.18, "triangle", 0.25);

    let current = 3;
    const timer = setInterval(() => {
      current -= 1;
      if (current > 0) {
        setCountdown(current);
        playTone(520 + (3 - current) * 120, 0.2, "triangle", 0.3);
      } else {
        clearInterval(timer);
        setStatus("launched");
        playFanfare();

        // Initial big center explosion
        addParticleBurst(220);

        // Subsequent flanking celebratory bursts
        setTimeout(() => addParticleBurst(120, window.innerWidth * 0.2, window.innerHeight * 0.4), 400);
        setTimeout(() => addParticleBurst(120, window.innerWidth * 0.8, window.innerHeight * 0.4), 800);
        setTimeout(() => addParticleBurst(150, window.innerWidth * 0.5, window.innerHeight * 0.3), 1300);
        setTimeout(() => addParticleBurst(100, window.innerWidth * 0.3, window.innerHeight * 0.6), 1900);
        setTimeout(() => addParticleBurst(100, window.innerWidth * 0.7, window.innerHeight * 0.6), 2500);
      }
    }, 1000);
  }, [status, playTone, playFanfare, addParticleBurst]);

  // Reset / Rehearsal Function
  const handleReset = useCallback(() => {
    setStatus("idle");
    setCountdown(3);
    particlesRef.current = [];
    playTone(330, 0.15, "sine", 0.15);
  }, [playTone]);

  // Remote clicker keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Presentation clickers commonly transmit PageDown, PageUp, Arrow keys, Space, Enter, or F5
      const forwardKeys = [
        "PageDown",
        "ArrowRight",
        "ArrowDown",
        " ",
        "Enter",
        "F5",
        "n",
        "N",
      ];
      const resetKeys = ["KeyR", "r", "R", "Escape", "PageUp", "ArrowLeft"];

      setRemoteDetected(true);
      setLastRemoteKey(e.key === " " ? "Space" : e.key);

      if (resetKeys.includes(e.key) || resetKeys.includes(e.code)) {
        handleReset();
        return;
      }

      if (forwardKeys.includes(e.key) || forwardKeys.includes(e.code)) {
        if (status === "idle") {
          e.preventDefault();
          triggerLaunch();
        } else if (status === "launched") {
          // Trigger bonus celebratory fireworks on repeated clicks!
          addParticleBurst(90, Math.random() * window.innerWidth, Math.random() * (window.innerHeight * 0.6));
          playTone(660 + Math.random() * 200, 0.15, "triangle", 0.2);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [status, triggerLaunch, handleReset, addParticleBurst, playTone]);

  // Fullscreen Toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full select-none overflow-hidden bg-[#05131f] text-white">
      {/* Background Starfield and Energy Grid */}
      <div 
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, #2bb5d6 1px, transparent 0)",
          backgroundSize: "48px 48px",
        }}
      />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[600px] w-[800px] -translate-x-1/2 rounded-full bg-[#176fa6]/20 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-[450px] w-[600px] -translate-x-1/2 rounded-full bg-[#ffa24c]/10 blur-[130px]" />

      {/* Confetti & Fireworks Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-50 h-full w-full"
      />

      {/* Stage Header / Telemetry Bar */}
      <header className="relative z-30 flex items-center justify-between border-b border-[#176fa6]/40 bg-[#071a2b]/80 px-6 py-4 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0d2942] border border-[#2bb5d6]/40 shadow-[0_0_12px_rgba(43,181,214,0.3)]">
            <Radio className={`h-4 w-4 ${status === "launched" ? "text-[#ffa24c]" : "text-[#2bb5d6]"} animate-pulse`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-[0.24em] text-[#2bb5d6]">
                FreeLanZZers Launch Protocol
              </span>
              <span className="rounded-full bg-[#176fa6]/30 px-2 py-0.5 font-mono text-[10px] text-[#8bb1c7]">
                v1.0 Stage Mode
              </span>
            </div>
            <p className="text-xs text-[#8bb1c7]">Official Chief Guest Activation Console</p>
          </div>
        </div>

        {/* Remote Status Badge & Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#176fa6]/50 bg-[#0d2942]/70 px-4 py-1.5 font-mono text-xs text-[#b5d2e0]">
            <Wifi className={`h-3.5 w-3.5 ${remoteDetected ? "text-[#2bb5d6]" : "text-[#ffa24c] animate-pulse"}`} />
            <span>Remote Clicker:</span>
            <span className={remoteDetected ? "text-[#2bb5d6] font-semibold" : "text-[#ffa24c] font-semibold"}>
              {remoteDetected ? "Connected" : "Armed & Ready"}
            </span>
            {lastRemoteKey && (
              <span className="ml-1 rounded bg-[#176fa6]/40 px-1.5 py-0.5 text-[10px] text-[#70d8f0]">
                Key: {lastRemoteKey}
              </span>
            )}
          </div>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#176fa6]/50 bg-[#0d2942] text-[#b5d2e0] transition-colors hover:border-[#2bb5d6] hover:text-[#2bb5d6]"
            aria-label="Toggle Sound"
            title="Toggle Sound"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#8bb1c7]" />}
          </button>

          <button
            onClick={toggleFullscreen}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#176fa6]/50 bg-[#0d2942] text-[#b5d2e0] transition-colors hover:border-[#2bb5d6] hover:text-[#2bb5d6]"
            aria-label="Toggle Fullscreen"
            title="Stage Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-full border-[#176fa6] bg-transparent text-xs text-[#b5d2e0] hover:bg-[#176fa6]/20 hover:text-white"
          >
            <a href="/">Exit to Site</a>
          </Button>
        </div>
      </header>

      {/* Main Stage Arena */}
      <main className="relative z-20 mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl flex-col items-center justify-center px-6 py-12 text-center">
        {/* IDLE STATE: READY FOR LAUNCH */}
        {status === "idle" && (
          <div className="flex flex-col items-center animate-in fade-in duration-500">
            {/* Top Regional Mission Pill */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#2bb5d6]/40 bg-[#0d2942]/60 px-5 py-2 font-mono text-xs uppercase tracking-widest text-[#2bb5d6] shadow-[0_0_20px_rgba(43,181,214,0.2)]">
              <span className="h-2 w-2 rounded-full bg-[#ffa24c] animate-ping" />
              <span>Phase 1 Inauguration • Mangaluru &amp; Kannur</span>
            </div>

            <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
              Launch FreeLanZZers
            </h1>
            <p className="mt-4 max-w-xl text-base text-[#b5d2e0] sm:text-lg">
              Technology for businesses that don&apos;t have a tech team. Click the ceremonial ignition button or press any button on the presentation remote.
            </p>

            {/* CEREMONIAL PHYSICAL LAUNCH BUTTON */}
            <div className="relative my-12 flex items-center justify-center">
              {/* Outer Pulsing Radar Rings */}
              <div className="absolute h-72 w-72 sm:h-96 sm:w-96 rounded-full border border-[#2bb5d6]/20 animate-ping opacity-60" />
              <div className="absolute h-80 w-80 sm:h-[420px] sm:w-[420px] rounded-full border border-[#ffa24c]/20 animate-pulse" />
              <div className="absolute h-64 w-64 sm:h-80 sm:w-80 rounded-full bg-gradient-to-tr from-[#176fa6]/30 via-transparent to-[#ffa24c]/20 blur-xl" />

              {/* Central Glowing Physical Trigger */}
              <button
                onClick={triggerLaunch}
                className="group relative flex h-52 w-52 sm:h-64 sm:w-64 flex-col items-center justify-center rounded-full border-4 border-[#ffa24c] bg-gradient-to-b from-[#ffa24c] to-[#e67e22] text-[#0d2942] shadow-[0_0_50px_rgba(255,162,76,0.5)] transition-all duration-300 hover:scale-105 hover:shadow-[0_0_80px_rgba(255,162,76,0.8)] active:scale-95 cursor-pointer"
                aria-label="Official Launch Trigger"
              >
                <div className="absolute inset-2 rounded-full border-2 border-dashed border-[#0d2942]/40 group-hover:rotate-45 transition-transform duration-700" />
                <Power className="h-16 w-16 sm:h-20 sm:w-20 transition-transform group-hover:scale-110" />
                <span className="mt-2 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider">
                  Official Launch
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest opacity-80">
                  Tap / Click Remote
                </span>
              </button>
            </div>

            {/* Remote Clicker Instructions Bar */}
            <div className="rounded-2xl border border-[#176fa6]/40 bg-[#071a2b]/90 p-5 shadow-2xl backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-xs text-[#8bb1c7]">
                <span className="flex items-center gap-1.5 text-[#2bb5d6]">
                  <Tv className="h-4 w-4" /> Presentation Remote Keys:
                </span>
                <span className="rounded-md border border-[#176fa6] bg-[#0d2942] px-2.5 py-1 text-white">
                  [NEXT SLIDE]
                </span>
                <span className="rounded-md border border-[#176fa6] bg-[#0d2942] px-2.5 py-1 text-white">
                  [PAGE DOWN]
                </span>
                <span className="rounded-md border border-[#176fa6] bg-[#0d2942] px-2.5 py-1 text-white">
                  [SPACE / ENTER]
                </span>
                <span className="rounded-md border border-[#176fa6] bg-[#0d2942] px-2.5 py-1 text-white">
                  [ARROW RIGHT]
                </span>
              </div>
            </div>
          </div>
        )}

        {/* COUNTDOWN STATE */}
        {status === "countdown" && (
          <div className="flex flex-col items-center animate-in zoom-in-75 duration-300">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#2bb5d6] animate-pulse">
              System Ignition Protocol Active
            </p>
            <div className="relative my-8 flex h-64 w-64 items-center justify-center rounded-full border-4 border-[#2bb5d6] bg-[#071a2b] shadow-[0_0_80px_rgba(43,181,214,0.6)]">
              <span className="text-8xl font-black tracking-tighter text-[#ffa24c] animate-bounce">
                {countdown}
              </span>
            </div>
            <p className="font-mono text-sm text-[#b5d2e0]">
              Connecting regional commerce hubs &amp; student developer network...
            </p>
          </div>
        )}

        {/* LAUNCHED / CELEBRATION STATE */}
        {status === "launched" && (
          <div className="flex flex-col items-center animate-in zoom-in-90 duration-700">
            {/* Live Status Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#2bb5d6] bg-[#0d2942] px-6 py-2.5 font-mono text-xs uppercase tracking-[0.24em] text-[#2bb5d6] shadow-[0_0_30px_rgba(43,181,214,0.4)]">
              <CheckCircle2 className="h-4 w-4 text-[#2bb5d6]" />
              <span>Platform Officially Live Across Regions</span>
            </div>

            <h1 className="max-w-4xl text-5xl font-black tracking-tight text-white sm:text-7xl md:text-8xl">
              FreeLanZZers is <span className="text-[#ffa24c]">Live!</span>
            </h1>

            <p className="mt-5 max-w-2xl text-lg text-[#b5d2e0] sm:text-xl">
              Mangaluru &amp; Kannur local commerce operating system is now operational. Empowering local businesses with direct ordering, WhatsApp automation, and student-powered digital engineering.
            </p>

            {/* Operational Telemetry Grid */}
            <div className="mt-10 grid w-full max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-[#176fa6]/50 bg-[#071a2b]/90 p-4 text-left">
                <ShieldCheck className="h-5 w-5 text-[#2bb5d6]" />
                <div className="mt-3 font-mono text-lg font-bold text-white">100% Locked</div>
                <div className="text-[11px] text-[#8bb1c7]">10-Transaction Delivery Guarantee</div>
              </div>

              <div className="rounded-xl border border-[#176fa6]/50 bg-[#071a2b]/90 p-4 text-left">
                <Activity className="h-5 w-5 text-[#ffa24c]" />
                <div className="mt-3 font-mono text-lg font-bold text-white">0% Cut</div>
                <div className="text-[11px] text-[#8bb1c7]">Zero Aggregator Commission</div>
              </div>

              <div className="rounded-xl border border-[#176fa6]/50 bg-[#071a2b]/90 p-4 text-left">
                <Radio className="h-5 w-5 text-[#2bb5d6]" />
                <div className="mt-3 font-mono text-lg font-bold text-white">Phase 1</div>
                <div className="text-[11px] text-[#8bb1c7]">Mangaluru &amp; Kannur Hubs</div>
              </div>

              <div className="rounded-xl border border-[#176fa6]/50 bg-[#071a2b]/90 p-4 text-left">
                <Sparkles className="h-5 w-5 text-[#ffa24c]" />
                <div className="mt-3 font-mono text-lg font-bold text-white">Student + QA</div>
                <div className="text-[11px] text-[#8bb1c7]">Central Engineering Quality</div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-[#ffa24c] px-8 py-6 text-base font-semibold text-[#0d2942] transition-all hover:bg-[#ffb36d] hover:shadow-[0_0_30px_rgba(255,162,76,0.5)]"
              >
                <a href="/">
                  Explore Main Website <ArrowRight className="ml-2 h-5 w-5" />
                </a>
              </Button>

              <Button
                onClick={() => {
                  addParticleBurst(180);
                  playFanfare();
                }}
                variant="outline"
                size="lg"
                className="rounded-full border-[#2bb5d6] bg-[#071a2b] px-6 py-6 text-sm text-[#2bb5d6] hover:bg-[#2bb5d6]/10"
              >
                <Sparkles className="mr-2 h-4 w-4" /> Burst More Fireworks
              </Button>

              <Button
                onClick={handleReset}
                variant="ghost"
                size="lg"
                className="rounded-full text-xs text-[#8bb1c7] hover:bg-[#176fa6]/20 hover:text-white"
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" /> Re-arm Launch (Rehearsal)
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* Footer Credentials */}
      <footer className="relative z-20 border-t border-[#176fa6]/30 bg-[#071a2b]/60 px-6 py-4 text-center font-mono text-xs text-[#8bb1c7]">
        FreeLanZZers Technologies • Founding Team: Muhammed Shameer · Humraz Afsal · Safwan M
      </footer>
    </div>
  );
}
