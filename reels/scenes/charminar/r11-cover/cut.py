import cv2,numpy as np
real=cv2.resize(cv2.imread('../real/r10.png'),(1080,1920),interpolation=cv2.INTER_LANCZOS4);b=cv2.GaussianBlur(real,(0,0),2.2);real=cv2.addWeighted(real,1.45,b,-.45,0)
blk=cv2.imread('../mk/r/zb.jpg')
def fin(m,n):
    k,l,s,_=cv2.connectedComponentsWithStats(m);i=1+np.argmax(s[1:,4]);m=(l==i).astype(np.uint8)*255
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8));h=m.copy();return m
hsv=cv2.cvtColor(cv2.GaussianBlur(real,(0,0),1.2),cv2.COLOR_BGR2HSV);B,G,R=[c.astype(int) for c in cv2.split(cv2.GaussianBlur(real,(0,0),1.2))]
m=((R-B>-8)&(R>34)).astype(np.uint8)*255;m[1000:]=255;m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8));mr=fin(m,0)
B2,G2,R2=[c.astype(int) for c in cv2.split(blk)];m=((B2-R2)<18).astype(np.uint8)*255;m[1200:]=255;mb=fin(m,0)
for n,i,mk in(('real',real,mr),('blk',blk,mb)):
    a=cv2.GaussianBlur(cv2.erode(mk,np.ones((3,3),np.uint8)),(0,0),1.0);cv2.imwrite(f'{n}.png',np.dstack([i,a]));cv2.imwrite(f'{n}_full.jpg',i,[1,95])
cv2.imwrite('mask.jpg',cv2.resize(np.hstack([mr,mb]),None,fx=.4,fy=.4))
