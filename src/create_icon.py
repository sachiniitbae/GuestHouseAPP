from PIL import Image
import os

# Source path (artifact)
src_path = r'C:/Users/roans/.gemini/antigravity/brain/333f512b-78d2-4ce9-986e-4e5ceddd6534/guesthouse_icon_1770617725346.png'
# Destination path
dst_path = 'icon.ico'

if os.path.exists(src_path):
    img = Image.open(src_path)
    img.save(dst_path, format='ICO', sizes=[(256, 256)])
    print(f"Icon created at {os.path.abspath(dst_path)}")
else:
    print(f"Source image not found at {src_path}")
