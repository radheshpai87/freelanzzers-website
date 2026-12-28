"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Rocket, ArrowRight } from "lucide-react";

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
  const router = useRouter();
  const [isLaunching, setIsLaunching] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  // Web Audio Synthesizer Fanfare (zero external audio file dependency)
  const playFanfare = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      // Sub-bass impact
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(100, ctx.currentTime);
      subOsc.frequency.exponentialRampToValueAtTime(36, ctx.currentTime + 1.2);
      subGain.gain.setValueAtTime(0.35, ctx.currentTime);
      subGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start();
      subOsc.stop(ctx.currentTime + 1.2);

      // Multi-voice chord fanfare (harmonic progression)
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        const startTime = ctx.currentTime + idx * 0.06;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.12, startTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 2.4);
      });
    } catch {
      // Audio autoplay fallback
    }
  }, []);

  // Particle Engine for Confetti Celebration
  const addParticleBurst = useCallback((count = 180, originX?: number, originY?: number) => {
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
      const speed = Math.random() * 18 + 6;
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

  // Animation frame loop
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

  // Launch Trigger: fires celebration, then navigates to landing page
  const handleLaunch = useCallback(() => {
    if (isLaunching) return;
    setIsLaunching(true);

    // Audio & Confetti burst
    playFanfare();
    addParticleBurst(220);
    setTimeout(() => addParticleBurst(140, window.innerWidth * 0.25, window.innerHeight * 0.4), 300);
    setTimeout(() => addParticleBurst(140, window.innerWidth * 0.75, window.innerHeight * 0.4), 600);

    // Smooth redirect to landing page
    setTimeout(() => {
      router.push("/");
    }, 1400);
  }, [isLaunching, playFanfare, addParticleBurst, router]);

  // Remote clicker keyboard listener (Space, Enter, PageDown, ArrowRight, F5)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const triggerKeys = [
        "PageDown",
        "ArrowRight",
        "ArrowDown",
        " ",
        "Enter",
        "F5",
        "n",
        "N",
      ];

      if (triggerKeys.includes(e.key) || triggerKeys.includes(e.code)) {
        e.preventDefault();
        handleLaunch();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleLaunch]);

  return (
    <div className="relative flex min-h-screen w-full select-none flex-col items-center justify-center overflow-hidden bg-[#05131f] text-white px-6">
      {/* Background Soft Glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-[#176fa6]/20 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-[400px] w-[500px] -translate-x-1/2 rounded-full bg-[#ffa24c]/10 blur-[120px]" />

      {/* Confetti & Fireworks Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-50 h-full w-full"
      />

      <div className="relative z-20 flex flex-col items-center text-center max-w-xl">
        {/* Emblem */}
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#071a2b] border border-[#176fa6]/50 shadow-[0_0_25px_rgba(43,181,214,0.25)]">
          <img
            src="/freelanzzers-emblem-dark.webp"
            alt="FreeLanZZers emblem"
            className="h-10 w-10 object-contain"
          />
        </div>

        {/* Brand & Stage Titles */}
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl tracking-tight text-white font-bold">
          FreeLanZZers
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#8bb1c7]">
          Official Launch Ceremony
        </p>

        {/* Clean, Elegant Launch Button */}
        <div className="mt-12">
          <button
            onClick={handleLaunch}
            disabled={isLaunching}
            className={`group inline-flex items-center gap-3.5 rounded-full px-12 py-5 text-xl font-bold transition-all duration-300 cursor-pointer shadow-[0_0_35px_rgba(255,162,76,0.45)] hover:shadow-[0_0_55px_rgba(255,162,76,0.7)] hover:scale-105 active:scale-95 ${
              isLaunching
                ? "bg-[#2bb5d6] text-[#05131f] shadow-[0_0_40px_rgba(43,181,214,0.6)]"
                : "bg-[#ffa24c] text-[#0d2942] hover:bg-[#ffb36d]"
            }`}
            aria-label="Official Launch"
          >
            {isLaunching ? (
              <>
                <span>Launching...</span>
                <ArrowRight className="h-6 w-6 animate-pulse" />
              </>
            ) : (
              <>
                <Rocket className="h-6 w-6 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                <span>Launch</span>
              </>
            )}
          </button>
        </div>

        {/* Discreet clicker hint */}
        <p className="mt-6 font-mono text-[11px] text-[#8bb1c7]/70 uppercase tracking-widest">
          Click button or press remote clicker
        </p>
      </div>
    </div>
  );
}
