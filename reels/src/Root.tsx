import React from "react";
import { Composition } from "remotion";
import { Reel1, R1_FRAMES } from "./R1";
import { Reel2, R2_FRAMES } from "./R2";
import { Reel3, R3_FRAMES } from "./R3";
import { Reel4, R4_FRAMES } from "./R4";
import { Reel5, R5_FRAMES } from "./R5";
import { ViralThumb } from "./Cover4";
import { ThumbL2 } from "./ThumbL2";
import { Reel5B, R5B_FRAMES } from "./R5B";
import { Reel6, R6_FRAMES } from "./R6";
import { Reel6B, R6B_FRAMES } from "./R6B";
import { Reel7, R7_FRAMES } from "./R7";
import { Reel7B, R7B_FRAMES } from "./R7B";
import { Reel8, R8_FRAMES } from "./R8";
import { Reel9, R9_FRAMES } from "./R9";
import { Reel10, R10_FRAMES } from "./R10";
import { Reel11, R11_FRAMES } from "./R11";
import { Intro3D, INTRO_FRAMES } from "./Intro3D";
import { Reel12, R12_FRAMES } from "./R12";
import { Compress3D, COMPRESS_FRAMES } from "./Compress3D";
import { Reel13, R13_FRAMES } from "./R13";
import { Stage13, STAGE13_FRAMES } from "./Stage13";
import { Reel13v2, R13V2_FRAMES } from "./R13v2";
import { Reel15, R15_FRAMES } from "./R15";
import { Reel16, R16_FRAMES } from "./R16";
import { Reel16b, R16B_FRAMES } from "./R16b";
import { Reel17, R17_FRAMES } from "./R17";
import { Reel26, R26_FRAMES, Cover26 } from "./R26";
import { Reel26b, R26B_FRAMES } from "./R26b";
import { Reel18, R18_FRAMES } from "./R18";
import { Reel19, R19_FRAMES } from "./R19";
import { Reel20, R20_FRAMES } from "./R20";
import { Reel21, R21_FRAMES } from "./R21";
import { Reel22, R22_FRAMES } from "./R22";
import { Reel23, R23_FRAMES } from "./R23";
import { Reel24, R24_FRAMES } from "./R24";
import { Reel25, R25_FRAMES } from "./R25";
import { Long1, L1_FRAMES } from "./L1";
import { L1b, L1B_FRAMES } from "./L1b";
import { L1c, L1C_FRAMES } from "./L1c";
import { Long2, L2_FRAMES, FPS as L2_FPS } from "./L2";
import { Reel29, R29_FRAMES } from "./R29";
import { Reel29b, R29B_FRAMES } from "./R29b";
import { Reel29c, R29C_FRAMES } from "./R29c";
import { Reel30, R30_FRAMES } from "./R30";
import { Reel30b, R30B_FRAMES } from "./R30b";
import { Reel31, R31_FRAMES } from "./R31";
import { Reel31b, R31B_FRAMES } from "./R31b";
import { Reel31c, R31C_FRAMES } from "./R31c";
import { Reel32, R32_FRAMES } from "./R32";
import { Reel33, R33_FRAMES } from "./R33";
import { Reel34, R34_FRAMES } from "./R34";
import { Reel35, R35_FRAMES } from "./R35";
import { Reel36, R36_FRAMES } from "./R36";
import { Reel37, R37_FRAMES } from "./R37";
import { Reel38, R38_FRAMES } from "./R38";
import { Reel39, R39_FRAMES } from "./R39";
import { Reel39b, R39B_FRAMES } from "./R39b";
import { Reel37b, R37B_FRAMES } from "./R37b";
import { Reel38b, R38B_FRAMES } from "./R38b";
import { Reel42, R42_FRAMES } from "./R42";
import { ShortL1, SHORTS, shortFrames } from "./ShortL1";
import { Phone3D, phoneMeta } from "./Phone3D";
import { IGScreen, igMeta } from "./IGScreen";
import { Cover } from "./Cover";
import { Cover2 } from "./Cover2";
import { Cover3 } from "./Cover3";

