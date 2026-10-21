import os
import glob
from rembg import remove
from PIL import Image

input_dir = 'customer-app/assets/categories'
files = glob.glob(f'{input_dir}/*.png')

for file_path in files:
    print(f"Processing {file_path}...")
    try:
        input_image = Image.open(file_path)
        output_image = remove(input_image)
        
        # The user requested a pure white background
        white_bg = Image.new("RGBA", output_image.size, "WHITE")
        white_bg.paste(output_image, (0, 0), output_image)
        white_bg = white_bg.convert("RGB")
        
        white_bg.save(file_path)
        print(f"Successfully processed {file_path}")
    except Exception as e:
        print(f"Error processing {file_path}: {e}")
