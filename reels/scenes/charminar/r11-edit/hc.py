import cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor as P
cv2.setNumThreads(1);c=cv2.VideoCapture('../real/v8.mp4');S=[]
while 1:
    k,f=c.read()
    if not k:break
    S.append(f)
print(len(S));H,W=S[0].shape[:2];gx,gy=np.meshgrid(np.arange(W,dtype='f4'),np.arange(H,dtype='f4'));g=lambda i:cv2.cvtColor(S[i],6)
s=np.interp(np.arange(250),[0,60,249],[38,56,88])
def job(i):
    D=cv2.DISOpticalFlow_create(1);a=D.calc(g(i),g(i+1),None);b=D.calc(g(i+1),g(i),None)
    for n in np.where(s.astype(int)==i)[0]:
        t=np.float32(s[n]-i);A=cv2.remap(S[i],gx-t*a[...,0],gy-t*a[...,1],1,borderMode=1);B=cv2.remap(S[i+1],gx-(1-t)*b[...,0],gy-(1-t)*b[...,1],1,borderMode=1)
        cv2.imwrite(f'hc/{n:04d}.jpg',cv2.resize(cv2.addWeighted(A,float(1-t),B,float(t),0),(1080,1920),interpolation=4),[1,92])
with P(4) as p:list(p.map(job,sorted(set(s.astype(int)))))
