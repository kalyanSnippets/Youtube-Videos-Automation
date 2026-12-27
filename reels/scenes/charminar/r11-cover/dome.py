import cv2,numpy as np
r=cv2.imread('real.png',-1);a=r[...,3].copy();m=(a>128).astype(np.uint8)
print('sky specks',[tuple(s) for s in cv2.connectedComponentsWithStats(m)[2][1:8]])
for x0,x1 in((70,290),(800,1020)):
    s=m[60:420,x0:x1];cx=[]
    for y in range(200,340):
        w=np.where(s[y])[0]
        if len(w):cx.append((w[0]+w[-1])/2)
    c=int(round(np.median(cx)));print('axis',x0+c)
    # mirror each side onto the other, then smooth the outline
    half=min(c,s.shape[1]-1-c);f=s.copy();seg=s[:,c-half:c+half+1];u=(seg|seg[:,::-1]);u=cv2.morphologyEx(u,cv2.MORPH_CLOSE,np.ones((25,9),np.uint8))
    u=(cv2.GaussianBlur(u.astype('f4'),(0,0),2.2)>.5).astype(np.uint8);f[:200,c-half:c+half+1]=u[:200];m[60:420,x0:x1]=f
r[...,3]=(cv2.GaussianBlur(m.astype('f4'),(0,0),1.1)*255).astype(np.uint8)
# lift the dark domes a little so they read against the letters
g=np.ones(1920,'f4');g[:260]=1.7;g=cv2.GaussianBlur(g[:,None],(1,81),0)[:,None];r[...,:3]=np.clip(r[...,:3]*g,0,255).astype(np.uint8);cv2.imwrite('real2.png',r)
