/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Heart, Map as MapIcon, Shield, Swords, Info, Search, AlertCircle, ArrowRight } from "lucide-react";
import confetti from "canvas-confetti";
import { cn } from "./lib/utils";
import { nodes, randomEvents, type GameNode, type GameEvent } from "./gameData";
import { ActionAnimation, type AnimationType } from "./components/ActionAnimation";
import { HologramMap } from "./components/HologramMap";

const INITIAL_STAMINA = 100;
const INITIAL_TROOPS = 86000;
const INITIAL_MORALE = 80;

type GameState = {
  currentId: string;
  troops: number;
  stamina: number;
  morale: number;
  scouted: Set<string>;
  visited: Set<string>;
  logs: { time: string; msg: string; type: "info" | "combat" | "danger" | "success" }[];
  isGameOver: false | "win" | "lose_troops" | "lose_stamina";
};

export default function App() {
  const [hasStarted, setHasStarted] = useState(false);

  const [game, setGame] = useState<GameState>({
    currentId: "l0",
    troops: INITIAL_TROOPS,
    stamina: INITIAL_STAMINA,
    morale: INITIAL_MORALE,
    scouted: new Set(["l0"]),
    visited: new Set(["l0"]),
    logs: [{ time: "1934", msg: "中央红军主力从瑞金等地出发，开始了长征。", type: "info" }],
    isGameOver: false,
  });

  const [selectedHoverId, setSelectedHoverId] = useState<string | null>(null);
  const [activeEvent, setActiveEvent] = useState<{ node: GameNode; event: GameEvent; type: "main" | "random" } | null>(null);
  const [activeAnimation, setActiveAnimation] = useState<{ type: AnimationType, text: string } | null>(null);

  const addLog = useCallback((msg: string, type: GameState["logs"][0]["type"] = "info") => {
    setGame((p) => ({
      ...p,
      logs: [{ time: new Date().toLocaleTimeString([], { hour12: false }), msg, type }, ...p.logs],
    }));
  }, []);

  const handleScout = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (game.stamina < 5) {
      addLog("体力不足，无法派出侦察兵！", "danger");
      return;
    }
    setGame((p) => {
      const nextScouted = new Set(p.scouted);
      nextScouted.add(id);
      return { ...p, stamina: p.stamina - 5, scouted: nextScouted };
    });
    addLog(`侦察情报 [${nodes[id].name}]: ${nodes[id].scoutInfo}`, "info");
  };

  const handleMarch = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const node = nodes[id];
    setActiveEvent({ node, event: node.event, type: "main" });
  };

  const applyEventEffects = (eventData: { node: GameNode; event: GameEvent; type: "main" | "random" }, choice?: EventChoice) => {
    const { node, event, type } = eventData;
    
    // Process stats
    setGame((p) => {
      const eTroops = choice ? choice.troopsChange : (event.troopsChange ?? 0);
      const eStamina = choice ? choice.staminaChange : (event.staminaChange ?? 0);
      const eMorale = choice ? choice.moraleChange : (event.moraleChange ?? 0);

      const nextTroops = Math.max(0, p.troops + eTroops);
      const nextStamina = Math.max(0, p.stamina + eStamina);
      const nextMorale = Math.max(0, Math.min(100, p.morale + eMorale));
      const nextVisited = new Set(p.visited);
      const nextScouted = new Set(p.scouted);
      nextVisited.add(node.id);
      nextScouted.add(node.id);

      let gameOverState: GameState["isGameOver"] = false;
      if (nextStamina <= 0) gameOverState = "lose_stamina";
      if (nextTroops <= 0) gameOverState = "lose_troops";
      if (node.id === "l9" && nextStamina > 0 && nextTroops > 0) gameOverState = "win";

      if (gameOverState === "win") {
        confetti({ particleCount: 200, spread: 100, origin: { y: 0.6 } });
      }

      return {
        ...p,
        currentId: type === "main" ? node.id : p.currentId,
        troops: nextTroops,
        stamina: nextStamina,
        morale: nextMorale,
        visited: nextVisited,
        scouted: nextScouted,
        isGameOver: p.isGameOver || gameOverState, // Don't override true game over
      };
    });

    const eTroops = choice ? choice.troopsChange : (event.troopsChange ?? 0);
    const eStamina = choice ? choice.staminaChange : (event.staminaChange ?? 0);
    const actionText = choice ? ` - 选择了「${choice.text}」` : "";
    addLog(`[${event.title}] ${event.description}${actionText}`, eTroops < 0 ? "combat" : eStamina < 0 ? "danger" : "success");
    
    // After a main event, maybe trigger random event
    if (type === "main" && node.id !== "l9") {
       if (Math.random() < 0.35) {
         const randomEvc = randomEvents[Math.floor(Math.random() * randomEvents.length)];
         setTimeout(() => {
           setActiveEvent({
             node,
             event: {
               title: "突发情况: " + randomEvc.name,
               description: randomEvc.desc,
               staminaChange: randomEvc.st,
               troopsChange: randomEvc.tr,
               moraleChange: randomEvc.mo,
             },
             type: "random"
           });
         }, 800);
       }
    }
  };

  const processEvent = (choice?: EventChoice) => {
    if (!activeEvent) return;

    const { event } = activeEvent;
    const eTroops = choice ? choice.troopsChange : (event.troopsChange ?? 0);
    const eStamina = choice ? choice.staminaChange : (event.staminaChange ?? 0);
    const eMorale = choice ? choice.moraleChange : (event.moraleChange ?? 0);

    let animType: AnimationType = "success";
    let animText = "前进中...";

    if ((eTroops ?? 0) < -2000) { animType = "combat"; animText = "激战中..."; }
    else if ((eStamina ?? 0) < -20) { animType = "march"; animText = "急行军..."; }
    else if ((eTroops ?? 0) < 0) { animType = "combat"; animText = "交火中..."; }
    else if ((eMorale ?? 0) > 15) { animType = "success"; animText = "士气大振..."; }
    else { animType = "march"; animText = "稳步推进..."; }

    const tempEvent = activeEvent;
    setActiveEvent(null);
    setActiveAnimation({ type: animType, text: animText });

    setTimeout(() => {
      setActiveAnimation(null);
      applyEventEffects(tempEvent, choice);
    }, 2500);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-background text-foreground flex">
      <HologramMap 
        visited={game.visited}
        currentId={game.currentId}
        scouted={game.scouted}
        onHoverNode={setSelectedHoverId}
        isGameOver={!!game.isGameOver}
        hasStarted={hasStarted}
        onStart={() => setHasStarted(true)}
      />

      {/* UI Overlay */}
      <AnimatePresence>
        {activeAnimation && (
          <ActionAnimation type={activeAnimation.type} text={activeAnimation.text} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hasStarted && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute inset-x-0 top-0 pointer-events-none p-4 z-50 flex justify-between items-start"
          >
            {/* HUD Stats */}
            <div className="bg-black/80 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-2xl flex gap-6 shrink-0 pointer-events-auto">
              <div className="flex flex-col gap-1 w-32">
                <div className="flex justify-between items-center text-sm font-medium text-slate-300">
                  <span className="flex items-center gap-1.5"><Swords className="w-4 h-4 text-orange-400"/>兵力</span>
                  <span>{game.troops.toLocaleString()}</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-orange-500 transition-all duration-1000" style={{ width: `${Math.min(100, (game.troops / INITIAL_TROOPS) * 100)}%` }}/>
                </div>
              </div>
              <div className="w-px bg-white/10" />
              <div className="flex flex-col gap-1 w-32">
                <div className="flex justify-between items-center text-sm font-medium text-slate-300">
                  <span className="flex items-center gap-1.5"><Heart className="w-4 h-4 text-red-400"/>体力</span>
                  <span>{game.stamina}</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-red-500 transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, game.stamina))}%` }}/>
                </div>
              </div>
              <div className="w-px bg-white/10" />
              <div className="flex flex-col gap-1 w-32">
                <div className="flex justify-between items-center text-sm font-medium text-slate-300">
                  <span className="flex items-center gap-1.5"><Shield className="w-4 h-4 text-blue-400"/>士气</span>
                  <span>{game.morale}</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, game.morale))}%` }}/>
                </div>
              </div>
            </div>

            {/* History Log */}
            <div className="w-80 h-[400px] pointer-events-auto flex flex-col max-w-[30vw]">
              <div className="bg-black/90 border border-white/10 rounded-xl overflow-hidden shadow-2xl flex flex-col h-full backdrop-blur-md">
                <div className="bg-white/5 p-3 border-b border-white/10 font-bold text-sm tracking-widest text-slate-300 flex items-center gap-2">
                  <MapIcon className="w-4 h-4" /> 历史进程记录
                </div>
                <div className="flex-1 overflow-y-auto p-4 flex flex-col-reverse gap-3 custom-scroll">
                  <AnimatePresence initial={false}>
                    {game.logs.map((log, i) => (
                      <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        key={game.logs.length - i}
                        className={cn(
                          "text-sm p-3 rounded-lg border",
                          log.type === "combat" ? "bg-red-950/30 border-red-900/50 text-red-200" :
                          log.type === "danger" ? "bg-orange-950/30 border-orange-900/50 text-orange-200" :
                          log.type === "success" ? "bg-emerald-950/30 border-emerald-900/50 text-emerald-200" :
                          "bg-white/5 border-white/10 text-slate-300"
                        )}
                      >
                        <div className="text-xs opacity-50 mb-1">{log.time}</div>
                        <div>{log.msg}</div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* Context Menu (Action Panel) */}
      <AnimatePresence>
        {hasStarted && selectedHoverId && !activeEvent && !game.isGameOver && (
          <motion.div
            initial={{ opacity: 0, x: -50, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -20, scale: 0.95 }}
            className="absolute bottom-8 left-8 pointer-events-auto bg-slate-900/90 backdrop-blur border border-slate-700 shadow-2xl rounded-2xl p-5 w-[360px] z-50 flex flex-col gap-3"
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent">战略意图: 奔袭{nodes[selectedHoverId].name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  选择对该地区采取的行动
                </p>
              </div>
              <button onClick={() => setSelectedHoverId(null)} className="text-slate-500 hover:text-white p-1">✕</button>
            </div>

            <div className="space-y-3">
              {game.scouted.has(selectedHoverId) ? (
                <div className="bg-blue-950/50 border border-blue-900/50 rounded-lg p-2.5 text-xs text-blue-200">
                  <div className="font-bold flex items-center gap-1.5 mb-1"><Info className="w-3.5 h-3.5" /> 侦察情报</div>
                  {nodes[selectedHoverId].scoutInfo}
                  {nodes[selectedHoverId].event.choices ? (
                    <div className="mt-2 text-[10px] text-blue-300">此地情况复杂，需抵达后进行战略决策。</div>
                  ) : (
                    <div className="mt-2 flex gap-4 text-[10px] uppercase font-mono">
                      <span className={(nodes[selectedHoverId].event.troopsChange ?? 0) < 0 ? "text-red-400" : "text-emerald-400"}>兵力预期: {nodes[selectedHoverId].event.troopsChange}</span>
                      <span className={(nodes[selectedHoverId].event.staminaChange ?? 0) < 0 ? "text-red-400" : "text-emerald-400"}>体力消耗: {nodes[selectedHoverId].event.staminaChange}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-slate-800/80 rounded-lg p-2.5 text-xs text-slate-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  前方情况不明，盲目进军可能遭遇巨大危险。
                </div>
              )}

              <div className="flex gap-2.5">
                {!game.scouted.has(selectedHoverId) && (
                  <button
                    onClick={(e) => handleScout(selectedHoverId, e)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 border border-slate-600 rounded-lg py-2 flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus:ring-2 ring-primary/50 text-sm"
                  >
                    <Search className="w-3.5 h-3.5" /> 勘察 (-5)
                  </button>
                )}
                <button
                  onClick={(e) => {
                    handleMarch(selectedHoverId, e);
                    setSelectedHoverId(null);
                  }}
                  className="flex-[2] bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-bold rounded-lg py-2 flex items-center justify-center gap-1.5 transition-colors shadow-lg shadow-red-900/50 text-sm"
                >
                  进军 <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Event Modal */}
      <AnimatePresence>
        {activeEvent && !game.isGameOver && (
          <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm pointer-events-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-slate-900 border border-slate-700 shadow-2xl rounded-2xl w-full max-w-lg overflow-hidden flex flex-col"
            >
              <div className={cn(
                "h-2 w-full",
                activeEvent?.event.troopsChange < 0 ? "bg-red-500" : activeEvent?.event.staminaChange > 0 ? "bg-emerald-500" : "bg-blue-500"
              )} />
              <div className="p-6">
                <h2 className="text-2xl font-bold text-white mb-2">{activeEvent.event.title}</h2>
                <div className="text-slate-300 leading-relaxed mb-6">
                  {activeEvent.event.description}
                </div>
                
                {activeEvent.event.choices ? (
                  <div className="flex flex-col gap-3 mt-4">
                    {activeEvent.event.choices.map((choice, idx) => (
                      <button
                        key={idx}
                        onClick={() => processEvent(choice)}
                        className="text-left bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600 rounded-xl p-4 transition-all focus:outline-none focus:ring-2 focus:ring-slate-400 group relative overflow-hidden"
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
                        <h3 className="font-bold text-white text-lg flex items-center gap-2 mb-1.5">{choice.text}</h3>
                        <p className="text-slate-400 text-sm mb-3">
                          {choice.description}
                        </p>
                        <div className="flex gap-4 text-xs font-mono">
                          <span className={choice.troopsChange < 0 ? "text-red-400" : "text-emerald-400"}>
                            兵力 {choice.troopsChange > 0 ? "+" : ""}{choice.troopsChange}
                          </span>
                          <span className={choice.staminaChange < 0 ? "text-red-400" : "text-emerald-400"}>
                            体力 {choice.staminaChange > 0 ? "+" : ""}{choice.staminaChange}
                          </span>
                          <span className={choice.moraleChange < 0 ? "text-red-400" : "text-blue-400"}>
                            士气 {choice.moraleChange > 0 ? "+" : ""}{choice.moraleChange}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-3 mb-6">
                      <div className="bg-white/5 border border-white/10 rounded overflow-hidden flex flex-col items-center">
                        <div className="bg-white/10 w-full text-center py-1 text-xs text-slate-400">损耗兵力</div>
                        <div className={cn("py-2 font-mono font-bold text-lg", (activeEvent.event.troopsChange ?? 0) < 0 ? "text-red-400" : "text-emerald-400")}>
                          {(activeEvent.event.troopsChange ?? 0) !== 0 ? ((activeEvent.event.troopsChange ?? 0) > 0 ? "+" : "") + (activeEvent.event.troopsChange ?? 0) : "--"}
                        </div>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded overflow-hidden flex flex-col items-center">
                        <div className="bg-white/10 w-full text-center py-1 text-xs text-slate-400">消耗体力</div>
                        <div className={cn("py-2 font-mono font-bold text-lg", (activeEvent.event.staminaChange ?? 0) < 0 ? "text-red-400" : "text-emerald-400")}>
                          {(activeEvent.event.staminaChange ?? 0) !== 0 ? ((activeEvent.event.staminaChange ?? 0) > 0 ? "+" : "") + (activeEvent.event.staminaChange ?? 0) : "--"}
                        </div>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded overflow-hidden flex flex-col items-center">
                        <div className="bg-white/10 w-full text-center py-1 text-xs text-slate-400">士气影响</div>
                        <div className={cn("py-2 font-mono font-bold text-lg", (activeEvent.event.moraleChange ?? 0) < 0 ? "text-red-400" : "text-blue-400")}>
                          {(activeEvent.event.moraleChange ?? 0) !== 0 ? ((activeEvent.event.moraleChange ?? 0) > 0 ? "+" : "") + (activeEvent.event.moraleChange ?? 0) : "--"}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-white/10">
                      <button
                        onClick={() => processEvent()}
                        className="bg-white text-slate-900 border border-transparent hover:bg-slate-200 active:bg-slate-300 rounded px-6 py-2 font-bold transition-colors"
                      >
                        继续前进
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Game Over Modal */}
      <AnimatePresence>
        {game.isGameOver && (
          <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md pointer-events-auto">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-slate-900 border border-slate-700 p-8 rounded-2xl max-w-md w-full text-center shadow-2xl"
            >
              <h2 className={cn(
                "text-4xl font-black mb-4",
                game.isGameOver === "win" ? "text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" : "text-red-500"
              )}>
                {game.isGameOver === "win" ? "长征胜利！" : "长征失败"}
              </h2>
              
              <div className="text-slate-300 mb-8 whitespace-pre-wrap leading-relaxed px-4 text-left">
                {game.isGameOver === "win" 
                  ? "历经千难万险，跋山涉水。中央红军主力终于抵达陕北，完成了人类历史上的伟大奇迹！这证明了信仰的力量是不可战胜的。" 
                  : game.isGameOver === "lose_stamina" 
                  ? "由于过度劳累与饥寒交迫，部队丧失了行动能力，倒在了这片苍茫的大地上..." 
                  : "在敌军优势兵力的持续围剿下，我军损失殆尽。长征之路中道崩殂..."}
              </div>

              <button
                onClick={() => window.location.reload()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-3 px-8 rounded-lg transition-transform active:scale-95"
              >
                重新开始征程
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
