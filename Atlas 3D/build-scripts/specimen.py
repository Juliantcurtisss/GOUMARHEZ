import numpy as np
SP="/private/tmp/claude-501/-Users-julianterral-Desktop-Presentation-Medecine-de-Nico/e7b48865-42a6-427d-9e4d-815cb10b8216/scratchpad"
R=np.load(f"{SP}/build/R_det-1.npy"); S=0.28
def ras_to_local(p): return (R@(np.asarray(p,float)*S).T).T          # rotated+mirrored, scaled, not translated
def idx_to_ras(idx, origin, spacing):
    lps=origin+np.asarray(idx,float)*spacing; return lps*np.array([-1,-1,1])