const common = { fps: 30, width: 1080, height: 1920 } as const;
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Reel1-REA" component={Reel1} durationInFrames={R1_FRAMES} {...common} />
    <Composition id="Reel2-Genie4" component={Reel2} durationInFrames={R2_FRAMES} {...common} />
    <Composition id="Reel3-SpaceAI" component={Reel3} durationInFrames={R3_FRAMES} {...common} />
    <Composition id="Reel4-GPT61Terra" component={Reel4} durationInFrames={R4_FRAMES} {...common} />
    <Composition id="Reel5-GoogleVids" component={Reel5} durationInFrames={R5_FRAMES} {...common} />
    <Composition id="Reel5B-GoogleVids-Device" component={Reel5B} durationInFrames={R5B_FRAMES} {...common} />
    <Composition id="Reel6-MoMomentic" component={Reel6} durationInFrames={R6_FRAMES} {...common} />
    <Composition id="Reel6B-MoMomentic-Whiteboard" component={Reel6B} durationInFrames={R6B_FRAMES} {...common} />
    <Composition id="Reel7-TripoCanvas" component={Reel7} durationInFrames={R7_FRAMES} {...common} />
    <Composition id="Reel7B-TripoCanvas-Effects" component={Reel7B} durationInFrames={R7B_FRAMES} {...common} />
    <Composition id="Reel8-Fable52" component={Reel8} durationInFrames={R8_FRAMES} {...common} />
    <Composition id="Reel9-ClaudeCodeSIM" component={Reel9} durationInFrames={R9_FRAMES} {...common} />
    <Composition id="Reel10-FiveSkills" component={Reel10} durationInFrames={R10_FRAMES} {...common} />
    <Composition id="Reel11-FiveTools" component={Reel11} durationInFrames={R11_FRAMES} {...common} />
    <Composition id="Intro3D" component={Intro3D} durationInFrames={INTRO_FRAMES} fps={30} width={1600} height={1000} />
    <Composition id="Reel12-DrawingToGame" component={Reel12} durationInFrames={R12_FRAMES} {...common} />
    <Composition id="Compress3D" component={Compress3D} durationInFrames={COMPRESS_FRAMES} fps={30} width={1080} height={960} />
    <Composition id="Reel13-ShrinkAIModel" component={Reel13} durationInFrames={R13_FRAMES} {...common} />
    <Composition id="Stage13-hook" component={Stage13} durationInFrames={STAGE13_FRAMES.hook} fps={30} width={1080} height={960} defaultProps={{ scene: "hook" as const }} />
    <Composition id="Stage13-problem" component={Stage13} durationInFrames={STAGE13_FRAMES.problem} fps={30} width={1080} height={960} defaultProps={{ scene: "problem" as const }} />
    <Composition id="Stage13-compress" component={Stage13} durationInFrames={STAGE13_FRAMES.compress} fps={30} width={1080} height={960} defaultProps={{ scene: "compress" as const }} />
    <Composition id="Stage13-poll" component={Stage13} durationInFrames={STAGE13_FRAMES.poll} fps={30} width={1080} height={960} defaultProps={{ scene: "poll" as const }} />
    <Composition id="Reel13v2-ShrinkAIModel" component={Reel13v2} durationInFrames={R13V2_FRAMES} {...common} />
    <Composition id="Reel15-Immich" component={Reel15} durationInFrames={R15_FRAMES} {...common} />
    <Composition id="Reel16-Paperclip" component={Reel16} durationInFrames={R16_FRAMES} {...common} />
    <Composition id="Reel16b-Paperclip" component={Reel16b} durationInFrames={R16B_FRAMES} {...common} />
    <Composition id="Reel17-Headroom" component={Reel17} durationInFrames={R17_FRAMES} {...common} />
    <Composition id="Reel29-Skydive" component={Reel29} durationInFrames={R29_FRAMES} {...common} />
    <Composition id="Reel29b-Skydive" component={Reel29b} durationInFrames={R29B_FRAMES} {...common} />
    <Composition id="Reel29c-Skydive" component={Reel29c} durationInFrames={R29C_FRAMES} {...common} />
    <Composition id="Reel30-Freefall" component={Reel30} durationInFrames={R30_FRAMES} {...common} />
    <Composition id="Reel30b-Freefall" component={Reel30b} durationInFrames={R30B_FRAMES} {...common} />
    <Composition id="Reel31-Iconik" component={Reel31} durationInFrames={R31_FRAMES} {...common} />
      <Composition id="Reel31b-Iconik" component={Reel31b} durationInFrames={R31B_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel31c-Iconik" component={Reel31c} durationInFrames={R31C_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel32-Recordly" component={Reel32} durationInFrames={R32_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel33-ClaudeCalls" component={Reel33} durationInFrames={R33_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel34-Rattle" component={Reel34} durationInFrames={R34_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel35-ClaudeFeatures" component={Reel35} durationInFrames={R35_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel36-NOCA" component={Reel36} durationInFrames={R36_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel37-LinkedIn" component={Reel37} durationInFrames={R37_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel38-MuseMoney" component={Reel38} durationInFrames={R38_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel37b-LinkedIn" component={Reel37b} durationInFrames={R37B_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel42-MuseAmber" component={Reel42} durationInFrames={R42_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel38b-MuseMoney" component={Reel38b} durationInFrames={R38B_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel39-PremiumSites" component={Reel39} durationInFrames={R39_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="Reel39b-PremiumSites" component={Reel39b} durationInFrames={R39B_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Reel26-Obscura" component={Reel26} durationInFrames={R26_FRAMES} {...common} />
    <Composition id="Cover26-Obscura" component={Cover26} durationInFrames={1} {...common} />
    <Composition id="Reel26b-ObscuraCanvas" component={Reel26b} durationInFrames={R26B_FRAMES} {...common} />
    <Composition id="Reel18-AmexPlatinum" component={Reel18} durationInFrames={R18_FRAMES} {...common} />
    <Composition id="Reel19-SecurityAudit" component={Reel19} durationInFrames={R19_FRAMES} {...common} />
    <Composition id="Reel20-KimiSwarm" component={Reel20} durationInFrames={R20_FRAMES} {...common} />
    <Composition id="Reel21-PhoneBox" component={Reel21} durationInFrames={R21_FRAMES} {...common} />
    <Composition id="Reel22-OpenReply" component={Reel22} durationInFrames={R22_FRAMES} {...common} />
    <Composition id="Reel23-GameDev" component={Reel23} durationInFrames={R23_FRAMES} {...common} />
      <Composition id="Reel24-AIWebsites" component={Reel24} durationInFrames={R24_FRAMES} {...common} />
      <Composition id="Reel25-Sales" component={Reel25} durationInFrames={R25_FRAMES} {...common} />
      <Composition id="Long1-Agents" component={Long1} durationInFrames={L1_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="Long1b-AgentsCanvas" component={L1b} durationInFrames={L1B_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="Long1c-AgentsCinematic" component={L1c} durationInFrames={L1C_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="ThumbL2" component={ThumbL2} durationInFrames={1} fps={30} width={1920} height={1080} />
      <Composition id="Long2-Skydive" component={Long2} durationInFrames={L2_FRAMES} fps={L2_FPS} width={1920} height={1080} />
      <Composition id="L1Short-chatbot" component={ShortL1} durationInFrames={shortFrames(SHORTS.chatbot)} {...common} defaultProps={{ s: SHORTS.chatbot }} />
      <Composition id="L1Short-parts" component={ShortL1} durationInFrames={shortFrames(SHORTS.parts)} {...common} defaultProps={{ s: SHORTS.parts }} />
      <Composition id="L1Short-viral" component={ShortL1} durationInFrames={shortFrames(SHORTS.viral)} {...common} defaultProps={{ s: SHORTS.viral }} />
    <Composition id="IGScreen" component={IGScreen} calculateMetadata={igMeta} durationInFrames={60} fps={30} width={720} height={1632} defaultProps={{ mode: "reel", secs: 2 }} />
    <Composition id="Phone3D" component={Phone3D} calculateMetadata={phoneMeta} durationInFrames={60} fps={30} width={1080} height={900} defaultProps={{ src: "b/r21/home.png", motion: "float", secs: 2 }} />
    <Composition id="Cover1" component={Cover} durationInFrames={1} {...common} defaultProps={{ top: "img/cf_top1.png", topPos: "60% 40%", topZoom: 1.25, face: "img/cf_face1.png", faceY: 380, tag: "REA + CLAUDE CODE", line1: "I let AI rebuild", line2: "a real app", accent: "#CC785C" }} />
    <Composition id="Cover2" component={Cover} durationInFrames={1} {...common} defaultProps={{ top: "img/cf_top2.png", face: "img/cf_face2.png", faceY: 380, tag: "GOOGLE GENIE 4", line1: "Type a prompt.", line2: "Walk inside it.", accent: "#3B82F6" }} />
    <Composition id="Cover3" component={Cover} durationInFrames={1} {...common} defaultProps={{ top: "img/cf_top3.png", topPos: "95% 35%", topZoom: 1.15, face: "img/cf_face3.png", faceY: 330, tag: "GEMMA 4 IN ORBIT", line1: "Google put AI", line2: "in SPACE 🛰", accent: "#F2B84B" }} />
    <Composition id="Cover4" component={Cover} durationInFrames={1} {...common} defaultProps={{ top: "img/cf_top4.png", topPos: "50% 45%", topZoom: 1.35, face: "img/cf_face4.png", faceY: 330, tag: "GPT-6.1 TERRA", line1: "This AI reviews", line2: "a whole movie", accent: "#7C3AED" }} />
    <Composition id="NewCover1" component={Cover2} durationInFrames={1} {...common} defaultProps={{ bg: "img/cf_top1.png", card: "img/cf_top1.png", cardPos: "60% 40%", cardZoom: 1.3, face: "img/cut_face1.png", tag: "REA + CLAUDE CODE", line1: "I let AI rebuild", hl: "a REAL app", accent: "#CC785C", emoji: "🤯" }} />
    <Composition id="NewCover2" component={Cover2} durationInFrames={1} {...common} defaultProps={{ bg: "img/cf_top2.png", card: "img/cf_top2.png", face: "img/cut_face2.png", tag: "GOOGLE GENIE 4", line1: "Type a prompt.", hl: "WALK inside it", accent: "#3B82F6", emoji: "🎮" }} />
    <Composition id="NewCover3" component={Cover2} durationInFrames={1} {...common} defaultProps={{ bg: "img/cf_top3.png", bgPos: "90% 40%", card: "img/cf_top3.png", cardPos: "85% 30%", cardZoom: 1.2, face: "img/cut_face3.png", faceW: 1150, faceX: -230, faceY: 150, tag: "GEMMA 4 IN ORBIT", line1: "Google put AI", hl: "in SPACE", accent: "#F2B84B", emoji: "🛰️" }} />
    <Composition id="NewCover4" component={Cover2} durationInFrames={1} {...common} defaultProps={{ bg: "img/cf_top4.png", card: "img/cf_top4.png", cardPos: "50% 45%", cardZoom: 1.35, face: "img/cut_face4.png", faceW: 1150, faceX: -230, faceY: 150, tag: "OPENAI GPT-6.1 TERRA", line1: "This AI reviews", hl: "a WHOLE movie", accent: "#7C3AED", emoji: "🎬" }} />
    <Composition id="VCover1" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait1.png", pill: "REA + Claude Code", pillIcon: "🧊", line1: "AI REBUILT", line2: "A REAL APP", a: { img: "img/card_rea_orig.png", pos: "0% 0%", label: "Original", labelBg: "#3B0764" }, b: { img: "img/card_rea_new.png", pos: "0% 0%", label: "AI Rebuilt", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VCover2" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait2.png", pill: "Google Genie 4", pillIcon: "🎮", line1: "TYPE IT.", line2: "WALK INSIDE", a: { node: "prompt", prompt: "a neon city at night with flying cars", label: "1 Prompt", labelBg: "#3B0764" }, b: { img: "img/card_genie_world.png", label: "Playable World", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VCover3" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait3.png", pill: "Google Gemma 4", pillIcon: "🛰️", line1: "AI IN SPACE", line2: "WROTE THIS", a: { img: "img/suncatcher_hero.png", label: "AI Satellite", labelBg: "#3B0764" }, b: { node: "poem", label: "Its Poem", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VCover4" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait4.png", pW: 1600, pX: -520, cardsTop: 760, layout: "row", pill: "OpenAI GPT-6.1 Terra", pillIcon: "🎬", line1: "AI REVIEWS", line2: "A WHOLE MOVIE", a: { img: "img/card_film.png", label: "Whole Movie", labelBg: "#3B0764" }, b: { node: "report", label: "AI Review", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VCover5" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait3.png", pill: "Google Vids · Gemini Omni", pillIcon: "🎬", line1: "FREE AI VIDEOS", line2: "IN GOOGLE VIDS", a: { node: "prompt", prompt: "a tiny robot walking through a futuristic city at night", promptLabel: "Google Vids · prompt", label: "1 Prompt", labelBg: "#3B0764" }, b: { img: "img/card_vids_robot.png", pos: "50% 60%", label: "FREE AI Video", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VCover6" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait1.png", pX: -170, pW: 820, pill: "Momentic Mo", pillIcon: "🐞", line1: "AI TESTS YOUR", line2: "WEBSITE", a: { img: "img/card_mo_fail.png", pos: "50% 100%", label: "Broken Checkout", labelBg: "#3B0764" }, b: { node: "bugs", label: "AI Found It", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VCover7" component={Cover3} durationInFrames={1} {...common} defaultProps={{ portrait: "img/portrait4.png", pW: 1600, pX: -520, cardsTop: 760, layout: "row", pill: "Tripo AI Agentic Canvas", pillIcon: "🧊", line1: "MY DRAWING", line2: "→ 3D CHARACTER", a: { img: "img/card_tripo_sketch.png", pos: "50% 40%", label: "My Drawing", labelBg: "#3B0764" }, b: { img: "img/card_tripo_char.png", pos: "50% 40%", label: "3D Character", labelBg: "#FFE11A", labelColor: "#111" } }} />
    <Composition id="VThumb1" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/card_rea_new.png", "line1": "AI COPIED", "line2": "A WHOLE APP", "emoji": "🤯", "portrait": "img/portrait1.png", "tag": "REA + Claude Code"}} />
    <Composition id="VThumb2" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/card_genie_world.png", "line1": "TYPE A PROMPT", "line2": "WALK INSIDE IT", "emoji": "🎮", "portrait": "img/portrait2.png", "tag": "Google Genie 4", "accent": "#7CFFB2"}} />
    <Composition id="VThumb3" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/suncatcher_hero.png", "line1": "GOOGLE PUT AI", "line2": "IN SPACE", "emoji": "🛰️", "portrait": "img/portrait3.png", "tag": "Gemma 4 in orbit", "accent": "#7DD3FC"}} />
    <Composition id="VThumb4" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/card_film.png", "line1": "AI REVIEWED", "line2": "A WHOLE MOVIE", "emoji": "🎬", "portrait": "img/portrait4.png", "pW": 1560, "pX": -560, "tag": "GPT-6.1 Terra", "accent": "#C4B5FD"}} />
    <Composition id="VThumb5" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/card_vids_robot.png", "line1": "FREE AI VIDEOS", "line2": "FROM GOOGLE", "emoji": "🆓", "portrait": "img/portrait1.png", "flip": true, "tag": "Google Vids", "accent": "#FFE11A"}} />
    <Composition id="VThumb6" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/card_mo_fail.png", "cardPos": "50% 100%", "line1": "THIS AI FINDS", "line2": "YOUR BUGS", "emoji": "🐞", "portrait": "img/portrait3.png", "flip": true, "tag": "Momentic Mo", "accent": "#86EFAC"}} />
    <Composition id="VThumb7" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/card_tripo_char.png", "line1": "MY DRAWING", "line2": "→ 3D CHARACTER", "emoji": "🤖", "portrait": "img/portrait4.png", "pW": 1560, "pX": -560, "tag": "Tripo Agentic Canvas", "accent": "#FDBA74"}} />
    <Composition id="VThumb10" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg10.jpg", "card": "img/card10.jpg", "cardPos": "50% 50%", "line1": "STOP BLAMING", "line2": "THE AI", "emoji": "🤯", "portrait": "img/portrait10.png", "pW": 720, "pX": -90, "tag": "5 Claude Code skills", "accent": "#FFE11A"}} />
    <Composition id="VThumb11" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg11.jpg", "card": "img/card11.jpg", "cardPos": "50% 45%", "line1": "NOT JUST", "line2": "FOR CODING", "emoji": "🔓", "portrait": "img/portrait11.png", "pW": 700, "pX": -60, "tag": "5 AI tools for Claude Code", "accent": "#7DD3FC"}} />
    <Composition id="VThumb12" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg12.jpg", "card": "img/card12.jpg", "line1": "MY DRAWING", "line2": "IS A GAME!", "emoji": "🎮", "portrait": "img/portrait12.png", "pW": 540, "pX": -30, "tag": "Made with Google AI Studio", "accent": "#FFD23F"}} />
    <Composition id="VThumb13" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg13.png", "card": "img/card13.jpg", "line1": "54 GB AI MODEL", "line2": "ON MY LAPTOP?!", "emoji": "🤯", "portrait": "img/portrait13.png", "pW": 560, "pX": -30, "tag": "Saluki 27B by Underdog", "accent": "#34D399"}} />
    <Composition id="VThumb15" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg15.png", "card": "img/card15.jpg", "cardPos": "50% 40%", "line1": "FIND ANY PHOTO", "line2": "JUST DESCRIBE IT", "emoji": "🔍", "portrait": "img/portrait15.png", "pW": 560, "pX": -30, "tag": "Immich · GitHub Goldmine", "accent": "#FFE14D"}} />
    <Composition id="VThumb16" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg16.png", "card": "img/card16.jpg", "cardPos": "50% 45%", "line1": "AI AGENTS RUN", "line2": "A WHOLE COMPANY", "emoji": "🤖", "portrait": "img/portrait16.png", "pW": 560, "pX": -30, "tag": "Paperclip AI · GitHub Goldmine", "accent": "#A78BFA"}} />
    <Composition id="VThumb17" component={ViralThumb} durationInFrames={1} {...common} defaultProps={{"bg": "img/bg17.png", "card": "img/card17.jpg", "cardPos": "50% 40%", "line1": "STOP WASTING", "line2": "CLAUDE TOKENS", "emoji": "🪙", "portrait": "img/portrait17.png", "pW": 560, "pX": -30, "tag": "Headroom · GitHub Goldmine", "accent": "#E9B949"}} />
  </>
);
