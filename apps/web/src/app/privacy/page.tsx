import type { Viewport } from "next";
import { getPublicSettings } from "@/lib/public-data";
import { PublicFooter, PublicHeader, PublicShell } from "@/components/public/site-chrome";

export const metadata = { title: "Privacy Policy", description: "What this site collects when you comment or join the newsletter, and how to have it deleted." };
export const viewport: Viewport = { themeColor: "#f9f4ee" };

/** Public privacy policy and data-deletion instructions. Meta requires both URLs before the Instagram app can go Live. */
export default async function PrivacyPage() {
  const settings = await getPublicSettings();
  return (
    <PublicShell>
      <PublicHeader settings={settings} />
      <main className="flex-1">
        <article className="bl-narrow bl-body max-w-[46rem] space-y-5 pt-10 text-[1.0625rem] leading-[1.7] [&_h2]:pt-6 [&_h2]:text-[1.5rem] [&_h2]:leading-tight">
          <h1 className="bl-title">Privacy Policy</h1>
          <p>
            This site shares free resources from the creator&apos;s videos, and runs an automated assistant that replies to comments on the
            creator&apos;s own YouTube channel and Instagram account.
          </p>
          <h2>What we collect</h2>
          <p>
            When you comment on one of the creator&apos;s videos or posts, we store the comment text, your public username or channel name,
            your platform user id, the id of the video or post, and the reply we sent. If you join the optional newsletter, we store your email
            address and the page you signed up on. Nothing else is collected, and we never see your password.
          </p>
          <h2>How it is used</h2>
          <p>
            Only to reply to your comment (publicly, and on Instagram with one private message containing the resource you asked for), to avoid
            sending you the same message twice, and to let the creator review what the assistant sent. Comment text may be processed by an AI
            provider to write the reply. We do not sell or share your data for advertising.
          </p>
          <h2>Retention</h2>
          <p>Comment records are kept for up to 12 months and then deleted. Newsletter emails are kept until you unsubscribe.</p>
          <h2 id="data-deletion">Deleting your data</h2>
          <p>
            To have your data deleted, send a direct message to the creator&apos;s Instagram account or reply &ldquo;delete my data&rdquo; to any of
            the creator&apos;s comments, with your username. Your records are removed within 30 days.
          </p>
        </article>
      </main>
      <PublicFooter settings={settings} />
    </PublicShell>
  );
}
