import torch,numpy as np,librosa,struct
d=torch.load('resemblyzer/pretrained.pt',map_location='cpu',weights_only=False)['model_state']
mel=librosa.filters.mel(sr=16000,n_fft=400,n_mels=40).astype('f4')
f=open('voice.bin','wb'); f.write(mel.tobytes())
def q(w):
    s=np.maximum(np.abs(w).max(1),1e-9)/127; f.write(s.astype('f4').tobytes()); f.write(np.round(w/s[:,None]).astype('i1').tobytes())
for l in range(3):
    q(d[f'lstm.weight_ih_l{l}'].numpy()); q(d[f'lstm.weight_hh_l{l}'].numpy()); f.write((d[f'lstm.bias_ih_l{l}']+d[f'lstm.bias_hh_l{l}']).numpy().tobytes())
q(d['linear.weight'].numpy()); f.write(d['linear.bias'].numpy().tobytes()); f.close()
