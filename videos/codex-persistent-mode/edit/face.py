import cv2,json
S='/tmp/claude-0/s/310608810471/scratchpad/'
c=cv2.VideoCapture(S+'r10_aroll.mp4');d=cv2.FaceDetectorYN.create('/home/user/Youtube-Videos-Automation/.claude/skills/effects/models/yunet.onnx','',(270,480))
o=dict(t=[],cx=[],cy=[],h=[]);i=0
while 1:
    if not c.grab():break
    if i%6==0:
        _,f=c.retrieve();_,r=d.detect(cv2.resize(f,(270,480)))
        if r is not None:
            x,y,w,h=max(r,key=lambda q:q[2])[:4]*4
            for k,v in zip(('t','cx','cy','h'),(i/30,x+w/2,y+h/2,h)):o[k].append(round(float(v),2))
    i+=1
json.dump(o,open(S+'r10_face.json','w'));print(i,len(o['t']),min(o['cy']),max(o['cy']),min(o['cx']),max(o['cx']),min(o['h']),max(o['h']))
