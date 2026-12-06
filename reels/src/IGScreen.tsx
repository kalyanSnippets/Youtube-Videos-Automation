import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, CalculateMetadataFunction } from "remotion";
import { INTER } from "./lib";

/* Instagram (dark mode) screen recreation, 720x1632, rendered to a clip and shown on the 3D phone (portrait).
   Usernames are fictional; the reel art is Kalyan's own covers / footage. */
export type IGProps = { mode: "reel" | "flood" | "immich" | "reply" | "dm" | "story"; secs: number };
export const igMeta: CalculateMetadataFunction<IGProps> = ({ props }) => ({ durationInFrames: Math.round(props.secs * 30), width: 720, height: 1632 });
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const ease = Easing.out(Easing.cubic);
const BLUE = "#0095F6";
const AV = ["#F58529", "#DD2A7B", "#8134AF", "#515BD4", "#16A974", "#E9B949", "#3AA0FF", "#E5484D"];
const Av: React.FC<{ n: string; s?: number; ring?: boolean }> = ({ n, s = 56, ring }) => (
  <div style={{ width: s, height: s, borderRadius: 99, padding: ring ? 3 : 0, background: ring ? "linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)" : "transparent", flexShrink: 0 }}>
    {n === "kalyan" ? <Img src={staticFile("b/r22/self.jpg")} style={{ width: "100%", height: "100%", borderRadius: 99, objectFit: "cover", objectPosition: "50% 25%", border: ring ? "3px solid #000" : undefined }} /> :
<div style={{ width: "100%", height: "100%", borderRadius: 99, background: AV[n.charCodeAt(0) % AV.length], border: ring ? "3px solid #000" : undefined, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: s * 0.42, fontFamily: INTER }}>{n[0].toUpperCase()}</div>}
  </div>
);
const Status: React.FC = () => (
  <div style={{ height: 56, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 34px", color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 24 }}>
    <span>9:41</span><div style={{ width: 22, height: 22, borderRadius: 99, background: "#111", border: "2px solid #333" }} /><span>5G ▮</span>
  </div>
);
const Reel: React.FC<{ bg: string; user: string; caption: React.ReactNode; dim?: number; pos?: string }> = ({ bg, user, caption, dim = 0, pos = "50% 40%" }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Img src={staticFile(bg)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: pos }} />
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.45), transparent 14%, transparent 62%, rgba(0,0,0,0.75))" }} />
    <Status />
    <div style={{ position: "absolute", top: 70, left: 30, color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 34 }}>Reels</div>
    <div style={{ position: "absolute", right: 22, bottom: 230, display: "flex", flexDirection: "column", gap: 34, alignItems: "center", color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 22 }}>
      {[["♡", "12.4K"], ["💬", "318"], ["➤", "1.1K"], ["⋯", ""]].map(([i, n]) => <div key={i} style={{ textAlign: "center" }}><div style={{ fontSize: 46 }}>{i}</div>{n}</div>)}
    </div>
    <div style={{ position: "absolute", left: 26, right: 110, bottom: 120, color: "#fff", fontFamily: INTER }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontWeight: 800, fontSize: 28 }}><Av n={user} s={52} ring />{user}<span style={{ border: "2px solid #fff", borderRadius: 10, padding: "2px 14px", fontSize: 22 }}>Follow</span></div>
      <div style={{ marginTop: 14, fontSize: 26, lineHeight: 1.35, fontWeight: 500 }}>{caption}</div>
    </div>
    {dim > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${dim})` }} />}
  </AbsoluteFill>
);
type C = { u: string; t: string; at: number; hl?: boolean; reply?: { at: number; t: string } };
const Sheet: React.FC<{ y: number; title: string; items: C[]; frame: number }> = ({ y, title, items, frame }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: y, bottom: 0, background: "#1C1C1E", borderRadius: "28px 28px 0 0", fontFamily: INTER, color: "#fff", overflow: "hidden" }}>
    <div style={{ width: 70, height: 7, borderRadius: 9, background: "#555", margin: "14px auto 10px" }} />
    <div style={{ textAlign: "center", fontWeight: 800, fontSize: 28, paddingBottom: 16, borderBottom: "1px solid #333" }}>{title}</div>
    <div style={{ padding: "8px 26px" }}>
      {items.filter((c) => frame >= c.at).slice().reverse().map((c, i) => {
        const k = interpolate(frame - c.at, [0, 7], [0, 1], { ...cl, easing: ease });
        const rk = c.reply ? interpolate(frame - c.reply.at, [0, 7], [0, 1], { ...cl, easing: ease }) : 0;
        return (
          <div key={c.u + c.at} style={{ opacity: k, transform: `translateY(${(1 - k) * -30}px)`, padding: "16px 12px", margin: "4px -12px", borderRadius: 18, background: c.hl ? `rgba(0,149,246,${0.22 * k})` : "transparent", border: c.hl ? `2px solid rgba(0,149,246,${k})` : "2px solid transparent" }}>
            <div style={{ display: "flex", gap: 16 }}>
              <Av n={c.u} s={56} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 22, color: "#A8A8A8", fontWeight: 600 }}><span style={{ color: "#fff", fontWeight: 800 }}>{c.u}</span>  {i === 0 && frame - c.at < 30 ? "now" : `${Math.max(1, i)}m`}</div>
                <div style={{ fontSize: 28, marginTop: 4, fontWeight: 500 }}>{c.t}</div>
                <div style={{ fontSize: 20, color: "#A8A8A8", marginTop: 8, fontWeight: 700 }}>Reply</div>
              </div>
              <div style={{ fontSize: 26, color: "#A8A8A8" }}>♡</div>
            </div>
            {c.reply && frame >= c.reply.at && (
              <div style={{ display: "flex", gap: 14, marginTop: 16, marginLeft: 72, opacity: rk, transform: `translateY(${(1 - rk) * -16}px)` }}>
                <Av n="kalyan" s={44} />
                <div><div style={{ fontSize: 21, color: "#A8A8A8", fontWeight: 600 }}><span style={{ color: "#fff", fontWeight: 800 }}>{H}</span> <span style={{ color: BLUE }}>Creator</span>  now</div>
                  <div style={{ fontSize: 26, marginTop: 4 }}>{c.reply.t}</div></div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  </div>
);
const DM: React.FC<{ frame: number; at: number }> = ({ frame, at }) => {
  const k = interpolate(frame - at, [0, 9], [0, 1], { ...cl, easing: ease });
  const b = interpolate(frame - at - 14, [0, 8], [0, 1], { ...cl, easing: Easing.out(Easing.back(1.4)) });
  const typing = frame - at > 3 && frame - at < 14;
  return (
    <AbsoluteFill style={{ background: "#000", transform: `translateX(${(1 - k) * 720}px)`, fontFamily: INTER, color: "#fff" }}>
      <Status />
      <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 24px 20px", borderBottom: "1px solid #222" }}>
        <span style={{ fontSize: 40 }}>‹</span><Av n="kalyan" s={60} />
        <div><div style={{ fontWeight: 800, fontSize: 28 }}>ai_with_kalyan</div><div style={{ fontSize: 20, color: "#A8A8A8" }}>Active now</div></div>
        <span style={{ marginLeft: "auto", fontSize: 34 }}>📞  🎥</span>
      </div>
      <div style={{ textAlign: "center", fontSize: 20, color: "#A8A8A8", margin: "34px 0 10px" }}>Today 9:41 PM</div>
      <div style={{ textAlign: "right", fontSize: 20, color: "#A8A8A8", margin: "0 26px 8px" }}>ai_with_kalyan replied to your comment</div>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "0 26px 26px" }}><div style={{ background: "#262626", borderRadius: 26, padding: "14px 22px", fontSize: 26, color: "#ccc" }}>"PHOTO"</div></div>
      {typing && <div style={{ marginLeft: 26, display: "flex", gap: 10, alignItems: "center" }}><Av n="kalyan" s={40} /><div style={{ background: "#262626", borderRadius: 26, padding: "16px 22px", fontSize: 26 }}>• • •</div></div>}
      {b > 0 && (
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", margin: "0 26px", opacity: b, transform: `scale(${0.8 + 0.2 * b})`, transformOrigin: "0% 100%" }}>
          <Av n="kalyan" s={40} />
          <div style={{ width: 470, background: "#262626", borderRadius: 26, overflow: "hidden" }}>
            <div style={{ padding: "18px 22px", fontSize: 26, lineHeight: 1.35 }}>Hey @maya.creates! 👋 Here's the Immich GitHub link + setup checklist 👇</div>
            <div style={{ borderTop: "1px solid #3a3a3a", padding: "18px 22px", textAlign: "center", color: BLUE, fontWeight: 800, fontSize: 26 }}>📘 Open the setup guide</div>
            <div style={{ borderTop: "1px solid #3a3a3a", padding: "14px 22px", textAlign: "center", color: "#A8A8A8", fontSize: 20 }}>aiwithkalyan.com</div>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", left: 20, right: 20, bottom: 40, height: 76, borderRadius: 40, background: "#1C1C1E", display: "flex", alignItems: "center", padding: "0 14px", gap: 16, color: "#888", fontSize: 26 }}><div style={{ width: 54, height: 54, borderRadius: 99, background: BLUE, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>📷</div>Message…</div>
    </AbsoluteFill>
  );
};
const NAMES = ["sam.codes", "priya.k", "dev_raj", "lena.makes", "tom_builds", "anika.ai", "mo.tech", "chris.dev", "nina_photo", "arjun.s", "zoe.creates", "ben.ops", "kiran_m", "ella.ux", "ravi.dev", "jules.k"];
const TXT = ["PHOTO", "photo 🙏", "PHOTO pls", "PHOTO!!", "photo", "PHOTO 🔥", "PHOTO please", "photo 🙌"];

/* ---------- "story" mode (Reel 22 v2): one continuous screen recording, timed to the 45.5 s cut.
   Real reels by @ai_with_kalyan (their own footage, real like counts on 6 Dec 2026). The PHOTO / REPLY comments are
   labelled examples of how the automation works (the Immich reel itself has no comments yet). ---------- */
const H = "ai_with_kalyan";
const F = (t: number) => Math.round(t * 30);
type RR = { src: string; likes: string; cap: React.ReactNode };
const REELS: RR[] = [
  { src: "b/r22/real_head.mp4", likes: "42", cap: <>Claude Code reading hundreds of lines of logs? 😩 Headroom ⛏ GitHub Goldmine</> },
  { src: "b/r22/real_pbox.mp4", likes: "4", cap: <>PhoneBox ⛏ GitHub Goldmine</> },
  { src: "b/r22/real_sec.mp4", likes: "26", cap: <>Security audit skill for your AI agent 🔐</> },
  { src: "b/r22/real_imm.mp4", likes: "43", cap: <>Thousands of photos on your phone… 😩 That's Immich ⛏ <b>💬 Comment PHOTO</b> and I'll DM you the GitHub link + setup checklist</> },
];
const Chrome: React.FC<{ likes: string; cap: React.ReactNode; capGlow?: number }> = ({ likes, cap, capGlow = 0 }) => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.45), transparent 14%, transparent 58%, rgba(0,0,0,0.8))" }} />
    <Status />
    <div style={{ position: "absolute", top: 70, left: 30, color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 34 }}>Reels</div>
    <div style={{ position: "absolute", right: 22, bottom: 230, display: "flex", flexDirection: "column", gap: 34, alignItems: "center", color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 22 }}>
      {[["♡", likes], ["💬", ""], ["➤", ""], ["⋯", ""]].map(([i, n]) => <div key={i} style={{ textAlign: "center" }}><div style={{ fontSize: 46 }}>{i}</div>{n}</div>)}
    </div>
    <div style={{ position: "absolute", left: 26, right: 110, bottom: 110, color: "#fff", fontFamily: INTER }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontWeight: 800, fontSize: 28 }}><Av n="kalyan" s={52} ring />{H}<span style={{ border: "2px solid #fff", borderRadius: 10, padding: "2px 14px", fontSize: 22 }}>Follow</span></div>
      <div style={{ marginTop: 14, fontSize: 25, lineHeight: 1.35, fontWeight: 500, borderRadius: 14, padding: capGlow ? "6px 10px" : 0, margin: capGlow ? "8px -10px 0" : undefined, background: `rgba(0,149,246,${0.35 * capGlow})` }}>{cap}</div>
    </div>
  </>
);
const VReel: React.FC<{ r: RR; from: number; capGlow?: number }> = ({ r, from, capGlow }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Sequence from={from} layout="none"><OffthreadVideo src={staticFile(r.src)} muted style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} /></Sequence>
    <Chrome likes={r.likes} cap={r.cap} capGlow={capGlow} />
  </AbsoluteFill>
);
const Ex: React.FC<{ top: number }> = ({ top }) => <div style={{ position: "absolute", top, right: 24, background: "rgba(255,255,255,0.14)", color: "#ddd", borderRadius: 99, padding: "6px 16px", fontFamily: INTER, fontWeight: 700, fontSize: 18 }}>example</div>;
const Tap: React.FC<{ x: number; y: number; at: number; frame: number }> = ({ x, y, at, frame }) => {
  const d = frame - at; if (d < -8 || d > 14) return null;
  const k = interpolate(d, [-8, 0], [0, 1], cl), r = interpolate(d, [0, 14], [40, 90], cl);
  return <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: 99, background: `rgba(255,255,255,${0.35 * k * interpolate(d, [0, 14], [1, 0], cl)})`, border: `4px solid rgba(255,255,255,${0.8 * k})` }} />;
};
const Guide: React.FC<{ frame: number; at: number }> = ({ frame, at }) => {
  const k = interpolate(frame - at, [0, 10], [0, 1], { ...cl, easing: ease });
  const toast = interpolate(frame - at - 10, [0, 8], [0, 1], { ...cl, easing: Easing.out(Easing.back(1.5)) });
  return (
    <AbsoluteFill style={{ background: "#F7F4EE", transform: `translateY(${(1 - k) * 1632}px)`, fontFamily: INTER, color: "#111" }}>
      <div style={{ background: "#fff", borderBottom: "1px solid #ddd" }}><div style={{ height: 56 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "6px 24px 18px", fontSize: 24 }}><span style={{ fontSize: 34 }}>✕</span><div style={{ flex: 1, textAlign: "center" }}><div style={{ fontWeight: 800 }}>aiwithkalyan.com</div><div style={{ fontSize: 18, color: "#888" }}>🔒 secure</div></div><span style={{ fontSize: 30 }}>⋯</span></div>
      </div>
      <div style={{ padding: "50px 40px" }}>
        <div style={{ color: "#D9693F", fontWeight: 800, fontSize: 22, letterSpacing: 2 }}>⛏ GITHUB GOLDMINE</div>
        <div style={{ fontFamily: "'Playfair Display', serif", fontStyle: "italic", fontWeight: 700, fontSize: 62, lineHeight: 1.05, marginTop: 14 }}>Immich setup guide</div>
        <div style={{ fontSize: 26, color: "#555", marginTop: 18, lineHeight: 1.4 }}>Your own Google Photos, self-hosted. GitHub link + setup checklist.</div>
        {["Install Docker", "Download the compose file", "Start Immich", "Install the phone app & back up"].map((x, i) => (
          <div key={x} style={{ display: "flex", gap: 18, alignItems: "center", background: "#fff", borderRadius: 20, padding: "22px 24px", marginTop: i ? 14 : 40, fontSize: 26, fontWeight: 600, boxShadow: "0 4px 14px rgba(0,0,0,0.06)" }}><div style={{ width: 40, height: 40, borderRadius: 99, background: "#16A974", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>{i + 1}</div>{x}</div>
        ))}
      </div>
      {toast > 0 && <div style={{ position: "absolute", left: 40, right: 40, bottom: 70, transform: `scale(${toast})`, background: "#111", color: "#fff", borderRadius: 22, padding: "20px 24px", fontSize: 24, fontWeight: 700, display: "flex", gap: 14, alignItems: "center" }}><span style={{ color: "#5EE7FF" }}>●</span> Link click tracked by OpenReply</div>}
    </AbsoluteFill>
  );
};
const Story: React.FC = () => {
  const frame = useCurrentFrame();
  // 1) hook: swipe through real reels, land on Immich
  const sw = [0, F(0.9), F(1.7), F(2.4)];
  const idx = sw.filter((x) => frame >= x).length - 1;
  const swipeK = (i: number) => interpolate(frame - sw[i], [0, 7], [0, 1], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const immFrom = sw[3];
  const capGlow = interpolate(frame, [F(3.0), F(3.3)], [0, 1], cl) * interpolate(frame, [F(4.8), F(5.1)], [1, 0], cl);
  // 2) comment flood (example), 3) sheet away for GitHub, 4) example PHOTO comment -> keyword -> DM -> public reply
  const flood = frame >= F(4.98) && frame < F(11.3);
  const sheetIn = interpolate(frame, [F(4.98), F(5.4)], [1632, 420], { ...cl, easing: ease }) + interpolate(frame, [F(11.0), F(11.4)], [0, 1300], { ...cl, easing: ease });
  const n = Math.round(interpolate(frame, [F(5.4), F(8.0)], [3, 300], { ...cl, easing: Easing.in(Easing.quad) }));
  const fl: C[] = Array.from({ length: 40 }, (_, i) => ({ u: NAMES[i % NAMES.length] + (i >= NAMES.length ? i : ""), t: TXT[i % TXT.length], at: F(5.4) + Math.round(78 * Math.sqrt(i / 40)) }));
  const ex1 = frame >= F(17.6) && frame < F(21.4);
  const ex1Y = interpolate(frame, [F(17.6), F(18.0)], [1632, 760], { ...cl, easing: ease });
  const chip = interpolate(frame, [F(19.96), F(20.25)], [0, 1], { ...cl, easing: Easing.out(Easing.back(1.6)) });
  const dmOn = (frame >= F(21.38) && frame < F(23.6)) || (frame >= F(25.5) && frame < F(30.4));
  const dmAt = frame < F(23.6) ? F(21.38) : F(25.5) - 40;
  const replyOn = frame >= F(23.6) && frame < F(25.5);
  const guideAt = F(30.3);
  // 5) this reel: comment REPLY
  const own = frame >= F(42.1);
  const ownY = interpolate(frame, [F(42.1), F(42.45)], [1632, 700], { ...cl, easing: ease });
  const typed = "REPLY".slice(0, Math.max(0, Math.min(5, Math.floor((frame - F(42.45)) / 2))));
  const posted = frame >= F(42.95);
  const ownItems: C[] = [{ u: "you", t: "REPLY", at: F(42.95), hl: true, reply: { at: F(43.75), t: "Sent you the GitHub link + setup checklist 📩" } }];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {frame < F(42.1) && REELS.map((r, i) => {
        if (i > idx + 1 || i < idx - 1) return null;
        const y = i === idx ? -1632 * (i < 3 && idx > i ? 1 : 0) : 0;
        // incoming reel slides up from the bottom; outgoing slides up and away
        const ty = i === idx ? (1 - swipeK(i)) * 1632 * (i === 0 ? 0 : 1) : i === idx - 1 ? -swipeK(idx) * 1632 : 1632; void y;
        return <AbsoluteFill key={i} style={{ transform: `translateY(${ty}px)` }}><VReel r={r} from={i === 3 ? immFrom : sw[i]} capGlow={i === 3 ? capGlow : 0} /></AbsoluteFill>;
      })}
      {flood && <><Sheet y={sheetIn} title={`Comments · ${n}`} items={fl} frame={frame} /><Ex top={sheetIn + 26} /></>}
      {ex1 && <><Sheet y={ex1Y} title="Comments" items={[{ u: "maya.creates", t: "PHOTO", at: F(18.44), hl: true }]} frame={frame} /><Ex top={ex1Y + 26} /></>}
      {ex1 && chip > 0 && <div style={{ position: "absolute", left: 0, right: 0, top: 620, display: "flex", justifyContent: "center" }}><div style={{ transform: `scale(${chip})`, background: "#fff", color: "#000", borderRadius: 999, padding: "14px 28px", fontFamily: INTER, fontWeight: 800, fontSize: 28, boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>⚡ Keyword <span style={{ color: BLUE }}>PHOTO</span> matched</div></div>}
      {replyOn && <><Sheet y={760} title="Comments" items={[{ u: "maya.creates", t: "PHOTO", at: -10, reply: { at: F(23.8), t: "Sent you a DM 📩" } }]} frame={frame} /><Ex top={786} /></>}
      {dmOn && <DM frame={frame} at={dmAt} />}
      {frame >= F(29.6) && frame < F(30.6) && <Tap x={330} y={512} at={F(30.0)} frame={frame} />}
      {frame >= guideAt && frame < F(42.1) && <Guide frame={frame} at={guideAt} />}
      {own && <AbsoluteFill style={{ background: "#000" }}><Img src={staticFile("b/r22/self.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 30%" }} /><Chrome likes="" cap={<>OpenReply ⛏ GitHub Goldmine. <b>💬 Comment REPLY</b> for the GitHub link + setup checklist</>} />
        <Sheet y={ownY} title="Comments" items={ownItems} frame={frame} />
        {!posted && frame >= F(42.45) && <div style={{ position: "absolute", left: 20, right: 20, bottom: 40, height: 80, borderRadius: 40, background: "#262626", display: "flex", alignItems: "center", padding: "0 30px", color: "#fff", fontFamily: INTER, fontSize: 30, fontWeight: 600 }}>{typed}<span style={{ opacity: frame % 16 < 8 ? 1 : 0 }}>|</span><span style={{ marginLeft: "auto", color: BLUE, fontWeight: 800 }}>Post</span></div>}
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};
export const IGScreen: React.FC<IGProps> = ({ mode }) => {
  const frame = useCurrentFrame();
  if (mode === "story") return <Story />;
  if (mode === "reel") { // a reel asking viewers to comment a keyword (Kalyan's own footage)
    const sh = interpolate(frame, [48, 62], [1632, 700], { ...cl, easing: ease });
    const items: C[] = [{ u: "sam.codes", t: "PHOTO", at: 64 }, { u: "priya.k", t: "photo 🙏", at: 72 }, { u: "dev_raj", t: "PHOTO pls", at: 80 }];
    return <AbsoluteFill><Reel bg="b/r22/self.jpg" pos="50% 30%" user="aiwithkalyan" caption={<>Organise all your photos for free 🤯 <b>Comment PHOTO</b> and I'll send you the guide 👇</>} />{sh < 1632 && <Sheet y={sh} title="Comments" items={items} frame={frame} />}</AbsoluteFill>;
  }
  if (mode === "flood") { // comments pour in
    const n = Math.round(interpolate(frame, [0, 80], [3, 300], { ...cl, easing: Easing.in(Easing.quad) }));
    const items: C[] = Array.from({ length: 40 }, (_, i) => ({ u: NAMES[i % NAMES.length] + (i >= NAMES.length ? i : ""), t: TXT[i % TXT.length], at: Math.round(80 * Math.sqrt(i / 40)) }));
    return <AbsoluteFill><Reel bg="b/r22/cov15.jpg" user="aiwithkalyan" caption={<><b>Comment PHOTO</b> for the setup guide</>} pos="50% 20%" /><Sheet y={420} title={`Comments · ${n}`} items={items} frame={frame} /></AbsoluteFill>;
  }
  if (mode === "immich") { // Immich reel -> "PHOTO" comment -> keyword matched -> DM arrives
    const items: C[] = [{ u: "tom_builds", t: "this is so good 🔥", at: -20 }, { u: "lena.makes", t: "finally ditching Google Photos", at: -10 }, { u: "maya.creates", t: "PHOTO", at: 126, hl: true }];
    const chip = interpolate(frame, [185, 193], [0, 1], { ...cl, easing: Easing.out(Easing.back(1.6)) });
    return (
      <AbsoluteFill>
        <Reel bg="b/r22/cov15.jpg" user="aiwithkalyan" caption={<>Organise your photos with Immich — free & self-hosted. <b>Comment PHOTO</b> 👇</>} pos="50% 20%" />
        <Sheet y={interpolate(frame, [40, 54], [1632, 760], { ...cl, easing: ease })} title="Comments" items={items} frame={frame} />
        {chip > 0 && frame < 225 && <div style={{ position: "absolute", left: 0, right: 0, top: 640, display: "flex", justifyContent: "center" }}><div style={{ transform: `scale(${chip})`, background: "#fff", color: "#000", borderRadius: 999, padding: "14px 28px", fontFamily: INTER, fontWeight: 800, fontSize: 28, boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>⚡ Keyword <span style={{ color: BLUE }}>PHOTO</span> matched</div></div>}
        {frame >= 225 && <DM frame={frame} at={225} />}
      </AbsoluteFill>
    );
  }
  if (mode === "reply") {
    const items: C[] = [{ u: "tom_builds", t: "this is so good 🔥", at: -20 }, { u: "maya.creates", t: "PHOTO", at: -10, reply: { at: 6, t: "Sent you a DM 📩" } }];
    return <AbsoluteFill><Reel bg="b/r22/cov15.jpg" user="aiwithkalyan" caption={<>Organise your photos with Immich 👇</>} pos="50% 20%" /><Sheet y={760} title="Comments" items={items} frame={frame} /></AbsoluteFill>;
  }
  return <DM frame={frame + 40} at={0} />;
};
