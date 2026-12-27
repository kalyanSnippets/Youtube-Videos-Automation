# Reel 11: How we made the Charminar film

English, 68 seconds, no presenter. Voice: Kalyan's own ElevenLabs voice. Call to action: comment **PROMPT**.
Structure: the full 20-second film first, then the question, eight numbered steps on the same scene, then the closing: the build replayed on one shot, PROMPT written in lanterns, and a doubter's comment answered by the film itself.

## Script

> *(0:00–0:20: the full film, music and sound, with on-screen text only)*
>
> *NO CAMERA SHOT THIS. Stay tuned for the reveal → 3D city built in Claude Code, with Three.js → Turned into photos by GPT Image 2.5 → Brought to life by Seedance 2.5 → Voice and sound by ElevenLabs → WAIT FOR IT... → (clean reveal) → STAY TUNED, I'll show you every step*
>
> So… how did I build this? Come on, let me show you, step by step!
>
> One. The map. I gave Claude Code the real streets around Charminar.
> Two. Blocks. It turned them into a plain 3D world.
> Three. Details. Arches, shops, saris… every shop sign.
> Four. Light. Sunset at the start, night by the end.
> Five. The camera. One path… straight through an auto!
> Six. Realism. An image model repaints the key frames like real photos.
> Seven. Motion. A video model joins them into one shot.
> Eight. Sound. Music, crowds, and one big hit.
>
> One map. Eight steps. One movie!
> Want my prompts? Comment PROMPT, and I'll send them to you.
> And if someone says AI can't make cinema… show them THIS.

"THIS" sweeps into the film's first frame, so the reel loops.

## Caption

> How did I build this? 8 steps 🌙
> Real street map → 3D in Claude Code → realistic photos → AI video → sound.
> Comment PROMPT and I'll send you the prompts.
>
> AI recreation, not real footage. Street layout based on the real map, with distances shortened. Map data © OpenStreetMap contributors.
>
> #ClaudeCode #AIVideo #Charminar #Hyderabad #3DAnimation

**Cover:** `scenes/charminar/r11-cover/charminar_cover_viral.jpg` (THIS ISN'T REAL). Earlier option: `charminar_cover.jpg` (NO CAMERA SHOT THIS).

## Message for people who comment PROMPT

Short version, with the PDF:

> Hey! Here are the prompts behind the Charminar film, plus fill-in versions for your own city: [PDF link]
> Test one short clip first. Video is the expensive part. Tag me when you make yours!

Long version, without the PDF:

> Here are the prompts behind the Charminar film. Replace the [brackets] with your place.
>
> **1. Map to 3D (Claude Code)**
> Build a 3D scene in Three.js of the streets around [your place]. Use OpenStreetMap data for the street order and turns, and real photos to measure the main building. First make every building one plain box. Then add real details: arches, windows, balconies, shops, signs, cloth and people. Light it from sunset to night. Fly one unbroken camera path through it for 20 seconds, ending on [your place]. Render it as a vertical video and save a still every 2 to 3 seconds.
>
> **2. 3D still to photo (image model, one still at a time)**
> Turn the first image, a 3D render, into a real photograph of [your place] at [time of day]. The second image is a real photograph of the same street a few steps earlier: match its light, materials and people. Take the composition only from the first image: keep its exact camera position, framing, perspective, and the position and size of every building, sign and person. Natural exposure, fine photographic detail, 28mm lens documentary travel photo. No CGI look, no plastic surfaces, no added text.
>
> **3. Photo to photo (video model with a start frame and an end frame)**
> One continuous real [drone or eye-level gimbal] shot in [your place]. The camera [say exactly what it passes, and which side each thing leaves the frame]. One unbroken camera move at constant speed, still moving at the last frame. Natural light and motion blur. No cuts, no dissolve, no fade, no morphing, no warping.
>
> **The trick:** end every clip on the exact photo the next clip starts from. That is what makes eight clips feel like one shot.
>
> **4. Sound**
> Add music, then street, crowd and engine sounds. Put the biggest hit on the frame where [your place] appears.

## Fact check

- Blender was not used. The 3D scene is Three.js.
- 3D scene, street layout and camera path: built in Claude Code. Realistic stills and clips: AI image and video models on ElevenLabs.
- The plain-blocks stage was rebuilt for this reel from the final scene's own building list.
- Turn on Instagram's AI label, and set up the PROMPT auto-reply, before posting.
