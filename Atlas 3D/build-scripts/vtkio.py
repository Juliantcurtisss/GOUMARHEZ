import numpy as np, re
def read_vtk(path):
    data=open(path,'rb').read()
    pos=0
    def readline():
        nonlocal pos
        e=data.index(b'\n',pos); l=data[pos:e].decode('latin1').strip(); pos=e+1; return l
    hdr=[readline() for _ in range(4)]
    assert hdr[2]=='BINARY', hdr
    pts=None; faces=[]
    while pos < len(data):
        l=readline()
        if not l: continue
        tok=l.split()
        if tok[0]=='POINTS':
            n=int(tok[1]); dt={'float':'>f4','double':'>f8'}[tok[2]]
            sz=n*3*np.dtype(dt).itemsize
            pts=np.frombuffer(data[pos:pos+sz],dtype=dt).reshape(n,3).astype(np.float64); pos+=sz
        elif tok[0] in ('POLYGONS','TRIANGLE_STRIPS','VERTICES','LINES'):
            n=int(tok[1]); size=int(tok[2])
            arr=np.frombuffer(data[pos:pos+size*4],dtype='>i4').astype(np.int64); pos+=size*4
            i=0
            while i<len(arr):
                k=arr[i]; ids=arr[i+1:i+1+k]; i+=1+k
                if tok[0]=='POLYGONS':
                    for j in range(1,k-1): faces.append((ids[0],ids[j],ids[j+1]))
                elif tok[0]=='TRIANGLE_STRIPS':
                    for j in range(k-2):
                        faces.append((ids[j],ids[j+1],ids[j+2]) if j%2==0 else (ids[j+1],ids[j],ids[j+2]))
        elif tok[0] in ('POINT_DATA','CELL_DATA','METADATA'):
            break
    return pts, np.array(faces,dtype=np.int64)
