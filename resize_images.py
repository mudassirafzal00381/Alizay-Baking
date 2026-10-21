import os
import glob
from PIL import Image

input_dir = 'customer-app/assets/categories'
files = glob.glob(f'{input_dir}/*.png')

for file_path in files:
    print(f"Resizing {file_path}...")
    try:
        img = Image.open(file_path)
        img.thumbnail((300, 300), Image.Resampling.LANCZOS)
        # Convert to RGB and save as JPEG to ensure it's very small
        rgb_img = img.convert('RGB')
        
        # We'll save it back as PNG with high compression to not break file references in the app
        # Pillow's optimize=True for PNG helps, but reducing dimensions to 300x300 does the heavy lifting.
        img.save(file_path, optimize=True)
        print(f"Successfully resized {file_path}")
    except Exception as e:
        print(f"Error processing {file_path}: {e}")
