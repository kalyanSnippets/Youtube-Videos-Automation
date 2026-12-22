"""Cut Kalyan out of one real frame. Only the background is removed and wall colour cleaned from the hair edge; the face is not redrawn.
Needs: pip install "rembg[cpu]". Usage: cutout.py frame.png portrait_<option>.png <option>"""
import sys, os, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rembg import new_session, remove
from pymatting import estimate_foreground_ml
im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(remove(im, session=new_session('isnet-general-use'), only_mask=True)).astype(float) / 255
a = np.clip((a - .06) / .88, 0, 1)
k = Image.new('L', im.size, 255); d = ImageDraw.Draw(k)
for p in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'options.json')))[sys.argv[3]]['erase']: d.polygon([tuple(q) for q in p], fill=0)
a = a * np.asarray(k.filter(ImageFilter.GaussianBlur(1.2))) / 255
rgb = np.asarray(im) / 255.
fg = estimate_foreground_ml(rgb, a); m = (a > .98)[..., None]
Image.fromarray((np.dstack([np.where(m, rgb, fg), a]) * 255).clip(0, 255).astype('uint8')).save(sys.argv[2])
