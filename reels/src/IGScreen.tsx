import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, CalculateMetadataFunction } from "remotion";
import { INTER } from "./lib";

/* Instagram (dark mode) screen recreation, 720x1632, rendered to a clip and shown on the 3D phone (portrait).
   Usernames are fictional; the reel art is Kalyan's own covers / footage. */
export type IGProps = { mode: "reel" | "flood" | "immich" | "reply" | "dm"; secs: number };
export const igMeta: CalculateMetadataFunction<IGProps> = ({ props }) => ({ durationInFrames: Math.round(props.secs * 30), width: 720, height: 1632 });
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const ease = Easing.out(Easing.cubic);
const BLUE = "#0095F6";
const AV = ["#F58529", "#DD2A7B", "#8134AF", "#515BD4", "#16A974", "#E9B949", "#3AA0FF", "#E5484D"];
const Av: React.FC<{ n: string; s?: number; ring?: boolean }> = ({ n, s = 56, ring }) => (
  <div style={{ width: s, height: s, borderRadius: 99, padding: ring ? 3 : 0, background: ring ? "linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)" : "transparent", flexShrink: 0 }}>
    <div style={{ width: "100%", height: "100%", borderRadius: 99, background: AV[n.charCodeAt(0) % AV.length], border: ring ? "3px solid #000" : undefined, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: s * 0.42, fontFamily: INTER }}>{n[0].toUpperCase()}</div>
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
                <Av n="aiwithkalyan" s={44} />
                <div><div style={{ fontSize: 21, color: "#A8A8A8", fontWeight: 600 }}><span style={{ color: "#fff", fontWeight: 800 }}>aiwithkalyan</span> <span style={{ color: BLUE }}>Creator</span>  now</div>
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
        <span style={{ fontSize: 40 }}>‹</span><Av n="aiwithkalyan" s={60} />
        <div><div style={{ fontWeight: 800, fontSize: 28 }}>aiwithkalyan</div><div style={{ fontSize: 20, color: "#A8A8A8" }}>Active now</div></div>
        <span style={{ marginLeft: "auto", fontSize: 34 }}>📞  🎥</span>
      </div>
      <div style={{ textAlign: "center", fontSize: 20, color: "#A8A8A8", margin: "34px 0 10px" }}>Today 9:41 PM</div>
      <div style={{ textAlign: "right", fontSize: 20, color: "#A8A8A8", margin: "0 26px 8px" }}>aiwithkalyan replied to your comment</div>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "0 26px 26px" }}><div style={{ background: "#262626", borderRadius: 26, padding: "14px 22px", fontSize: 26, color: "#ccc" }}>"PHOTO"</div></div>
      {typing && <div style={{ marginLeft: 26, display: "flex", gap: 10, alignItems: "center" }}><Av n="aiwithkalyan" s={40} /><div style={{ background: "#262626", borderRadius: 26, padding: "16px 22px", fontSize: 26 }}>• • •</div></div>}
      {b > 0 && (
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", margin: "0 26px", opacity: b, transform: `scale(${0.8 + 0.2 * b})`, transformOrigin: "0% 100%" }}>
          <Av n="aiwithkalyan" s={40} />
          <div style={{ width: 470, background: "#262626", borderRadius: 26, overflow: "hidden" }}>
            <div style={{ padding: "18px 22px", fontSize: 26, lineHeight: 1.35 }}>Hey @maya.creates! 👋 Here's the Immich setup guide you asked for 👇</div>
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
export const IGScreen: React.FC<IGProps> = ({ mode }) => {
  const frame = useCurrentFrame();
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
