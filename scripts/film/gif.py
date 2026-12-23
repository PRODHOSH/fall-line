# Animated WebP for the README, cut from the recorded frames. python3 scripts/film/gif.py
from PIL import Image
J=lambda i,a,b:[f'film/jumps/{i*190+n:05d}.jpg' for n in range(a,b,4)]
R=lambda a,b,s=4:[f'film/run/{n:05d}.jpg' for n in range(a,b,s)]
def make(out,fs,w=800,q=62):
    im=[Image.open(f).convert('RGB').resize((w,w*9//16),Image.LANCZOS) for f in fs]
    im[0].save(out,save_all=True,append_images=im[1:],duration=67,loop=0,quality=q,method=4)
make('docs/chart-to-mountain.webp',R(215,860,5)); make('docs/ride.webp',J(6,45,170)+R(4085,4204)+J(5,45,150)+J(9,40,180))
for name,f in {'gorge':'film/run/04940.jpg','aurora':f'film/jumps/{9*190+110:05d}.jpg','flip':f'film/jumps/{6*190+110:05d}.jpg'}.items(): Image.open(f).convert('RGB').resize((1280,720),Image.LANCZOS).save(f'docs/{name}.jpg',quality=84)
