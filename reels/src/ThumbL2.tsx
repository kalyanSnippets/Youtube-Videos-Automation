import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { INTER } from "./lib";

/* YouTube cover for the Skydive long video (16:9) */
export const ThumbL2: React.FC = () => (
  <AbsoluteFill style={{ background: "#050a12", overflow: "hidden" }}>
    <Img src={staticFile("img/bg_l2.jpg")} style={{ position: "absolute", inset: 0, width: 1920, height: 1080, objectFit: "cover", filter: "saturate(0.9) brightness(0.8)" }} />
    <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(4,8,16,0.96) 0%, rgba(4,8,16,0.82) 42%, rgba(4,8,16,0.1) 75%)" }} />
    <Img src={staticFile("img/portrait_l2.png")} style={{ position: "absolute", left: 1010, top: 0, width: 1760 * 0.56, height: 2352 * 0.56, filter: "drop-shadow(0 0 3px #fff) drop-shadow(0 0 30px rgba(108,207,230,0.55)) drop-shadow(0 30px 40px rgba(0,0,0,0.6))" }} />
    <div style={{ position: "absolute", left: 80, top: 150, width: 1150, fontFamily: INTER, fontWeight: 900, letterSpacing: -6, lineHeight: 0.95, textTransform: "uppercase" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 22, marginBottom: 30 }}>
        <div style={{ width: 110, height: 110, borderRadius: 28, background: "#fff", display: "grid", placeItems: "center" }}><Img src={staticFile("b/l2/logo/chatgpt.svg")} style={{ width: 80, height: 80 }} /></div>
        <div style={{ fontSize: 64, letterSpacing: -1, color: "#6CCFE6", fontWeight: 900 }}>SKYDIVE</div>
      </div>
      <div style={{ fontSize: 150, color: "#fff", textShadow: "0 8px 40px rgba(0,0,0,0.8)" }}>ChatGPT now</div>
      <div style={{ fontSize: 172, color: "#FFE14D", textShadow: "0 8px 40px rgba(0,0,0,0.8)" }}>uses your</div>
      <div style={{ fontSize: 172, color: "#FFE14D", textShadow: "0 8px 40px rgba(0,0,0,0.8)" }}>Mac 🤯</div>
    </div>
    <svg width={190} height={232} viewBox="0 0 24 30" style={{ position: "absolute", left: 1010, top: 700, transform: "rotate(-12deg)", filter: "drop-shadow(0 0 24px #6CCFE6) drop-shadow(0 8px 10px rgba(0,0,0,0.5))" }}><path d="M2 2l18 14-8 1.5 4.5 9-3.5 1.6-4.4-9L2 24z" fill="#fff" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" /></svg>
  </AbsoluteFill>
);
