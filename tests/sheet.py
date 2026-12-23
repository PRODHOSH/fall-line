import sys
from PIL import Image
out,cols,*n=sys.argv[1:];cols=int(cols);im=[Image.open(f'shots/{x}.png').convert('RGB') for x in n];w=1800//cols;h=int(im[0].height*w/im[0].width)
s=Image.new('RGB',(w*cols,h*-(-len(im)//cols)))
for i,m in enumerate(im): s.paste(m.resize((w,h),Image.LANCZOS),((i%cols)*w,(i//cols)*h))
s.save(f'shots/{out}.png')
