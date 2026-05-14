import { motion } from "motion/react";
import { Swords, Footprints, AlertTriangle, Sparkles, Flame } from "lucide-react";
import { cn } from "../lib/utils";
import { useEffect, useState } from "react";

export type AnimationType = "combat" | "march" | "danger" | "success";

interface ActionAnimationProps {
  type: AnimationType;
  text: string;
}

export function ActionAnimation({ type, text }: ActionAnimationProps) {
  const [particles, setParticles] = useState<number[]>([]);

  useEffect(() => {
    setParticles(Array.from({ length: 20 }).map((_, i) => i));
  }, []);

  const getColors = () => {
    switch (type) {
      case "combat": return "bg-red-950/80 border-red-500 text-red-500";
      case "march": return "bg-slate-900/80 border-blue-500 text-blue-400";
      case "danger": return "bg-orange-950/80 border-orange-500 text-orange-500";
      case "success": return "bg-emerald-950/80 border-emerald-500 text-emerald-400";
    }
  };

  const getIcon = () => {
    switch (type) {
      case "combat": return <Swords className="w-24 h-24 sm:w-32 sm:h-32 mb-6" />;
      case "march": return <Footprints className="w-24 h-24 sm:w-32 sm:h-32 mb-6" />;
      case "danger": return <AlertTriangle className="w-24 h-24 sm:w-32 sm:h-32 mb-6" />;
      case "success": return <Sparkles className="w-24 h-24 sm:w-32 sm:h-32 mb-6" />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-none overflow-hidden"
    >
      {/* Background Effects */}
      {particles.map((i) => (
        <motion.div
          key={i}
          initial={{ 
            opacity: 0, 
            scale: 0,
            x: (Math.random() - 0.5) * window.innerWidth,
            y: (Math.random() - 0.5) * window.innerHeight,
          }}
          animate={{ 
            opacity: [0, 1, 0],
            scale: [0, Math.random() * 2 + 1, 0],
            x: (Math.random() - 0.5) * window.innerWidth * 1.5,
            y: (Math.random() - 0.5) * window.innerHeight * 1.5,
          }}
          transition={{
            duration: Math.random() * 1.5 + 0.5,
            repeat: Infinity,
            ease: "easeOut"
          }}
          className={cn(
            "absolute rounded-full",
            type === "combat" ? "bg-red-600/50 w-4 h-4" :
            type === "march" ? "bg-blue-400/50 w-2 h-24" :
            type === "danger" ? "bg-orange-500/50 w-8 h-8 rotate-45" :
            "bg-emerald-400/50 w-6 h-6 rotate-45"
          )}
        />
      ))}

      {/* Main Content */}
      <motion.div
        initial={{ scale: 0.8, y: 50 }}
        animate={{ 
          scale: 1, 
          y: 0,
          rotate: type === "combat" ? [-2, 2, -2, 2, 0] : 0 
        }}
        transition={{
          type: "spring",
          bounce: 0.5,
          rotate: { repeat: Infinity, duration: 0.2 }
        }}
        className={cn(
          "relative flex flex-col items-center justify-center p-12 rounded-full border-4 shadow-[0_0_100px_rgba(0,0,0,0.5)]",
          getColors()
        )}
      >
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 1 }}
        >
          {getIcon()}
        </motion.div>
        
        <h2 className="text-4xl sm:text-6xl font-black tracking-widest drop-shadow-lg">
          {text}
        </h2>
        
        {type === "combat" && (
          <motion.div 
            className="absolute -inset-8 border-8 border-red-500 rounded-full"
            animate={{ scale: [1, 1.5], opacity: [1, 0] }}
            transition={{ repeat: Infinity, duration: 0.8 }}
          />
        )}
      </motion.div>

      {/* Screen Shake Effect for Combat */}
      {type === "combat" && (
        <motion.div
          className="absolute inset-0 border-[16px] border-red-600/30"
          animate={{ opacity: [0, 1, 0] }}
          transition={{ repeat: Infinity, duration: 0.1 }}
        />
      )}
    </motion.div>
  );
}
